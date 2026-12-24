import 'server-only';
import { query } from '@/lib/db';
import { AccessError, requireSession } from '@/lib/auth/session';
import { requireOwnedTenant } from '@/lib/tenants';
import { isDemoSlug } from '@/lib/demo-tenants';
import { getDemoClubStore } from '@/lib/clube/demo';
import { ensureClubSchema } from '@/lib/clube/schema-bootstrap';
import { computeDailyPin, getBrazilDateString, timingSafePinEqual } from '@/lib/clube/pin';
import {
  computePasswordTag,
  getClubPanelSessionTag,
  hashClubPanelPassword,
  setClubPanelSession,
  verifyClubPanelPassword
} from '@/lib/clube/panel-auth';
import { generatePrizeCode, selectWeightedSlot } from '@/lib/clube/wheel';
import type { AccessSource } from '@/types/phygital';
import type {
  ClubAdminSummaryDTO,
  ClubDashboardDTO,
  ClubMember,
  ClubMemberStateDTO,
  ClubPinMode,
  ClubPrize,
  ClubSettings,
  ClubWheelSlot,
  PublicClubStoreDTO,
  PublicClubWheelSlot,
  WheelSlotKind
} from '@/types/clube';

interface PublicStoreRow {
  id: string;
  slug: string;
  name: string;
  nicho: string;
  logo_url: string | null;
  primary_color: string;
  whatsapp_feedback: string | null;
  tenant_active: boolean;
  tenant_status: string;
  is_demo: boolean;
  club_active: boolean | null;
  stamp_goal: number | null;
  stamp_prize: string | null;
  welcome_text: string | null;
  require_whatsapp_code: boolean | null;
  pin_mode: ClubPinMode | null;
}

export async function getPublicClubStore(slug: string): Promise<PublicClubStoreDTO | null> {
  if (isDemoSlug(slug)) {
    return getDemoClubStore(slug);
  }

  let rows: PublicStoreRow[] = [];
  try {
    await ensureClubSchema();
    rows = await query<PublicStoreRow>(
      `SELECT
         t.id, t.slug, t.name, t.nicho, t.logo_url, t.primary_color,
         t.whatsapp_feedback, t.is_active AS tenant_active, t.status AS tenant_status,
         t.is_demo,
         cs.is_active AS club_active,
         cs.stamp_goal,
         cs.stamp_prize,
         cs.welcome_text,
         cs.require_whatsapp_code,
         cs.pin_mode
       FROM public.tenants t
       LEFT JOIN public.club_settings cs ON cs.tenant_id = t.id
       WHERE t.slug = $1
       LIMIT 1`,
      [slug]
    );
  } catch (error) {
    if (slug === 'estetica-lumina') {
      return getDemoClubStore(slug);
    }
    throw error;
  }

  const row = rows[0];
  if (!row) {
    if (slug === 'estetica-lumina') {
      return getDemoClubStore(slug);
    }
    return null;
  }

  if (!row.tenant_active || !['active', 'trial'].includes(row.tenant_status)) {
    return null;
  }

  const slots = await query<PublicClubWheelSlot>(
    `SELECT id, sort_order, label, kind, value
     FROM public.club_wheel_slots
     WHERE tenant_id = $1::uuid AND is_active = true
     ORDER BY sort_order ASC, created_at ASC`,
    [row.id]
  );

  return {
    demo: Boolean(row.is_demo),
    tenant: {
      id: row.id,
      slug: row.slug,
      name: row.name,
      nicho: row.nicho,
      logo_url: row.logo_url,
      primary_color: row.primary_color,
      whatsapp_feedback: row.whatsapp_feedback
    },
    settings: {
      is_active: Boolean(row.club_active),
      stamp_goal: Number(row.stamp_goal ?? 10),
      stamp_prize: row.stamp_prize || '1 Serviço ou Brinde Especial Grátis',
      welcome_text:
        row.welcome_text ||
        'Acumule carimbos a cada visita e gire a roleta de prêmios!',
      require_whatsapp_code: Boolean(row.require_whatsapp_code),
      require_pin: (row.pin_mode || 'daily') !== 'off'
    },
    slots
  };
}

