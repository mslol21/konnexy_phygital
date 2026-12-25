import 'server-only';
import { query } from '@/lib/db';
import { AccessError, requireSession } from '@/lib/auth/session';
import { requireOwnedTenant } from '@/lib/tenants';
import { ensureInvitesSchema } from '@/lib/convites/schema-bootstrap';
import { INVITE_THEMES } from '@/lib/convites/themes';
import type {
  InviteMetricsDTO,
  InviteThemeId,
  PublicInviteDTO,
  SuperAdminInviteOverviewDTO,
  TenantInviteManageDTO
} from '@/types/convites';

interface InviteJoinRow {
  tenant_id: string;
  slug: string;
  store_name: string;
  logo_url: string | null;
  tenant_active: boolean;
  tenant_status: string;
  is_demo: boolean;
  module_enabled: boolean | null;
  is_published: boolean | null;
  theme: InviteThemeId | null;
  sender_name: string | null;
  title: string | null;
  message: string | null;
  event_date: string | null;
  photo_url: string | null;
  updated_at: string | null;
}

async function computeSha256Hex(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function getPublicInviteBySlug(slug: string): Promise<PublicInviteDTO | null> {
  await ensureInvitesSchema();

  const rows = await query<InviteJoinRow>(
    `SELECT
       t.id AS tenant_id,
       t.slug,
       t.name AS store_name,
       t.logo_url,
       t.is_active AS tenant_active,
       t.status AS tenant_status,
       t.is_demo,
       inv.module_enabled,
       inv.is_published,
       inv.theme,
       inv.sender_name,
       inv.title,
       inv.message,
       inv.event_date,
       inv.photo_url,
       inv.updated_at
     FROM public.tenants t
     JOIN public.tenant_invites inv ON inv.tenant_id = t.id
     WHERE t.slug = $1
     LIMIT 1`,
    [slug]
  );

  const row = rows[0];
  if (
    !row ||
    row.is_demo ||
    !row.tenant_active ||
    !['active', 'trial'].includes(row.tenant_status) ||
    !row.module_enabled ||
    !row.is_published
  ) {
    return null;
  }

  const themeId: InviteThemeId =
    row.theme && row.theme in INVITE_THEMES ? row.theme : 'inauguracao';
  const def = INVITE_THEMES[themeId];

  return {
    slug: row.slug,
    store_name: row.store_name,
    logo_url: row.logo_url,
    theme: themeId,
    sender_name: (row.sender_name || '').trim() || row.store_name,
    title: (row.title || '').trim() || def.defaultTitle,
    message: (row.message || '').trim() || def.defaultMessage,
    event_date: row.event_date || null,
    photo_url: row.photo_url || null
  };
}

async function getInviteMetrics(tenantId: string): Promise<InviteMetricsDTO> {
  const rows = await query<{
    opens_total: string;
    opens_30d: string;
    shares_total: string;
    shares_30d: string;
  }>(
    `SELECT
       count(*) FILTER (WHERE event_type = 'invite_open') AS opens_total,
       count(*) FILTER (WHERE event_type = 'invite_open' AND created_at >= now() - interval '30 days') AS opens_30d,
       count(*) FILTER (WHERE event_type = 'invite_share') AS shares_total,
       count(*) FILTER (WHERE event_type = 'invite_share' AND created_at >= now() - interval '30 days') AS shares_30d
     FROM public.tenant_invite_events
     WHERE tenant_id = $1::uuid`,
    [tenantId]
  );

  const r = rows[0];
  return {
    opens_total: Number(r?.opens_total || 0),
    opens_30d: Number(r?.opens_30d || 0),
    shares_total: Number(r?.shares_total || 0),
    shares_30d: Number(r?.shares_30d || 0)
  };
}

export async function getTenantInviteManageData(
  tenantId: string
): Promise<TenantInviteManageDTO> {
  const { tenant } = await requireOwnedTenant(tenantId);
  await ensureInvitesSchema();

  const rows = await query<{
    tenant_id: string;
    module_enabled: boolean;
    is_published: boolean;
    theme: InviteThemeId;
    sender_name: string;
    title: string;
    message: string;
    event_date: string | null;
    photo_url: string | null;
    updated_at: string | null;
  }>(
    'SELECT * FROM public.tenant_invites WHERE tenant_id = $1::uuid LIMIT 1',
    [tenantId]
  );

  const row = rows[0];
  const themeId: InviteThemeId =
    row?.theme && row.theme in INVITE_THEMES ? row.theme : 'inauguracao';
  const def = INVITE_THEMES[themeId];
  const metrics = await getInviteMetrics(tenantId);

  return {
    tenant_id: tenant.id,
    slug: tenant.slug,
    store_name: tenant.name,
    module_enabled: Boolean(row?.module_enabled),
    is_published: Boolean(row?.is_published),
    theme: themeId,
    sender_name: row?.sender_name || tenant.name,
    title: row?.title || def.defaultTitle,
    message: row?.message || def.defaultMessage,
    event_date: row?.event_date || null,
    photo_url: row?.photo_url || null,
    updated_at: row?.updated_at || null,
    metrics
  };
}

export async function saveTenantInvite(
  tenantId: string,
  input: {
    theme: InviteThemeId;
    sender_name: string;
    title: string;
    message: string;
    event_date: string | null;
    photo_url: string | null;
    is_published: boolean;
  }
): Promise<TenantInviteManageDTO> {
  const { role, tenant } = await requireOwnedTenant(tenantId);
  await ensureInvitesSchema();

  const existing = await query<{ module_enabled: boolean }>(
    'SELECT module_enabled FROM public.tenant_invites WHERE tenant_id = $1::uuid LIMIT 1',
    [tenantId]
  );
  const enabled = Boolean(existing[0]?.module_enabled);

  if (!enabled && role !== 'super_admin') {
    throw new AccessError(403, 'O módulo Convites ainda não está habilitado para esta loja.');
  }

  const cleanSender = input.sender_name.trim() || tenant.name;

  await query(
    `INSERT INTO public.tenant_invites (
       tenant_id, module_enabled, is_published, theme, sender_name, title, message, event_date, photo_url
     )
     VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (tenant_id) DO UPDATE SET
       is_published = EXCLUDED.is_published,
       theme = EXCLUDED.theme,
       sender_name = EXCLUDED.sender_name,
       title = EXCLUDED.title,
       message = EXCLUDED.message,
       event_date = EXCLUDED.event_date,
       photo_url = EXCLUDED.photo_url`,
    [
      tenantId,
      enabled,
      input.is_published,
      input.theme,
      cleanSender,
      input.title,
      input.message,
      input.event_date,
      input.photo_url
    ]
  );

  return getTenantInviteManageData(tenantId);
}

export async function getSuperAdminInvitesOverview(): Promise<
  SuperAdminInviteOverviewDTO[]
> {
  await requireSession(true);
  await ensureInvitesSchema();

  const rows = await query<{
    tenant_id: string;
    slug: string;
    store_name: string;
    module_enabled: boolean;
    is_published: boolean;
    theme: InviteThemeId;
    opens_30d: string;
    shares_30d: string;
  }>(
    `SELECT
       t.id AS tenant_id,
       t.slug,
       t.name AS store_name,
       COALESCE(inv.module_enabled, false) AS module_enabled,
       COALESCE(inv.is_published, false) AS is_published,
       COALESCE(inv.theme, 'inauguracao') AS theme,
       (SELECT count(*) FROM public.tenant_invite_events e
        WHERE e.tenant_id = t.id AND e.event_type = 'invite_open' AND e.created_at >= now() - interval '30 days') AS opens_30d,
       (SELECT count(*) FROM public.tenant_invite_events e
        WHERE e.tenant_id = t.id AND e.event_type = 'invite_share' AND e.created_at >= now() - interval '30 days') AS shares_30d
     FROM public.tenants t
     LEFT JOIN public.tenant_invites inv ON inv.tenant_id = t.id
     WHERE t.is_demo = false
     ORDER BY t.created_at DESC`
  );

  return rows.map((r) => ({
    tenant_id: r.tenant_id,
    slug: r.slug,
    store_name: r.store_name,
    module_enabled: Boolean(r.module_enabled),
    is_published: Boolean(r.is_published),
    theme: r.theme && r.theme in INVITE_THEMES ? r.theme : 'inauguracao',
    opens_30d: Number(r.opens_30d || 0),
    shares_30d: Number(r.shares_30d || 0)
  }));
}

export async function toggleTenantInviteModule(
  tenantId: string,
  moduleEnabled: boolean
): Promise<SuperAdminInviteOverviewDTO[]> {
  await requireSession(true);
  await ensureInvitesSchema();

  const tenants = await query<{ id: string; name: string }>(
    'SELECT id, name FROM public.tenants WHERE id = $1::uuid LIMIT 1',
    [tenantId]
  );
  const t = tenants[0];
  if (!t) {
    throw new AccessError(404, 'Estabelecimento não encontrado.');
  }

  const def = INVITE_THEMES.inauguracao;
  await query(
    `INSERT INTO public.tenant_invites (
       tenant_id, module_enabled, is_published, theme, sender_name, title, message
     )
     VALUES ($1::uuid, $2, false, 'inauguracao', $3, $4, $5)
     ON CONFLICT (tenant_id) DO UPDATE SET
       module_enabled = EXCLUDED.module_enabled`,
    [tenantId, moduleEnabled, t.name, def.defaultTitle, def.defaultMessage]
  );

  return getSuperAdminInvitesOverview();
}

export async function recordPublicInviteEvent(
  slug: string,
  eventType: 'invite_open' | 'invite_share',
  dedupeSeed: string
): Promise<boolean> {
  await ensureInvitesSchema();
  const rows = await query<{ tenant_id: string }>(
    `SELECT t.id AS tenant_id
     FROM public.tenants t
     JOIN public.tenant_invites inv ON inv.tenant_id = t.id
     WHERE t.slug = $1
       AND t.is_demo = false
       AND t.is_active = true
       AND t.status IN ('active', 'trial')
       AND inv.module_enabled = true
       AND inv.is_published = true
     LIMIT 1`,
    [slug]
  );

  const tenantId = rows[0]?.tenant_id;
  if (!tenantId) return false;

  const bucketWindow =
    eventType === 'invite_open'
      ? Math.floor(Date.now() / (30 * 60 * 1000)) // 30 min para evitar inflar ao recarregar
      : Math.floor(Date.now() / (10 * 1000)); // 10s anti-duplo clique no compartilhamento

  const dedupeKey = await computeSha256Hex(
    `konnexy-invite-ev:${tenantId}:${eventType}:${dedupeSeed}:${bucketWindow}`
  );

  await query(
    `INSERT INTO public.tenant_invite_events (tenant_id, event_type, dedupe_key)
     VALUES ($1::uuid, $2, $3)
     ON CONFLICT (tenant_id, event_type, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
    [tenantId, eventType, dedupeKey]
  );

  return true;
}
