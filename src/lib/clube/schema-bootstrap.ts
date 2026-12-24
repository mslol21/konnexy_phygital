import 'server-only';
import { query } from '@/lib/db';

let schemaReady = false;
let bootstrapPromise: Promise<void> | null = null;

const DDL_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS public.club_settings (
    tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
    is_active BOOLEAN NOT NULL DEFAULT false,
    stamp_goal INTEGER NOT NULL DEFAULT 10 CHECK (stamp_goal BETWEEN 2 AND 30),
    stamp_prize TEXT NOT NULL DEFAULT '1 Serviço ou Brinde Especial Grátis',
    welcome_text TEXT NOT NULL DEFAULT 'Acumule carimbos a cada visita e gire a roleta de prêmios!',
    require_whatsapp_code BOOLEAN NOT NULL DEFAULT false,
    pin_mode TEXT NOT NULL DEFAULT 'daily' CHECK (pin_mode IN ('daily', 'fixed', 'off')),
    fixed_pin TEXT CHECK (fixed_pin IS NULL OR fixed_pin ~ '^[0-9]{4}$'),
    pin_salt TEXT NOT NULL DEFAULT (gen_random_uuid()::text),
    panel_password_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE public.club_settings ADD COLUMN IF NOT EXISTS pin_mode TEXT NOT NULL DEFAULT 'daily'`,
  `ALTER TABLE public.club_settings ADD COLUMN IF NOT EXISTS fixed_pin TEXT`,
  `ALTER TABLE public.club_settings ADD COLUMN IF NOT EXISTS pin_salt TEXT NOT NULL DEFAULT (gen_random_uuid()::text)`,
  `ALTER TABLE public.club_settings ADD COLUMN IF NOT EXISTS panel_password_hash TEXT`,
  `CREATE OR REPLACE FUNCTION public.club_handle_updated_at()
   RETURNS TRIGGER
   LANGUAGE plpgsql
   SET search_path = ''
   AS $$
   BEGIN
     NEW.updated_at = now();
     RETURN NEW;
   END;
   $$`,
  `DROP TRIGGER IF EXISTS trg_club_settings_updated_at ON public.club_settings`,
  `CREATE TRIGGER trg_club_settings_updated_at
   BEFORE UPDATE ON public.club_settings
   FOR EACH ROW EXECUTE FUNCTION public.club_handle_updated_at()`,
  `CREATE TABLE IF NOT EXISTS public.club_wheel_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    label TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 80),
    kind TEXT NOT NULL CHECK (kind IN ('discount_percent', 'gift', 'try_again')),
    value INTEGER NOT NULL DEFAULT 0 CHECK (value BETWEEN 0 AND 100),
    weight INTEGER NOT NULL DEFAULT 10 CHECK (weight BETWEEN 0 AND 1000),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_club_wheel_slots_tenant
   ON public.club_wheel_slots (tenant_id, is_active, sort_order ASC)`,
  `CREATE TABLE IF NOT EXISTS public.club_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
    whatsapp TEXT NOT NULL CHECK (whatsapp ~ '^[0-9]{10,15}$'),
    stamps INTEGER NOT NULL DEFAULT 0 CHECK (stamps >= 0),
    total_visits INTEGER NOT NULL DEFAULT 0 CHECK (total_visits >= 0),
    cycles_completed INTEGER NOT NULL DEFAULT 0 CHECK (cycles_completed >= 0),
    verification_code_hash TEXT,
    verification_expires_at TIMESTAMPTZ,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_visit_at TIMESTAMPTZ,
    UNIQUE (tenant_id, whatsapp)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_club_members_tenant
   ON public.club_members (tenant_id, last_visit_at DESC NULLS LAST)`,
  `CREATE TABLE IF NOT EXISTS public.club_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.club_members(id) ON DELETE CASCADE,
    source public.access_source_enum NOT NULL DEFAULT 'direct',
    spin_used BOOLEAN NOT NULL DEFAULT false,
    spun_slot_id UUID REFERENCES public.club_wheel_slots(id) ON DELETE SET NULL,
    spun_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_club_visits_tenant_member
   ON public.club_visits (tenant_id, member_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS public.club_prizes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.club_members(id) ON DELETE CASCADE,
    visit_id UUID REFERENCES public.club_visits(id) ON DELETE SET NULL,
    wheel_slot_id UUID REFERENCES public.club_wheel_slots(id) ON DELETE SET NULL,
    source TEXT NOT NULL CHECK (source IN ('wheel', 'stamps')),
    label TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE CHECK (code ~ '^KX-[A-Z0-9]{6}$'),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'redeemed', 'expired')),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    redeemed_at TIMESTAMPTZ,
    redeemed_by UUID
  )`,
  `CREATE INDEX IF NOT EXISTS idx_club_prizes_tenant_status
   ON public.club_prizes (tenant_id, status, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_club_prizes_code
   ON public.club_prizes (code)`,
  `CREATE OR REPLACE FUNCTION public.seed_default_club_data()
   RETURNS TRIGGER
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path = ''
   AS $$
   BEGIN
     INSERT INTO public.club_settings (tenant_id, is_active, stamp_goal, stamp_prize)
     VALUES (NEW.id, COALESCE(NEW.is_demo, false), 10, '1 Serviço ou Brinde Especial Grátis')
     ON CONFLICT (tenant_id) DO NOTHING;

     IF NOT EXISTS (
       SELECT 1 FROM public.club_wheel_slots s WHERE s.tenant_id = NEW.id
     ) THEN
       INSERT INTO public.club_wheel_slots (tenant_id, sort_order, label, kind, value, weight, is_active)
       VALUES
         (NEW.id, 0, '5% de Desconto', 'discount_percent', 5, 30, true),
         (NEW.id, 1, '10% de Desconto', 'discount_percent', 10, 20, true),
         (NEW.id, 2, '15% de Desconto', 'discount_percent', 15, 10, true),
         (NEW.id, 3, 'Brinde Surpresa', 'gift', 0, 15, true),
         (NEW.id, 4, 'Tente de Novo', 'try_again', 0, 25, true);
     END IF;
     RETURN NEW;
   END;
   $$`,
  `DROP TRIGGER IF EXISTS trg_seed_tenant_club ON public.tenants`,
  `CREATE TRIGGER trg_seed_tenant_club
   AFTER INSERT ON public.tenants
   FOR EACH ROW EXECUTE FUNCTION public.seed_default_club_data()`,
  `INSERT INTO public.club_settings (tenant_id, is_active, stamp_goal, stamp_prize)
   SELECT t.id, COALESCE(t.is_demo, false), 10, '1 Serviço ou Brinde Especial Grátis'
   FROM public.tenants t
   ON CONFLICT (tenant_id) DO NOTHING`,
  `INSERT INTO public.club_wheel_slots (tenant_id, sort_order, label, kind, value, weight, is_active)
   SELECT t.id, v.sort_order, v.label, v.kind, v.value, v.weight, true
   FROM public.tenants t
   CROSS JOIN (
     VALUES
       (0, '5% de Desconto', 'discount_percent', 5, 30),
       (1, '10% de Desconto', 'discount_percent', 10, 20),
       (2, '15% de Desconto', 'discount_percent', 15, 10),
       (3, 'Brinde Surpresa', 'gift', 0, 15),
       (4, 'Tente de Novo', 'try_again', 0, 25)
   ) AS v(sort_order, label, kind, value, weight)
   WHERE NOT EXISTS (
     SELECT 1 FROM public.club_wheel_slots s WHERE s.tenant_id = t.id
   )`,
  `CREATE OR REPLACE FUNCTION public.club_lookup_or_register_member(
     p_tenant_id UUID,
     p_name TEXT,
     p_whatsapp TEXT
   )
   RETURNS JSONB
   LANGUAGE plpgsql
   SECURITY INVOKER
   SET search_path = ''
   AS $$
   DECLARE
     v_tenant RECORD;
     v_settings public.club_settings;
     v_member public.club_members;
     v_visit public.club_visits;
     v_cooldown_seconds INTEGER := 0;
     v_clean_name TEXT;
   BEGIN
     v_clean_name := trim(coalesce(p_name, ''));
     IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 120 THEN
       RAISE EXCEPTION 'Informe seu nome completo.' USING ERRCODE = '22023';
     END IF;
     IF p_whatsapp !~ '^[0-9]{10,15}$' THEN
       RAISE EXCEPTION 'WhatsApp inválido.' USING ERRCODE = '22023';
     END IF;

     SELECT id, is_active, status INTO v_tenant
     FROM public.tenants
     WHERE id = p_tenant_id;

     IF v_tenant.id IS NULL OR NOT v_tenant.is_active OR v_tenant.status NOT IN ('active', 'trial') THEN
       RAISE EXCEPTION 'Loja indisponível.' USING ERRCODE = 'P0002';
     END IF;

     SELECT * INTO v_settings
     FROM public.club_settings
     WHERE tenant_id = p_tenant_id;

     IF v_settings.tenant_id IS NULL OR NOT v_settings.is_active THEN
       RAISE EXCEPTION 'Clube Konnexy inativo para esta loja.' USING ERRCODE = 'P0002';
     END IF;

     INSERT INTO public.club_members (tenant_id, name, whatsapp)
     VALUES (p_tenant_id, v_clean_name, p_whatsapp)
     ON CONFLICT (tenant_id, whatsapp) DO NOTHING;

     SELECT * INTO v_member
     FROM public.club_members
     WHERE tenant_id = p_tenant_id AND whatsapp = p_whatsapp
     FOR UPDATE;

     IF v_member.name <> v_clean_name THEN
       UPDATE public.club_members
       SET name = v_clean_name
       WHERE id = v_member.id
       RETURNING * INTO v_member;
     END IF;

     UPDATE public.club_prizes
     SET status = 'expired'
     WHERE tenant_id = p_tenant_id
       AND member_id = v_member.id
       AND status = 'pending'
       AND expires_at <= now();

     IF v_member.last_visit_at IS NOT NULL AND v_member.last_visit_at > now() - interval '12 hours' THEN
       v_cooldown_seconds := GREATEST(
         1,
         CEIL(EXTRACT(EPOCH FROM ((v_member.last_visit_at + interval '12 hours') - now())))::INTEGER
       );
     END IF;

     SELECT * INTO v_visit
     FROM public.club_visits
     WHERE tenant_id = p_tenant_id
       AND member_id = v_member.id
       AND spin_used = false
       AND created_at > now() - interval '12 hours'
     ORDER BY created_at DESC
     LIMIT 1;

     RETURN jsonb_build_object(
       'stamped', false,
       'cooldown_remaining_seconds', v_cooldown_seconds,
       'available_visit_id', CASE WHEN v_visit.id IS NOT NULL AND NOT v_visit.spin_used THEN v_visit.id ELSE NULL END,
       'loyalty_prize_awarded', NULL,
       'member', to_jsonb(v_member)
     );
   END;
   $$`,
  `CREATE OR REPLACE FUNCTION public.club_checkin_member(
     p_tenant_id UUID,
     p_name TEXT,
     p_whatsapp TEXT,
     p_source public.access_source_enum,
     p_loyalty_prize_code TEXT
   )
   RETURNS JSONB
   LANGUAGE plpgsql
   SECURITY INVOKER
   SET search_path = ''
   AS $$
   DECLARE
     v_tenant RECORD;
     v_settings public.club_settings;
     v_member public.club_members;
     v_visit public.club_visits;
     v_loyalty_prize public.club_prizes;
     v_stamped BOOLEAN := false;
     v_cooldown_seconds INTEGER := 0;
     v_next_stamps INTEGER;
     v_cycles_delta INTEGER := 0;
     v_clean_name TEXT;
   BEGIN
     v_clean_name := trim(coalesce(p_name, ''));
     IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 120 THEN
       RAISE EXCEPTION 'Informe seu nome completo.' USING ERRCODE = '22023';
     END IF;
     IF p_whatsapp !~ '^[0-9]{10,15}$' THEN
       RAISE EXCEPTION 'WhatsApp inválido.' USING ERRCODE = '22023';
     END IF;

     SELECT id, is_active, status INTO v_tenant
     FROM public.tenants
     WHERE id = p_tenant_id;

     IF v_tenant.id IS NULL OR NOT v_tenant.is_active OR v_tenant.status NOT IN ('active', 'trial') THEN
       RAISE EXCEPTION 'Loja indisponível.' USING ERRCODE = 'P0002';
     END IF;

     SELECT * INTO v_settings
     FROM public.club_settings
     WHERE tenant_id = p_tenant_id;

     IF v_settings.tenant_id IS NULL OR NOT v_settings.is_active THEN
       RAISE EXCEPTION 'Clube Konnexy inativo para esta loja.' USING ERRCODE = 'P0002';
     END IF;

     INSERT INTO public.club_members (tenant_id, name, whatsapp)
     VALUES (p_tenant_id, v_clean_name, p_whatsapp)
     ON CONFLICT (tenant_id, whatsapp) DO NOTHING;

     SELECT * INTO v_member
     FROM public.club_members
     WHERE tenant_id = p_tenant_id AND whatsapp = p_whatsapp
     FOR UPDATE;

     UPDATE public.club_prizes
     SET status = 'expired'
     WHERE tenant_id = p_tenant_id
       AND member_id = v_member.id
       AND status = 'pending'
       AND expires_at <= now();

     IF v_member.last_visit_at IS NULL OR v_member.last_visit_at <= now() - interval '12 hours' THEN
       v_stamped := true;
       v_next_stamps := v_member.stamps + 1;

       INSERT INTO public.club_visits (tenant_id, member_id, source, spin_used)
       VALUES (p_tenant_id, v_member.id, COALESCE(p_source, 'direct'), false)
       RETURNING * INTO v_visit;

       IF v_next_stamps >= v_settings.stamp_goal THEN
         v_next_stamps := 0;
         v_cycles_delta := 1;

         INSERT INTO public.club_prizes (
           tenant_id, member_id, visit_id, source, label, code, status, expires_at
         )
         VALUES (
           p_tenant_id,
           v_member.id,
           v_visit.id,
           'stamps',
           v_settings.stamp_prize,
           upper(trim(p_loyalty_prize_code)),
           'pending',
           now() + interval '7 days'
         )
         RETURNING * INTO v_loyalty_prize;
       END IF;

       UPDATE public.club_members
       SET
         name = v_clean_name,
         stamps = v_next_stamps,
         total_visits = total_visits + 1,
         cycles_completed = cycles_completed + v_cycles_delta,
         last_visit_at = now()
       WHERE id = v_member.id
       RETURNING * INTO v_member;
     ELSE
       v_stamped := false;
       v_cooldown_seconds := GREATEST(
         1,
         CEIL(EXTRACT(EPOCH FROM ((v_member.last_visit_at + interval '12 hours') - now())))::INTEGER
       );

       IF v_member.name <> v_clean_name THEN
         UPDATE public.club_members
         SET name = v_clean_name
         WHERE id = v_member.id
         RETURNING * INTO v_member;
       END IF;

       SELECT * INTO v_visit
       FROM public.club_visits
       WHERE tenant_id = p_tenant_id
         AND member_id = v_member.id
         AND spin_used = false
         AND created_at > now() - interval '12 hours'
       ORDER BY created_at DESC
       LIMIT 1;
     END IF;

     RETURN jsonb_build_object(
       'stamped', v_stamped,
       'cooldown_remaining_seconds', v_cooldown_seconds,
       'available_visit_id', CASE WHEN v_visit.id IS NOT NULL AND NOT v_visit.spin_used THEN v_visit.id ELSE NULL END,
       'loyalty_prize_awarded', CASE WHEN v_loyalty_prize.id IS NOT NULL THEN to_jsonb(v_loyalty_prize) ELSE NULL END,
       'member', to_jsonb(v_member)
     );
   END;
   $$`,
  `CREATE OR REPLACE FUNCTION public.club_spin_wheel(
     p_tenant_id UUID,
     p_member_id UUID,
     p_visit_id UUID,
     p_slot_id UUID,
     p_prize_code TEXT
   )
   RETURNS JSONB
   LANGUAGE plpgsql
   SECURITY INVOKER
   SET search_path = ''
   AS $$
   DECLARE
     v_visit public.club_visits;
     v_slot public.club_wheel_slots;
     v_prize public.club_prizes;
   BEGIN
     SELECT * INTO v_visit
     FROM public.club_visits
     WHERE id = p_visit_id
       AND tenant_id = p_tenant_id
       AND member_id = p_member_id
     FOR UPDATE;

     IF v_visit.id IS NULL THEN
       RAISE EXCEPTION 'Visita não encontrada para este cliente.' USING ERRCODE = 'P0002';
     END IF;
     IF v_visit.spin_used THEN
       RAISE EXCEPTION 'Você já girou a roleta nesta visita.' USING ERRCODE = '23514';
     END IF;
     IF v_visit.created_at <= now() - interval '12 hours' THEN
       RAISE EXCEPTION 'O giro desta visita expirou.' USING ERRCODE = '23514';
     END IF;

     SELECT * INTO v_slot
     FROM public.club_wheel_slots
     WHERE id = p_slot_id
       AND tenant_id = p_tenant_id
       AND is_active = true;

     IF v_slot.id IS NULL THEN
       RAISE EXCEPTION 'Prêmio da roleta inválido ou inativo.' USING ERRCODE = '22023';
     END IF;

     UPDATE public.club_visits
     SET spin_used = true, spun_slot_id = v_slot.id, spun_at = now()
     WHERE id = v_visit.id;

     IF v_slot.kind <> 'try_again' THEN
       INSERT INTO public.club_prizes (
         tenant_id, member_id, visit_id, wheel_slot_id, source, label, code, status, expires_at
       )
       VALUES (
         p_tenant_id,
         p_member_id,
         v_visit.id,
         v_slot.id,
         'wheel',
         v_slot.label,
         upper(trim(p_prize_code)),
         'pending',
         now() + interval '7 days'
       )
       RETURNING * INTO v_prize;
     END IF;

     RETURN jsonb_build_object(
       'slot', jsonb_build_object(
         'id', v_slot.id,
         'label', v_slot.label,
         'kind', v_slot.kind,
         'value', v_slot.value,
         'sort_order', v_slot.sort_order
       ),
       'prize', CASE WHEN v_prize.id IS NOT NULL THEN to_jsonb(v_prize) ELSE NULL END
     );
   END;
   $$`,
  `CREATE OR REPLACE FUNCTION public.club_redeem_prize(
     p_tenant_id UUID,
     p_code TEXT,
     p_actor_id UUID
   )
   RETURNS JSONB
   LANGUAGE plpgsql
   SECURITY INVOKER
   SET search_path = ''
   AS $$
   DECLARE
     v_prize public.club_prizes;
     v_member_name TEXT;
     v_member_whatsapp TEXT;
   BEGIN
     SELECT * INTO v_prize
     FROM public.club_prizes
     WHERE tenant_id = p_tenant_id
       AND upper(code) = upper(trim(p_code))
     FOR UPDATE;

     IF v_prize.id IS NULL THEN
       RAISE EXCEPTION 'Código de prêmio não encontrado nesta loja.' USING ERRCODE = 'P0002';
     END IF;

     SELECT name, whatsapp INTO v_member_name, v_member_whatsapp
     FROM public.club_members
     WHERE id = v_prize.member_id;

     IF v_prize.status = 'pending' AND v_prize.expires_at <= now() THEN
       UPDATE public.club_prizes
       SET status = 'expired'
       WHERE id = v_prize.id
       RETURNING * INTO v_prize;

       RETURN jsonb_build_object(
         'ok', false,
         'reason', 'expired',
         'prize', to_jsonb(v_prize) || jsonb_build_object('member_name', v_member_name, 'member_whatsapp', v_member_whatsapp)
       );
     END IF;

     IF v_prize.status <> 'pending' THEN
       RETURN jsonb_build_object(
         'ok', false,
         'reason', v_prize.status,
         'prize', to_jsonb(v_prize) || jsonb_build_object('member_name', v_member_name, 'member_whatsapp', v_member_whatsapp)
       );
     END IF;

     UPDATE public.club_prizes
     SET status = 'redeemed', redeemed_at = now(), redeemed_by = p_actor_id
     WHERE id = v_prize.id
     RETURNING * INTO v_prize;

     RETURN jsonb_build_object(
       'ok', true,
       'reason', 'redeemed',
       'prize', to_jsonb(v_prize) || jsonb_build_object('member_name', v_member_name, 'member_whatsapp', v_member_whatsapp)
     );
   END;
   $$`
];

/**
 * Garante de forma idempotente que as tabelas e funções do Clube Konnexy
 * existam no Neon PostgreSQL conectado via DATABASE_URL.
 */
export async function ensureClubSchema(): Promise<void> {
  if (schemaReady) return;
  if (bootstrapPromise) return bootstrapPromise;

  bootstrapPromise = (async () => {
    try {
      const check = await query<{ tbl: string | null; fn: string | null; col: string | null; pwd_col: string | null; lookup_fn: string | null }>(
        `SELECT
           to_regclass('public.club_settings')::text AS tbl,
           to_regproc('public.club_checkin_member')::text AS fn,
           (SELECT column_name::text FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'club_settings' AND column_name = 'pin_mode' LIMIT 1) AS col,
           (SELECT column_name::text FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'club_settings' AND column_name = 'panel_password_hash' LIMIT 1) AS pwd_col,
           to_regproc('public.club_lookup_or_register_member')::text AS lookup_fn`
      );
      if (check[0]?.tbl && check[0]?.fn && check[0]?.col && check[0]?.pwd_col && check[0]?.lookup_fn) {
        schemaReady = true;
        return;
      }

      for (const statement of DDL_STATEMENTS) {
        await query(statement);
      }
      schemaReady = true;
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}