async function resolveCurrentCashierPin(settings: {
  tenant_id: string;
  pin_mode?: ClubPinMode | null;
  fixed_pin?: string | null;
  pin_salt?: string | null;
}): Promise<{ mode: ClubPinMode; current_pin: string | null; date_brt: string }> {
  const mode: ClubPinMode = settings.pin_mode || 'daily';
  const dateBrt = getBrazilDateString();
  if (mode === 'off') {
    return { mode, current_pin: null, date_brt: dateBrt };
  }
  if (mode === 'fixed') {
    return { mode, current_pin: settings.fixed_pin || null, date_brt: dateBrt };
  }
  const currentPin = await computeDailyPin(
    settings.tenant_id,
    settings.pin_salt || settings.tenant_id
  );
  return { mode, current_pin: currentPin, date_brt: dateBrt };
}

async function verifyStorePinOrThrow(tenantId: string, providedPin: string): Promise<void> {
  const rows = await query<{
    tenant_id: string;
    pin_mode: ClubPinMode;
    fixed_pin: string | null;
    pin_salt: string;
  }>(
    `SELECT tenant_id, pin_mode, fixed_pin, pin_salt
     FROM public.club_settings
     WHERE tenant_id = $1::uuid
     LIMIT 1`,
    [tenantId]
  );

  const settings = rows[0];
  if (!settings) {
    throw new AccessError(404, 'Clube Konnexy não configurado.');
  }
  if (settings.pin_mode === 'off') return;

  const resolved = await resolveCurrentCashierPin(settings);
  if (!resolved.current_pin || !timingSafePinEqual(providedPin, resolved.current_pin)) {
    throw new AccessError(403, 'Código do caixa incorreto. Confirme os 4 dígitos no balcão.');
  }
}

export async function getMemberCardState(
  tenantId: string,
  memberId: string
): Promise<ClubMemberStateDTO | null> {
  const members = await query<ClubMember>(
    `SELECT id, tenant_id, name, whatsapp, stamps, total_visits, cycles_completed, created_at, last_visit_at
     FROM public.club_members
     WHERE id = $1::uuid AND tenant_id = $2::uuid
     LIMIT 1`,
    [memberId, tenantId]
  );
  const member = members[0];
  if (!member) return null;

  await query(
    `UPDATE public.club_prizes
     SET status = 'expired'
     WHERE tenant_id = $1::uuid
       AND member_id = $2::uuid
       AND status = 'pending'
       AND expires_at <= now()`,
    [tenantId, memberId]
  );

  const visits = await query<{ id: string }>(
    `SELECT id
     FROM public.club_visits
     WHERE tenant_id = $1::uuid
       AND member_id = $2::uuid
       AND spin_used = false
       AND created_at > now() - interval '12 hours'
     ORDER BY created_at DESC
     LIMIT 1`,
    [tenantId, memberId]
  );

  const prizes = await query<ClubPrize>(
    `SELECT id, tenant_id, member_id, visit_id, wheel_slot_id, source, label, code, status, expires_at, created_at, redeemed_at
     FROM public.club_prizes
     WHERE tenant_id = $1::uuid AND member_id = $2::uuid
     ORDER BY created_at DESC
     LIMIT 25`,
    [tenantId, memberId]
  );

  let cooldownRemainingSeconds = 0;
  if (member.last_visit_at) {
    const nextAllowedMs = new Date(member.last_visit_at).getTime() + 12 * 60 * 60 * 1000;
    cooldownRemainingSeconds = Math.max(0, Math.ceil((nextAllowedMs - Date.now()) / 1000));
  }

  const settingsRows = await query<{ pin_mode: ClubPinMode }>(
    'SELECT pin_mode FROM public.club_settings WHERE tenant_id = $1::uuid LIMIT 1',
    [tenantId]
  );
  const requirePin = (settingsRows[0]?.pin_mode || 'daily') !== 'off';
  const availableVisitId = visits[0]?.id || null;

  return {
    member,
    available_visit_id: availableVisitId,
    cooldown_remaining_seconds: cooldownRemainingSeconds,
    needs_pin_to_stamp: requirePin && cooldownRemainingSeconds === 0 && !availableVisitId,
    prizes
  };
}

