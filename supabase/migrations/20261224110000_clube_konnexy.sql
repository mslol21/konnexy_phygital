-- ============================================================================
-- KONNEXY TAG - CLUBE KONNEXY (FIDELIDADE DIGITAL + ROLETA DE PRÊMIOS)
-- Migration: Tabelas multi-tenant, triggers de seed, funções atômicas e RLS
-- ============================================================================

BEGIN;

-- 1. TABELA: club_settings (Configuração do Clube por Loja/Tenant)
CREATE TABLE IF NOT EXISTS public.club_settings (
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
);

CREATE OR REPLACE FUNCTION public.club_handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_club_settings_updated_at ON public.club_settings;
CREATE TRIGGER trg_club_settings_updated_at
    BEFORE UPDATE ON public.club_settings
    FOR EACH ROW EXECUTE FUNCTION public.club_handle_updated_at();

-- 2. TABELA: club_wheel_slots (Fatia/Prêmios da Roleta por Loja)
CREATE TABLE IF NOT EXISTS public.club_wheel_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    label TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 80),
    kind TEXT NOT NULL CHECK (kind IN ('discount_percent', 'gift', 'try_again')),
    value INTEGER NOT NULL DEFAULT 0 CHECK (value BETWEEN 0 AND 100),
    weight INTEGER NOT NULL DEFAULT 10 CHECK (weight BETWEEN 0 AND 1000),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_club_wheel_slots_tenant
    ON public.club_wheel_slots (tenant_id, is_active, sort_order ASC);

-- 3. TABELA: club_members (Clientes participantes por Loja)
CREATE TABLE IF NOT EXISTS public.club_members (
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
);

CREATE INDEX IF NOT EXISTS idx_club_members_tenant
    ON public.club_members (tenant_id, last_visit_at DESC NULLS LAST);

-- 4. TABELA: club_visits (Visitas válidas: 1 carimbo + 1 giro a cada 12h)
CREATE TABLE IF NOT EXISTS public.club_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.club_members(id) ON DELETE CASCADE,
    source public.access_source_enum NOT NULL DEFAULT 'direct',
    spin_used BOOLEAN NOT NULL DEFAULT false,
    spun_slot_id UUID REFERENCES public.club_wheel_slots(id) ON DELETE SET NULL,
    spun_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_club_visits_tenant_member
    ON public.club_visits (tenant_id, member_id, created_at DESC);

-- 5. TABELA: club_prizes (Prêmios gerados pela roleta ou fidelidade)
CREATE TABLE IF NOT EXISTS public.club_prizes (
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
);

CREATE INDEX IF NOT EXISTS idx_club_prizes_tenant_status
    ON public.club_prizes (tenant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_club_prizes_code
    ON public.club_prizes (code);

-- ============================================================================
-- 6. PROVISIONAMENTO AUTOMÁTICO DO CLUBE AO CRIAR UM NOVO TENANT
-- ============================================================================
CREATE OR REPLACE FUNCTION public.seed_default_club_data()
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
$$;

REVOKE ALL ON FUNCTION public.seed_default_club_data() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS trg_seed_tenant_club ON public.tenants;
CREATE TRIGGER trg_seed_tenant_club
    AFTER INSERT ON public.tenants
    FOR EACH ROW EXECUTE FUNCTION public.seed_default_club_data();

-- Backfill idempotente para tenants já existentes
INSERT INTO public.club_settings (tenant_id, is_active, stamp_goal, stamp_prize)
SELECT t.id, COALESCE(t.is_demo, false), 10, '1 Serviço ou Brinde Especial Grátis'
FROM public.tenants t
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO public.club_wheel_slots (tenant_id, sort_order, label, kind, value, weight, is_active)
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
);

-- ============================================================================
-- 7. FUNÇÕES TRANSACIONAIS ATÔMICAS DO CLUBE KONNEXY
-- ============================================================================

