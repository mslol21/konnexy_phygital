import 'server-only';
import { query } from '@/lib/db';

let invitesSchemaReady = false;
let invitesBootstrapPromise: Promise<void> | null = null;

const DDL_STATEMENTS: string[] = [
  `CREATE OR REPLACE FUNCTION public.invite_handle_updated_at()
   RETURNS TRIGGER
   LANGUAGE plpgsql
   SET search_path = ''
   AS $$
   BEGIN
     NEW.updated_at = now();
     RETURN NEW;
   END;
   $$`,
  `CREATE TABLE IF NOT EXISTS public.tenant_invites (
    tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
    module_enabled BOOLEAN NOT NULL DEFAULT false,
    is_published BOOLEAN NOT NULL DEFAULT false,
    theme TEXT NOT NULL DEFAULT 'inauguracao' CHECK (theme IN ('inauguracao', 'aniversario', 'natal', 'clube')),
    sender_name TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    event_date TEXT,
    photo_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `DROP TRIGGER IF EXISTS trg_tenant_invites_updated_at ON public.tenant_invites`,
  `CREATE TRIGGER trg_tenant_invites_updated_at
   BEFORE UPDATE ON public.tenant_invites
   FOR EACH ROW EXECUTE FUNCTION public.invite_handle_updated_at()`,
  `CREATE TABLE IF NOT EXISTS public.tenant_invite_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN ('invite_open', 'invite_share')),
    dedupe_key TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_invite_events_dedupe
   ON public.tenant_invite_events (tenant_id, event_type, dedupe_key)
   WHERE dedupe_key IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS idx_tenant_invite_events_lookup
   ON public.tenant_invite_events (tenant_id, event_type, created_at DESC)`
];

/**
 * Garante de forma idempotente que as tabelas e índices de Convites Konnexy
 * existam no Neon PostgreSQL conectado via DATABASE_URL.
 */
export async function ensureInvitesSchema(): Promise<void> {
  if (invitesSchemaReady) return;
  if (invitesBootstrapPromise) return invitesBootstrapPromise;

  invitesBootstrapPromise = (async () => {
    try {
      const check = await query<{ inv: string | null; ev: string | null }>(
        `SELECT
           to_regclass('public.tenant_invites')::text AS inv,
           to_regclass('public.tenant_invite_events')::text AS ev`
      );
      if (check[0]?.inv && check[0]?.ev) {
        invitesSchemaReady = true;
        return;
      }

      for (const statement of DDL_STATEMENTS) {
        await query(statement);
      }
      invitesSchemaReady = true;
    } finally {
      invitesBootstrapPromise = null;
    }
  })();

  return invitesBootstrapPromise;
}
