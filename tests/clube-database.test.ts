import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const admin = 'b0000000-0000-4000-8000-000000000001';
const ownerA = 'b0000000-0000-4000-8000-000000000002';
const ownerB = 'b0000000-0000-4000-8000-000000000003';
let tenantA: string;
let tenantB: string;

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

  for (const id of [admin, ownerA, ownerB]) {
    await db.query(
      'insert into auth.users(id, email) values($1, $2)',
      [id, `${id}@example.test`]
    );
  }
  await db.query("update public.profiles set role = 'super_admin' where id = $1", [admin]);

  const resA = await db.query<{ id: string }>(
    'select public.save_managed_tenant($1, null, $2::jsonb, null) as id',
    [
      admin,
      JSON.stringify({
        slug: 'loja-a',
        name: 'Loja A Estética',
        nicho: 'Estética',
        primary_color: '#00C8FF',
        plan_tier: 'pro',
        mrr_cents: 2990,
        owner_id: ownerA,
        owner_email: `${ownerA}@example.test`
      })
    ]
  );
  tenantA = resA.rows[0]!.id;

  const resB = await db.query<{ id: string }>(
    'select public.save_managed_tenant($1, null, $2::jsonb, null) as id',
    [
      admin,
      JSON.stringify({
        slug: 'loja-b',
        name: 'Loja B Barbearia',
        nicho: 'Barbearia',
        primary_color: '#D97706',
        plan_tier: 'pro',
        mrr_cents: 2990,
        owner_id: ownerB,
        owner_email: `${ownerB}@example.test`
      })
    ]
  );
  tenantB = resB.rows[0]!.id;

  await db.query(
    'update public.club_settings set is_active = true, stamp_goal = 3 where tenant_id = $1',
    [tenantA]
  );
  await db.query(
    'update public.club_settings set is_active = true where tenant_id = $1',
    [tenantB]
  );
}, 60000);

afterAll(async () => db.close());