-- 7.0 Consulta ou cadastra membro sem somar carimbo (usado quando requer PIN do caixa)
CREATE OR REPLACE FUNCTION public.club_lookup_or_register_member(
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
$$;

-- 7.1 Check-in do cliente: aplica trava de 12h, soma carimbo e completa ciclo
CREATE OR REPLACE FUNCTION public.club_checkin_member(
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

    -- Garante criação idempotente do membro
    INSERT INTO public.club_members (tenant_id, name, whatsapp)
    VALUES (p_tenant_id, v_clean_name, p_whatsapp)
    ON CONFLICT (tenant_id, whatsapp) DO NOTHING;

    SELECT * INTO v_member
    FROM public.club_members
    WHERE tenant_id = p_tenant_id AND whatsapp = p_whatsapp
    FOR UPDATE;

    -- Expira prêmios vencidos do membro antes de responder
    UPDATE public.club_prizes
    SET status = 'expired'
    WHERE tenant_id = p_tenant_id
      AND member_id = v_member.id
      AND status = 'pending'
      AND expires_at <= now();

    -- Regra anti-abuso: carimbo no máximo 1x a cada 12 horas por loja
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

        -- Atualiza apenas o nome caso tenha mudado
        IF v_member.name <> v_clean_name THEN
            UPDATE public.club_members
            SET name = v_clean_name
            WHERE id = v_member.id
            RETURNING * INTO v_member;
        END IF;

        -- Recupera eventual giro pendente da visita atual (dentro das 12h)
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
$$;

-- 7.2 Giro da Roleta: consome visita válida não usada e registra prêmio
CREATE OR REPLACE FUNCTION public.club_spin_wheel(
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
    SET
        spin_used = true,
        spun_slot_id = v_slot.id,
        spun_at = now()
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
$$;

-- 7.3 Baixa de prêmio pelo lojista usando o código único KX-XXXXXX
CREATE OR REPLACE FUNCTION public.club_redeem_prize(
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
    SET
        status = 'redeemed',
        redeemed_at = now(),
        redeemed_by = p_actor_id
    WHERE id = v_prize.id
    RETURNING * INTO v_prize;

    RETURN jsonb_build_object(
        'ok', true,
        'reason', 'redeemed',
        'prize', to_jsonb(v_prize) || jsonb_build_object('member_name', v_member_name, 'member_whatsapp', v_member_whatsapp)
    );
END;
$$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        REVOKE ALL ON FUNCTION public.club_lookup_or_register_member(UUID, TEXT, TEXT) FROM public, anon, authenticated;
        REVOKE ALL ON FUNCTION public.club_checkin_member(UUID, TEXT, TEXT, public.access_source_enum, TEXT) FROM public, anon, authenticated;
        REVOKE ALL ON FUNCTION public.club_spin_wheel(UUID, UUID, UUID, UUID, TEXT) FROM public, anon, authenticated;
        REVOKE ALL ON FUNCTION public.club_redeem_prize(UUID, TEXT, UUID) FROM public, anon, authenticated;

        GRANT EXECUTE ON FUNCTION public.club_lookup_or_register_member(UUID, TEXT, TEXT) TO service_role;
        GRANT EXECUTE ON FUNCTION public.club_checkin_member(UUID, TEXT, TEXT, public.access_source_enum, TEXT) TO service_role;
        GRANT EXECUTE ON FUNCTION public.club_spin_wheel(UUID, UUID, UUID, UUID, TEXT) TO service_role;
        GRANT EXECUTE ON FUNCTION public.club_redeem_prize(UUID, TEXT, UUID) TO service_role;
    END IF;
END $$;

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) E ISOLAMENTO MULTI-TENANT ESTRITO
-- ============================================================================
ALTER TABLE public.club_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_wheel_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_prizes ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
       AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
       AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role')
       AND to_regprocedure('private.is_super_admin()') IS NOT NULL
       AND to_regprocedure('auth.uid()') IS NOT NULL THEN
        REVOKE ALL ON public.club_settings, public.club_wheel_slots, public.club_members, public.club_visits, public.club_prizes FROM public, anon, authenticated;
        GRANT SELECT ON public.club_settings, public.club_wheel_slots, public.club_members, public.club_visits, public.club_prizes TO authenticated;
        GRANT ALL ON public.club_settings, public.club_wheel_slots, public.club_members, public.club_visits, public.club_prizes TO service_role;

        DROP POLICY IF EXISTS club_settings_read ON public.club_settings;
        CREATE POLICY club_settings_read ON public.club_settings
            FOR SELECT TO authenticated
            USING (EXISTS (
                SELECT 1 FROM public.tenants t
                WHERE t.id = tenant_id AND (t.owner_id = (SELECT auth.uid()) OR (SELECT private.is_super_admin()))
            ));

        DROP POLICY IF EXISTS club_wheel_slots_read ON public.club_wheel_slots;
        CREATE POLICY club_wheel_slots_read ON public.club_wheel_slots
            FOR SELECT TO authenticated
            USING (EXISTS (
                SELECT 1 FROM public.tenants t
                WHERE t.id = tenant_id AND (t.owner_id = (SELECT auth.uid()) OR (SELECT private.is_super_admin()))
            ));

        DROP POLICY IF EXISTS club_members_read ON public.club_members;
        CREATE POLICY club_members_read ON public.club_members
            FOR SELECT TO authenticated
            USING (EXISTS (
                SELECT 1 FROM public.tenants t
                WHERE t.id = tenant_id AND (t.owner_id = (SELECT auth.uid()) OR (SELECT private.is_super_admin()))
            ));

        DROP POLICY IF EXISTS club_visits_read ON public.club_visits;
        CREATE POLICY club_visits_read ON public.club_visits
            FOR SELECT TO authenticated
            USING (EXISTS (
                SELECT 1 FROM public.tenants t
                WHERE t.id = tenant_id AND (t.owner_id = (SELECT auth.uid()) OR (SELECT private.is_super_admin()))
            ));

        DROP POLICY IF EXISTS club_prizes_read ON public.club_prizes;
        CREATE POLICY club_prizes_read ON public.club_prizes
            FOR SELECT TO authenticated
            USING (EXISTS (
                SELECT 1 FROM public.tenants t
                WHERE t.id = tenant_id AND (t.owner_id = (SELECT auth.uid()) OR (SELECT private.is_super_admin()))
            ));
    END IF;
END $$;

-- Atualiza auditoria RLS quando verify_rls_security_posture() existir no ambiente
DO $$
BEGIN
    IF to_regprocedure('public.verify_rls_security_posture()') IS NOT NULL THEN
        EXECUTE $fn$
        CREATE OR REPLACE FUNCTION public.verify_rls_security_posture()
        RETURNS TABLE (
            table_name TEXT,
            rls_enabled BOOLEAN,
            policy_count BIGINT,
            anon_write_blocked BOOLEAN,
            tenant_isolation_ok BOOLEAN,
            audit_status TEXT
        )
        LANGUAGE plpgsql
        SECURITY DEFINER
        SET search_path = ''
        AS $body$
        BEGIN
            RETURN QUERY
            WITH target_tables AS (
                SELECT unnest(ARRAY[
                    'tenants',
                    'profiles',
                    'tenant_modules',
                    'review_logs',
                    'analytics_events',
                    'tenant_invoices',
                    'security_audit_logs',
                    'club_settings',
                    'club_wheel_slots',
                    'club_members',
                    'club_visits',
                    'club_prizes'
                ]) AS tbl
            )
            SELECT
                t.tbl AS table_name,
                COALESCE(c.relrowsecurity, false) AS rls_enabled,
                COUNT(p.policyname) AS policy_count,
                NOT EXISTS (
                    SELECT 1 FROM pg_catalog.pg_policies pol
                    WHERE pol.schemaname = 'public'
                      AND pol.tablename = t.tbl
                      AND pol.cmd IN ('UPDATE', 'DELETE', 'ALL')
                      AND ('anon' = ANY(pol.roles) OR 'public' = ANY(pol.roles))
                ) AS anon_write_blocked,
                EXISTS (
                    SELECT 1 FROM pg_catalog.pg_policies pol
                    WHERE pol.schemaname = 'public'
                      AND pol.tablename = t.tbl
                      AND (
                          pol.qual ILIKE '%owner_id%'
                          OR pol.qual ILIKE '%tenant_id%'
                          OR pol.qual ILIKE '%is_super_admin%'
                          OR pol.with_check ILIKE '%tenant_id%'
                      )
                ) AS tenant_isolation_ok,
                CASE
                    WHEN COALESCE(c.relrowsecurity, false) = true
                         AND COUNT(p.policyname) > 0
                    THEN 'PASS (BLINDADO)'
                    ELSE 'FAIL (VULNERÁVEL)'
                END AS audit_status
            FROM target_tables t
            LEFT JOIN pg_catalog.pg_namespace n ON n.nspname = 'public'
            LEFT JOIN pg_catalog.pg_class c ON c.relname = t.tbl AND c.relnamespace = n.oid
            LEFT JOIN pg_catalog.pg_policies p ON p.tablename = t.tbl AND p.schemaname = 'public'
            GROUP BY t.tbl, c.relrowsecurity
            ORDER BY t.tbl;
        END;
        $body$;
        $fn$;

        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
            REVOKE ALL ON FUNCTION public.verify_rls_security_posture() FROM public, anon, authenticated;
            GRANT EXECUTE ON FUNCTION public.verify_rls_security_posture() TO service_role;
        END IF;
    END IF;
END $$;

COMMIT;