export async function checkinClubMember(
  slug: string,
  input: { name: string; whatsapp: string; source: AccessSource; pin?: string }
): Promise<{ tenantId: string; state: ClubMemberStateDTO }> {
  const store = await getPublicClubStore(slug);
  if (!store || !store.settings.is_active) {
    throw new AccessError(404, 'Clube Konnexy não está ativo para este estabelecimento.');
  }
  if (store.demo) {
    throw new AccessError(400, 'Esta página é uma demonstração. Ative o Clube em uma loja real.');
  }

  const providedPin = (input.pin || '').trim();
  const shouldStampNow = !store.settings.require_pin || providedPin.length === 4;

  if (store.settings.require_pin && providedPin.length === 4) {
    await verifyStorePinOrThrow(store.tenant.id, providedPin);
  }

  type CheckinRpcPayload = {
    stamped: boolean;
    cooldown_remaining_seconds: number;
    available_visit_id: string | null;
    loyalty_prize_awarded: ClubPrize | null;
    member: ClubMember;
  };
  let resultPayload: CheckinRpcPayload | null = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      if (shouldStampNow) {
        const rows = await query<{ res: CheckinRpcPayload }>(
          `SELECT public.club_checkin_member(
             $1::uuid,
             $2::text,
             $3::text,
             $4::public.access_source_enum,
             $5::text
           ) AS res`,
          [
            store.tenant.id,
            input.name,
            input.whatsapp,
            input.source,
            generatePrizeCode()
          ]
        );
        resultPayload = rows[0]?.res || null;
      } else {
        const rows = await query<{ res: CheckinRpcPayload }>(
          `SELECT public.club_lookup_or_register_member(
             $1::uuid,
             $2::text,
             $3::text
           ) AS res`,
          [store.tenant.id, input.name, input.whatsapp]
        );
        resultPayload = rows[0]?.res || null;
      }
      break;
    } catch (error) {
      if (String(error).includes('23505') && attempt < 2) {
        continue;
      }
      if (String(error).includes('P0002')) {
        throw new AccessError(404, 'Clube Konnexy indisponível para esta loja.');
      }
      throw error;
    }
  }

  if (!resultPayload?.member) {
    throw new AccessError(503, 'Não foi possível registrar o check-in agora.');
  }

  const prizes = await query<ClubPrize>(
    `SELECT id, tenant_id, member_id, visit_id, wheel_slot_id, source, label, code, status, expires_at, created_at, redeemed_at
     FROM public.club_prizes
     WHERE tenant_id = $1::uuid AND member_id = $2::uuid
     ORDER BY created_at DESC
     LIMIT 25`,
    [store.tenant.id, resultPayload.member.id]
  );

  return {
    tenantId: store.tenant.id,
    state: {
      member: resultPayload.member,
      available_visit_id: resultPayload.available_visit_id,
      cooldown_remaining_seconds: resultPayload.cooldown_remaining_seconds,
      needs_pin_to_stamp:
        store.settings.require_pin &&
        resultPayload.cooldown_remaining_seconds === 0 &&
        !resultPayload.available_visit_id,
      prizes,
      stamped: resultPayload.stamped,
      loyalty_prize_awarded: resultPayload.loyalty_prize_awarded
    }
  };
}

