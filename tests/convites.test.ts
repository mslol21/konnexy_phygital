import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import {
  INVITE_THEMES,
  INVITE_THEME_LIST,
  sanitizeSenderParam
} from '@/lib/convites/themes';
import { saveInviteSchema } from '@/lib/schemas/convites';

const db = new PGlite();
const admin = 'c0000000-0000-4000-8000-000000000001';
const owner = 'c0000000-0000-4000-8000-000000000002';
const stranger = 'c0000000-0000-4000-8000-000000000003';
let tenantId: string;

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create schema storage;
    create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated, service_role;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  `);

  for (const file of readdirSync('supabase/migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    const sql = readFileSync(`supabase/migrations/${file}`, 'utf8').replace(
      /CREATE EXTENSION IF NOT EXISTS "pgcrypto";/i,
      ''
    );
    await db.exec(sql);
  }

  for (const id of [admin, owner, stranger]) {
    await db.query('insert into auth.users(id, email) values($1, $2)', [
      id,
      `${id}@example.test`
    ]);
  }
  await db.query("update public.profiles set role = 'super_admin' where id = $1", [admin]);

  const res = await db.query<{ id: string }>(
    'select public.save_managed_tenant($1, null, $2::jsonb, null) as id',
    [
      admin,
      JSON.stringify({
        slug: 'loja-convite',
        name: 'Loja Convite Teste',
        nicho: 'Moda',
        primary_color: '#F59E0B',
        plan_tier: 'starter',
        mrr_cents: 0,
        owner_id: owner,
        owner_email: `${owner}@example.test`
      })
    ]
  );
  tenantId = res.rows[0]!.id;
}, 60000);

afterAll(async () => db.close());

describe('Convites Konnexy — Themes, Sanitization & Database Isolation', () => {
  it('provides 4 distinct themes with no prices or internal platform terms', () => {
    expect(INVITE_THEME_LIST.length).toBe(4);
    for (const t of INVITE_THEME_LIST) {
      const combined = [
        t.label,
        t.defaultTitle,
        t.defaultMessage,
        t.buildTouch2Speech('Loja Exemplo', 'Maria'),
        t.buildTouch3Speech('Loja Exemplo', t.defaultTitle, t.defaultMessage, 'Sábado')
      ].join(' ');
      expect(combined).not.toMatch(/R\$|\bkonnexy\b|\bsupabase\b|\bneon\b/i);
    }
    expect(Object.keys(INVITE_THEMES)).toEqual([
      'inauguracao',
      'aniversario',
      'natal',
      'clube'
    ]);
  });

  it('sanitizes ?de= sender parameter safely', () => {
    expect(sanitizeSenderParam('  Maria   Clara  ')).toBe('Maria Clara');
    expect(sanitizeSenderParam('<script>alert(1)</script>João')).toBe('scriptalert(1)/scriptJoão');
    expect(sanitizeSenderParam('https://evil.com Ana')).toBe('Ana');
    expect(sanitizeSenderParam('A')).toBeNull();
  });

  it('validates saveInviteSchema and rejects invalid photo URLs', () => {
    expect(
      saveInviteSchema.safeParse({
        theme: 'natal',
        sender_name: 'Loja Teste',
        title: 'Feliz Natal!',
        message: 'Venha celebrar conosco nesta semana especial.',
        event_date: '24/12',
        photo_url: 'javascript:alert(1)',
        is_published: true
      }).success
    ).toBe(false);

    expect(
      saveInviteSchema.safeParse({
        theme: 'clube',
        sender_name: 'Loja Teste',
        title: 'Convite do Clube',
        message: 'Participe do nosso clube de fidelidade na loja.',
        event_date: null,
        photo_url: '/api/tenant-assets/00000000-0000-4000-8000-000000000001',
        is_published: true
      }).success
    ).toBe(true);
  });

  it('preserves invite data on module toggle, deduplicates opens, and enforces RLS on all 14 tables', async () => {
    const posture = await db.query<{ table_name: string; audit_status: string }>(
      'select table_name, audit_status from public.verify_rls_security_posture()'
    );
    expect(posture.rows.length).toBe(14);
    for (const row of posture.rows) {
      expect(row.audit_status).toBe('PASS (BLINDADO)');
    }

    // Liga módulo e salva conteúdo
    await db.query(
      `insert into public.tenant_invites(tenant_id, module_enabled, is_published, theme, sender_name, title, message, event_date)
       values($1, true, true, 'aniversario', 'Loja Convite', 'Aniversário Especial', 'Venha comemorar com a gente!', '15/01')`,
      [tenantId]
    );

    // Desliga módulo sem apagar dados, depois religa
    await db.query('update public.tenant_invites set module_enabled = false where tenant_id = $1', [
      tenantId
    ]);
    await db.query('update public.tenant_invites set module_enabled = true where tenant_id = $1', [
      tenantId
    ]);

    const restored = await db.query<{ theme: string; title: string; is_published: boolean }>(
      'select theme, title, is_published from public.tenant_invites where tenant_id = $1',
      [tenantId]
    );
    expect(restored.rows[0]).toEqual({
      theme: 'aniversario',
      title: 'Aniversário Especial',
      is_published: true
    });

    // Deduplicação de abertura (recarregar com mesma dedupe_key não infla)
    await db.query(
      `insert into public.tenant_invite_events(tenant_id, event_type, dedupe_key)
       values($1, 'invite_open', 'hash-open-1')
       on conflict(tenant_id, event_type, dedupe_key) where dedupe_key is not null do nothing`,
      [tenantId]
    );
    await db.query(
      `insert into public.tenant_invite_events(tenant_id, event_type, dedupe_key)
       values($1, 'invite_open', 'hash-open-1')
       on conflict(tenant_id, event_type, dedupe_key) where dedupe_key is not null do nothing`,
      [tenantId]
    );
    const counts = await db.query<{ count: number }>(
      "select count(*)::integer as count from public.tenant_invite_events where tenant_id = $1 and event_type = 'invite_open'",
      [tenantId]
    );
    expect(counts.rows[0]!.count).toBe(1);

    // Isolamento RLS: anon bloqueado e stranger não enxerga convite nem eventos
    await expect(
      db.transaction(async (tx) => {
        await tx.exec('set local role anon');
        await tx.query('select * from public.tenant_invites');
      })
    ).rejects.toMatchObject({ code: '42501' });

    await db.transaction(async (tx) => {
      await tx.exec('set local role authenticated');
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [stranger]);
      expect((await tx.query('select tenant_id from public.tenant_invites')).rows).toEqual([]);
      expect((await tx.query('select id from public.tenant_invite_events')).rows).toEqual([]);
    });
  });
});
