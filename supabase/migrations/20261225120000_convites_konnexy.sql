-- ============================================================================
-- KONNEXY TAG - CONVITES KONNEXY (CONVITES INTERATIVOS MULTI-TENANT)
-- Migration: Tabelas tenant_invites, tenant_invite_events, RLS e auditoria
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.invite_handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

-- 1. TABELA: tenant_invites (Configuração do convite ativo por loja)
CREATE TABLE IF NOT EXISTS public.tenant_invites (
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
);

DROP TRIGGER IF EXISTS trg_tenant_invites_updated_at ON public.tenant_invites;
CREATE TRIGGER trg_tenant_invites_updated_at
    BEFORE UPDATE ON public.tenant_invites
    FOR EACH ROW EXECUTE FUNCTION public.invite_handle_updated_at();

-- 2. TABELA: tenant_invite_events (Contagem de aberturas e compartilhamentos, sem IP bruto)
CREATE TABLE IF NOT EXISTS public.tenant_invite_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN ('invite_open', 'invite_share')),
    dedupe_key TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_invite_events_dedupe
    ON public.tenant_invite_events (tenant_id, event_type, dedupe_key)
    WHERE dedupe_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tenant_invite_events_lookup
    ON public.tenant_invite_events (tenant_id, event_type, created_at DESC);

-- 3. ROW LEVEL SECURITY (RLS) E ISOLAMENTO MULTI-TENANT ESTRITO
ALTER TABLE public.tenant_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_invite_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
       AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
       AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role')
       AND to_regprocedure('private.is_super_admin()') IS NOT NULL
       AND to_regprocedure('auth.uid()') IS NOT NULL THEN
        REVOKE ALL ON public.tenant_invites, public.tenant_invite_events FROM public, anon, authenticated;
        GRANT SELECT ON public.tenant_invites, public.tenant_invite_events TO authenticated;
        GRANT ALL ON public.tenant_invites, public.tenant_invite_events TO service_role;

        DROP POLICY IF EXISTS tenant_invites_read ON public.tenant_invites;
        CREATE POLICY tenant_invites_read ON public.tenant_invites
            FOR SELECT TO authenticated
            USING (EXISTS (
                SELECT 1 FROM public.tenants t
                WHERE t.id = tenant_id AND (t.owner_id = (SELECT auth.uid()) OR (SELECT private.is_super_admin()))
            ));

        DROP POLICY IF EXISTS tenant_invite_events_read ON public.tenant_invite_events;
        CREATE POLICY tenant_invite_events_read ON public.tenant_invite_events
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
                    'club_prizes',
                    'tenant_invites',
                    'tenant_invite_events'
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