export async function stampClubMemberWithPin(
  slug: string,
  memberId: string,
  input: { pin: string; source: AccessSource }
): Promise<ClubMemberStateDTO> {
  const store = await getPublicClubStore(slug);
  if (!store || !store.settings.is_active) {
    throw new AccessError(404, 'Clube Konnexy indisponível.');
  }
  if (store.demo) {
    throw new AccessError(400, 'Modo demonstração.');
  }

  const members = await query<ClubMember>(
    `SELECT id, tenant_id, name, whatsapp, stamps, total_visits, cycles_completed, created_at, last_visit_at
     FROM public.club_members
     WHERE id = $1::uuid AND tenant_id = $2::uuid
     LIMIT 1`,
    [memberId, store.tenant.id]
  );
  const member = members[0];
  if (!member) {
    throw new AccessError(401, 'Sessão expirada. Informe seu nome e WhatsApp novamente.');
  }

  await verifyStorePinOrThrow(store.tenant.id, input.pin);

  const { state } = await checkinClubMember(slug, {
    name: member.name,
    whatsapp: member.whatsapp,
    source: input.source,
    pin: input.pin
  });

  return state;
}

export async function spinClubWheel(
  slug: string,
  memberId: string,
  visitId: string
): Promise<{
  slot: { id: string; label: string; kind: WheelSlotKind; value: number; sort_order: number };
  prize: ClubPrize | null;
  state: ClubMemberStateDTO | null;
}> {
  const store = await getPublicClubStore(slug);
  if (!store || !store.settings.is_active) {
    throw new AccessError(404, 'Clube Konnexy indisponível.');
  }
  if (store.demo) {
    throw new AccessError(400, 'Sorteio indisponível no modo demonstração.');
  }

  const slotsWithWeights = await query<ClubWheelSlot>(
    `SELECT id, tenant_id, sort_order, label, kind, value, weight, is_active
     FROM public.club_wheel_slots
     WHERE tenant_id = $1::uuid AND is_active = true
     ORDER BY sort_order ASC, created_at ASC`,
    [store.tenant.id]
  );

  const chosenSlot = selectWeightedSlot(slotsWithWeights);

  type SpinRpcPayload = {
    slot: { id: string; label: string; kind: WheelSlotKind; value: number; sort_order: number };
    prize: ClubPrize | null;
  };
  let spinResult: SpinRpcPayload | null = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const rows = await query<{ res: SpinRpcPayload }>(
        `SELECT public.club_spin_wheel(
           $1::uuid,
           $2::uuid,
           $3::uuid,
           $4::uuid,
           $5::text
         ) AS res`,
        [store.tenant.id, memberId, visitId, chosenSlot.id, generatePrizeCode()]
      );
      spinResult = rows[0]?.res || null;
      break;
    } catch (error) {
      const msg = String(error);
      if (msg.includes('23505') && attempt < 2) continue;
      if (msg.includes('23514')) {
        throw new AccessError(409, 'Você já utilizou o giro desta visita.');
      }
      if (msg.includes('P0002')) {
        throw new AccessError(404, 'Visita inválida para giro.');
      }
      throw error;
    }
  }

  if (!spinResult) {
    throw new AccessError(503, 'Não foi possível concluir o giro agora.');
  }

  const state = await getMemberCardState(store.tenant.id, memberId);
  return {
    slot: spinResult.slot,
    prize: spinResult.prize,
    state
  };
}

export async function hasValidClubPanelAccess(
  tenantId: string
): Promise<{ authorized: boolean; actorId: string | null }> {
  await ensureClubSchema();
  const cookieTag = await getClubPanelSessionTag(tenantId);
  if (cookieTag) {
    const rows = await query<{
      is_active: boolean;
      status: string;
      panel_password_hash: string | null;
    }>(
      `SELECT t.is_active, t.status, cs.panel_password_hash
       FROM public.tenants t
       JOIN public.club_settings cs ON cs.tenant_id = t.id
       WHERE t.id = $1::uuid
       LIMIT 1`,
      [tenantId]
    );
    const row = rows[0];
    if (
      row &&
      row.is_active &&
      ['active', 'trial'].includes(row.status) &&
      row.panel_password_hash &&
      (await computePasswordTag(row.panel_password_hash)) === cookieTag
    ) {
      return { authorized: true, actorId: null };
    }
  }

  try {
    const session = await requireOwnedTenant(tenantId);
    return { authorized: true, actorId: session.user.id };
  } catch {
    return { authorized: false, actorId: null };
  }
}