describe('Clube Konnexy — Database, RLS & Business Rules', () => {
  it('audits all 12 tables including club_* as PASS (BLINDADO) and seeds 5 default slots', async () => {
    const posture = await db.query<{ table_name: string; audit_status: string }>(
      'select table_name, audit_status from public.verify_rls_security_posture()'
    );
    expect(posture.rows.length).toBeGreaterThanOrEqual(12);
    for (const row of posture.rows) {
      expect(row.audit_status).toBe('PASS (BLINDADO)');
    }

    const slots = await db.query<{ count: number }>(
      'select count(*)::integer as count from public.club_wheel_slots where tenant_id = $1',
      [tenantA]
    );
    expect(slots.rows[0]!.count).toBe(5);
  });

  it('allows member lookup without granting stamps or spins when PIN has not been validated yet', async () => {
    const lookup = await db.query<{ res: any }>(
      "select public.club_lookup_or_register_member($1, 'Joao Consulta', '5511988880002') as res",
      [tenantB]
    );
    const r = lookup.rows[0]!.res;
    expect(r.stamped).toBe(false);
    expect(r.available_visit_id).toBeNull();
    expect(r.member.stamps).toBe(0);
    expect(r.member.total_visits).toBe(0);
  });

  it('enforces 12h anti-abuse stamp cooldown, single spin per visit, loyalty cycle completion and prize redemption', async () => {
    // 1. Primeiro check-in gera +1 carimbo e 1 visita com giro disponível
    const checkin1 = await db.query<{ res: any }>(
      "select public.club_checkin_member($1, 'Maria Silva', '5511999990001', 'nfc', 'KX-LOY001') as res",
      [tenantA]
    );
    const r1 = checkin1.rows[0]!.res;
    expect(r1.stamped).toBe(true);
    expect(r1.member.stamps).toBe(1);
    expect(r1.available_visit_id).toBeTruthy();

    // 2. Check-in imediato dentro de 12h NÃO soma novo carimbo nem cria nova visita
    const checkinCooldown = await db.query<{ res: any }>(
      "select public.club_checkin_member($1, 'Maria Silva', '5511999990001', 'nfc', 'KX-LOY002') as res",
      [tenantA]
    );
    const rCool = checkinCooldown.rows[0]!.res;
    expect(rCool.stamped).toBe(false);
    expect(rCool.cooldown_remaining_seconds).toBeGreaterThan(0);
    expect(rCool.member.stamps).toBe(1);

    // 3. Giro válido na roleta gera prêmio e consome a visita
    const slotRes = await db.query<{ id: string }>(
      "select id from public.club_wheel_slots where tenant_id = $1 and kind = 'discount_percent' limit 1",
      [tenantA]
    );
    const slotId = slotRes.rows[0]!.id;

    const spin1 = await db.query<{ res: any }>(
      "select public.club_spin_wheel($1, $2, $3, $4, 'KX-WHL001') as res",
      [tenantA, r1.member.id, r1.available_visit_id, slotId]
    );
    expect(spin1.rows[0]!.res.prize.code).toBe('KX-WHL001');
    expect(spin1.rows[0]!.res.prize.status).toBe('pending');

    // 4. Segundo giro na mesma visita deve falhar
    await expect(
      db.query(
        "select public.club_spin_wheel($1, $2, $3, $4, 'KX-WHL002') as res",
        [tenantA, r1.member.id, r1.available_visit_id, slotId]
      )
    ).rejects.toMatchObject({ code: '23514' });

    // 5. Avança 13 horas e completa os 3 carimbos da meta (stamp_goal = 3)
    await db.query(
      "update public.club_members set last_visit_at = now() - interval '13 hours' where id = $1",
      [r1.member.id]
    );
    const checkin2 = await db.query<{ res: any }>(
      "select public.club_checkin_member($1, 'Maria Silva', '5511999990001', 'qr', 'KX-LOY003') as res",
      [tenantA]
    );
    expect(checkin2.rows[0]!.res.member.stamps).toBe(2);

    await db.query(
      "update public.club_members set last_visit_at = now() - interval '13 hours' where id = $1",
      [r1.member.id]
    );
    const checkin3 = await db.query<{ res: any }>(
      "select public.club_checkin_member($1, 'Maria Silva', '5511999990001', 'nfc', 'KX-LOY004') as res",
      [tenantA]
    );
    const r3 = checkin3.rows[0]!.res;
    expect(r3.member.stamps).toBe(0); // Zerou o ciclo
    expect(r3.member.cycles_completed).toBe(1);
    expect(r3.member.total_visits).toBe(3);
    expect(r3.loyalty_prize_awarded.code).toBe('KX-LOY004');
    expect(r3.loyalty_prize_awarded.source).toBe('stamps');

    // 6. Baixa de prêmio pelo lojista
    const redeem = await db.query<{ res: any }>(
      "select public.club_redeem_prize($1, 'KX-WHL001', $2) as res",
      [tenantA, ownerA]
    );
    expect(redeem.rows[0]!.res.ok).toBe(true);
    expect(redeem.rows[0]!.res.prize.status).toBe('redeemed');

    // 7. Isolamento RLS: anon bloqueado e ownerB não vê membros nem prêmios de tenantA
    await expect(
      db.transaction(async (tx) => {
        await tx.exec('set local role anon');
        await tx.query('select * from public.club_members');
      })
    ).rejects.toMatchObject({ code: '42501' });

    await db.transaction(async (tx) => {
      await tx.exec('set local role authenticated');
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [ownerB]);
      const membersOfASeenByB = await tx.query(
        'select id from public.club_members where tenant_id = $1',
        [tenantA]
      );
      expect(membersOfASeenByB.rows).toEqual([]);
      const prizesOfASeenByB = await tx.query(
        'select id from public.club_prizes where tenant_id = $1',
        [tenantA]
      );
      expect(prizesOfASeenByB.rows).toEqual([]);
    });
  });
});