export async function requireClubManagerAccess(
  tenantId: string
): Promise<{ actorId: string | null }> {
  const access = await hasValidClubPanelAccess(tenantId);
  if (!access.authorized) {
    throw new AccessError(401, 'Entre com a senha do painel do Clube para continuar.');
  }
  return { actorId: access.actorId };
}

export async function getClubPanelPageContext(slug: string): Promise<{
  tenant: { id: string; slug: string; name: string; nicho: string; logo_url: string | null };
  has_panel_password: boolean;
  authorized: boolean;
} | null> {
  await ensureClubSchema();
  const rows = await query<{
    id: string;
    slug: string;
    name: string;
    nicho: string;
    logo_url: string | null;
    is_active: boolean;
    status: string;
    is_demo: boolean;
    panel_password_hash: string | null;
  }>(
    `SELECT
       t.id, t.slug, t.name, t.nicho, t.logo_url, t.is_active, t.status, t.is_demo,
       cs.panel_password_hash
     FROM public.tenants t
     LEFT JOIN public.club_settings cs ON cs.tenant_id = t.id
     WHERE t.slug = $1
     LIMIT 1`,
    [slug]
  );

  const row = rows[0];
  if (!row || row.is_demo || !row.is_active || !['active', 'trial'].includes(row.status)) {
    return null;
  }

  const access = await hasValidClubPanelAccess(row.id);
  return {
    tenant: {
      id: row.id,
      slug: row.slug,
      name: row.name,
      nicho: row.nicho,
      logo_url: row.logo_url
    },
    has_panel_password: Boolean(row.panel_password_hash),
    authorized: access.authorized
  };
}

export async function authenticateClubPanel(
  slug: string,
  password: string
): Promise<{ tenantId: string; pwdTag: string }> {
  await ensureClubSchema();
  const rows = await query<{
    id: string;
    is_active: boolean;
    status: string;
    is_demo: boolean;
    panel_password_hash: string | null;
  }>(
    `SELECT t.id, t.is_active, t.status, t.is_demo, cs.panel_password_hash
     FROM public.tenants t
     LEFT JOIN public.club_settings cs ON cs.tenant_id = t.id
     WHERE t.slug = $1
     LIMIT 1`,
    [slug]
  );

  const row = rows[0];
  if (!row || row.is_demo || !row.is_active || !['active', 'trial'].includes(row.status)) {
    throw new AccessError(404, 'Painel do Clube indisponível para este estabelecimento.');
  }
  if (!row.panel_password_hash) {
    throw new AccessError(403, 'A senha deste painel ainda não foi configurada pelo administrador.');
  }

  const valid = await verifyClubPanelPassword(password, row.panel_password_hash);
  if (!valid) {
    throw new AccessError(401, 'Senha incorreta.');
  }

  return {
    tenantId: row.id,
    pwdTag: await computePasswordTag(row.panel_password_hash)
  };
}

export async function adminSetClubPanelPassword(
  tenantId: string,
  password: string,
  activateClub = true
): Promise<void> {
  await requireSession(true);
  await ensureClubSchema();
  const hash = await hashClubPanelPassword(password);
  await query(
    `INSERT INTO public.club_settings (tenant_id, is_active, stamp_goal, stamp_prize, panel_password_hash)
     VALUES ($1::uuid, $2, 10, '1 Serviço ou Brinde Especial Grátis', $3)
     ON CONFLICT (tenant_id) DO UPDATE SET
       panel_password_hash = EXCLUDED.panel_password_hash,
       is_active = CASE WHEN $2 THEN true ELSE public.club_settings.is_active END`,
    [tenantId, activateClub, hash]
  );
}

export async function getClubDashboardData(
  tenantId: string,
  periodDays = 30
): Promise<ClubDashboardDTO> {
  await requireClubManagerAccess(tenantId);

  const safeDays = [7, 30, 90, 365].includes(periodDays) ? periodDays : 30;

  // Expira prêmios vencidos do tenant ao abrir o painel
  await query(
    `UPDATE public.club_prizes
     SET status = 'expired'
     WHERE tenant_id = $1::uuid
       AND status = 'pending'
       AND expires_at <= now()`,
    [tenantId]
  );

  // Garante existência de configurações padrão se o tenant for antigo
  await query(
    `INSERT INTO public.club_settings (tenant_id, is_active, stamp_goal, stamp_prize)
     VALUES ($1::uuid, false, 10, '1 Serviço ou Brinde Especial Grátis')
     ON CONFLICT (tenant_id) DO NOTHING`,
    [tenantId]
  );

  const [settingsRow] = await query<ClubSettings & { panel_password_hash?: string | null }>(
    `SELECT tenant_id, is_active, stamp_goal, stamp_prize, welcome_text, require_whatsapp_code,
            pin_mode, fixed_pin, pin_salt, panel_password_hash, created_at, updated_at
     FROM public.club_settings WHERE tenant_id = $1::uuid LIMIT 1`,
    [tenantId]
  );

  const slots = await query<ClubWheelSlot>(
    `SELECT * FROM public.club_wheel_slots
     WHERE tenant_id = $1::uuid
     ORDER BY sort_order ASC, created_at ASC`,
    [tenantId]
  );

  const members = await query<ClubMember>(
    `SELECT id, tenant_id, name, whatsapp, stamps, total_visits, cycles_completed, created_at, last_visit_at
     FROM public.club_members
     WHERE tenant_id = $1::uuid
     ORDER BY last_visit_at DESC NULLS LAST, created_at DESC
     LIMIT 300`,
    [tenantId]
  );

  const prizes = await query<ClubPrize>(
    `SELECT
       p.id, p.tenant_id, p.member_id, p.visit_id, p.wheel_slot_id,
       p.source, p.label, p.code, p.status, p.expires_at, p.created_at, p.redeemed_at,
       m.name AS member_name, m.whatsapp AS member_whatsapp
     FROM public.club_prizes p
     JOIN public.club_members m ON m.id = p.member_id
     WHERE p.tenant_id = $1::uuid
     ORDER BY
       CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END,
       p.created_at DESC
     LIMIT 250`,
    [tenantId]
  );

  const [kpi] = await query<{
    total_members: string;
    visits_period: string;
    spins_period: string;
    prizes_pending: string;
    prizes_redeemed: string;
    prizes_expired: string;
  }>(
    `SELECT
       (SELECT count(*) FROM public.club_members WHERE tenant_id = $1::uuid) AS total_members,
       (SELECT count(*) FROM public.club_visits WHERE tenant_id = $1::uuid AND created_at >= now() - ($2::integer * interval '1 day')) AS visits_period,
       (SELECT count(*) FROM public.club_visits WHERE tenant_id = $1::uuid AND spin_used = true AND spun_at >= now() - ($2::integer * interval '1 day')) AS spins_period,
       (SELECT count(*) FROM public.club_prizes WHERE tenant_id = $1::uuid AND status = 'pending') AS prizes_pending,
       (SELECT count(*) FROM public.club_prizes WHERE tenant_id = $1::uuid AND status = 'redeemed') AS prizes_redeemed,
       (SELECT count(*) FROM public.club_prizes WHERE tenant_id = $1::uuid AND status = 'expired') AS prizes_expired`,
    [tenantId, safeDays]
  );

  const cashierPin = await resolveCurrentCashierPin(settingsRow!);
  const hasPanelPassword = Boolean(settingsRow?.panel_password_hash);
  const safeSettings: ClubSettings = {
    tenant_id: settingsRow!.tenant_id,
    is_active: settingsRow!.is_active,
    stamp_goal: settingsRow!.stamp_goal,
    stamp_prize: settingsRow!.stamp_prize,
    welcome_text: settingsRow!.welcome_text,
    require_whatsapp_code: settingsRow!.require_whatsapp_code,
    pin_mode: settingsRow!.pin_mode,
    fixed_pin: settingsRow!.fixed_pin,
    created_at: settingsRow!.created_at,
    updated_at: settingsRow!.updated_at
  };

  return {
    period_days: safeDays,
    has_panel_password: hasPanelPassword,
    cashier_pin: cashierPin,
    metrics: {
      total_members: Number(kpi?.total_members || 0),
      visits_period: Number(kpi?.visits_period || 0),
      spins_period: Number(kpi?.spins_period || 0),
      prizes_pending: Number(kpi?.prizes_pending || 0),
      prizes_redeemed: Number(kpi?.prizes_redeemed || 0),
      prizes_expired: Number(kpi?.prizes_expired || 0)
    },
    settings: safeSettings,
    slots,
    members,
    prizes
  };
}

export async function saveClubConfiguration(
  tenantId: string,
  payload: {
    is_active: boolean;
    stamp_goal: number;
    stamp_prize: string;
    welcome_text: string;
    require_whatsapp_code: boolean;
    pin_mode: ClubPinMode;
    fixed_pin: string | null;
    new_panel_password?: string;
    slots: Array<{
      id?: string;
      label: string;
      kind: WheelSlotKind;
      value: number;
      weight: number;
      is_active: boolean;
    }>;
  }
): Promise<ClubDashboardDTO> {
  await requireClubManagerAccess(tenantId);

  const nextHash = payload.new_panel_password?.trim()
    ? await hashClubPanelPassword(payload.new_panel_password.trim())
    : null;

  await query(
    `INSERT INTO public.club_settings (
       tenant_id, is_active, stamp_goal, stamp_prize, welcome_text, require_whatsapp_code, pin_mode, fixed_pin, panel_password_hash
     )
     VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (tenant_id) DO UPDATE SET
       is_active = EXCLUDED.is_active,
       stamp_goal = EXCLUDED.stamp_goal,
       stamp_prize = EXCLUDED.stamp_prize,
       welcome_text = EXCLUDED.welcome_text,
       require_whatsapp_code = EXCLUDED.require_whatsapp_code,
       pin_mode = EXCLUDED.pin_mode,
       fixed_pin = EXCLUDED.fixed_pin,
       panel_password_hash = COALESCE($9, public.club_settings.panel_password_hash)`,
    [
      tenantId,
      payload.is_active,
      payload.stamp_goal,
      payload.stamp_prize,
      payload.welcome_text,
      payload.require_whatsapp_code,
      payload.pin_mode,
      payload.pin_mode === 'fixed' ? payload.fixed_pin : null,
      nextHash
    ]
  );

  if (nextHash) {
    const existingSession = await getClubPanelSessionTag(tenantId);
    if (existingSession) {
      await setClubPanelSession(tenantId, await computePasswordTag(nextHash));
    }
  }

  const keptIds: string[] = [];
  for (let i = 0; i < payload.slots.length; i += 1) {
    const slot = payload.slots[i]!;
    if (slot.id) {
      const updated = await query<{ id: string }>(
        `UPDATE public.club_wheel_slots
         SET sort_order = $1, label = $2, kind = $3, value = $4, weight = $5, is_active = $6
         WHERE id = $7::uuid AND tenant_id = $8::uuid
         RETURNING id`,
        [i, slot.label, slot.kind, slot.value, slot.weight, slot.is_active, slot.id, tenantId]
      );
      if (updated[0]?.id) {
        keptIds.push(updated[0].id);
        continue;
      }
    }

    const inserted = await query<{ id: string }>(
      `INSERT INTO public.club_wheel_slots (tenant_id, sort_order, label, kind, value, weight, is_active)
       VALUES ($1::uuid, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [tenantId, i, slot.label, slot.kind, slot.value, slot.weight, slot.is_active]
    );
    if (inserted[0]?.id) {
      keptIds.push(inserted[0].id);
    }
  }

  if (keptIds.length > 0) {
    await query(
      `DELETE FROM public.club_wheel_slots
       WHERE tenant_id = $1::uuid AND NOT (id = ANY($2::uuid[]))`,
      [tenantId, keptIds]
    );
  }

  return getClubDashboardData(tenantId);
}

export async function rotateClubDailyPin(tenantId: string): Promise<ClubDashboardDTO> {
  await requireClubManagerAccess(tenantId);
  await query(
    `UPDATE public.club_settings
     SET pin_salt = gen_random_uuid()::text
     WHERE tenant_id = $1::uuid`,
    [tenantId]
  );
  return getClubDashboardData(tenantId);
}

export async function redeemClubPrize(
  tenantId: string,
  code: string
): Promise<{
  ok: boolean;
  reason: string;
  prize: ClubPrize;
}> {
  const { actorId } = await requireClubManagerAccess(tenantId);
  try {
    const rows = await query<{
      res: { ok: boolean; reason: string; prize: ClubPrize };
    }>(
      'SELECT public.club_redeem_prize($1::uuid, $2::text, $3::uuid) AS res',
      [tenantId, code, actorId]
    );
    const res = rows[0]?.res;
    if (!res) throw new AccessError(503, 'Erro ao processar baixa do prêmio.');
    return res;
  } catch (error) {
    if (String(error).includes('P0002')) {
      throw new AccessError(404, 'Código de prêmio não encontrado nesta loja.');
    }
    throw error;
  }
}

export async function getSuperAdminClubOverview(): Promise<ClubAdminSummaryDTO[]> {
  await requireSession(true);
  await ensureClubSchema();
  const rows = await query<{
    tenant_id: string;
    slug: string;
    name: string;
    is_active: boolean;
    has_panel_password: boolean;
    stamp_goal: number;
    total_members: string;
    total_visits: string;
    prizes_pending: string;
    prizes_redeemed: string;
  }>(
    `SELECT
       t.id AS tenant_id,
       t.slug,
       t.name,
       COALESCE(cs.is_active, false) AS is_active,
       (cs.panel_password_hash IS NOT NULL) AS has_panel_password,
       COALESCE(cs.stamp_goal, 10) AS stamp_goal,
       (SELECT count(*) FROM public.club_members m WHERE m.tenant_id = t.id) AS total_members,
       (SELECT count(*) FROM public.club_visits v WHERE v.tenant_id = t.id) AS total_visits,
       (SELECT count(*) FROM public.club_prizes p WHERE p.tenant_id = t.id AND p.status = 'pending' AND p.expires_at > now()) AS prizes_pending,
       (SELECT count(*) FROM public.club_prizes p WHERE p.tenant_id = t.id AND p.status = 'redeemed') AS prizes_redeemed
     FROM public.tenants t
     LEFT JOIN public.club_settings cs ON cs.tenant_id = t.id
     WHERE t.is_demo = false
     ORDER BY t.created_at DESC`
  );

  return rows.map((r) => ({
    tenant_id: r.tenant_id,
    slug: r.slug,
    name: r.name,
    is_active: Boolean(r.is_active),
    has_panel_password: Boolean(r.has_panel_password),
    stamp_goal: Number(r.stamp_goal || 10),
    total_members: Number(r.total_members || 0),
    total_visits: Number(r.total_visits || 0),
    prizes_pending: Number(r.prizes_pending || 0),
    prizes_redeemed: Number(r.prizes_redeemed || 0)
  }));
}

export async function toggleTenantClubActive(
  tenantId: string,
  isActive: boolean
): Promise<void> {
  await requireSession(true);
  await ensureClubSchema();
  await query(
    `INSERT INTO public.club_settings (tenant_id, is_active, stamp_goal, stamp_prize)
     VALUES ($1::uuid, $2, 10, '1 Serviço ou Brinde Especial Grátis')
     ON CONFLICT (tenant_id) DO UPDATE SET is_active = EXCLUDED.is_active`,
    [tenantId, isActive]
  );
}
