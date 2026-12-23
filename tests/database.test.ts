import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';

// Runs the real migration in a real Postgres, with Supabase's auth schema and roles stubbed.
const db = new PGlite();
const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', R = '33333333-3333-4333-8333-333333333333';
const as = async (role: string, user: string | null, sql: string) => {
  await db.exec(`set role ${role}; select set_config('test.uid', '${user ?? ''}', false);`);
  try { return (await db.query(sql)).rows as any[]; } finally { await db.exec('reset role'); }
};

beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}');`);
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'));
});

it('lets people reach their own rows and nobody else\'s', async () => {
  await as('authenticated', A, `insert into vaults (user_id, wrapped_key, key_id) values ('${A}', 'w', 'k')`);
  await as('authenticated', A, `insert into records (user_id, id, blob) values ('${A}', '${R}', 'sealed')`);
  expect(await as('authenticated', A, 'select * from records')).toHaveLength(1);
  expect(await as('authenticated', B, 'select * from records')).toHaveLength(0);
  expect(await as('authenticated', B, 'select * from vaults')).toHaveLength(0);
  await expect(as('authenticated', B, `insert into records (user_id, id, blob) values ('${A}', gen_random_uuid(), 'x')`)).rejects.toThrow();
  expect(await as('authenticated', B, `update records set blob = 'x' where user_id = '${A}' returning id`)).toHaveLength(0);
  for (const t of ['records', 'vaults', 'reply_reports', 'companion_usage']) await expect(as('anon', null, `select * from ${t}`)).rejects.toThrow();
  await expect(as('anon', null, 'select reset_backup()')).rejects.toThrow();
});
it('stamps rising revisions and keeps deletions final', async () => {
  const rev = async () => Number((await as('authenticated', A, `select rev from records where id = '${R}'`))[0].rev);
  const first = await rev();
  await as('authenticated', A, `insert into records (user_id, id, blob, deleted) values ('${A}', '${R}', null, true) on conflict (user_id, id) do update set blob = excluded.blob, deleted = excluded.deleted`);
  expect(await rev()).toBeGreaterThan(first);
  await as('authenticated', A, `update records set blob = 'back', deleted = false where id = '${R}'`);
  expect((await as('authenticated', A, `select blob, deleted from records where id = '${R}'`))[0]).toEqual({ blob: null, deleted: true });
});
it('counts companion messages without letting people edit the count', async () => {
  const go = async () => (await as('authenticated', A, 'select count_companion_message(2) as ok'))[0].ok;
  expect([await go(), await go(), await go()]).toEqual([true, true, false]);
  await expect(as('authenticated', A, 'select * from companion_usage')).rejects.toThrow();
  await expect(as('authenticated', A, 'delete from companion_usage')).rejects.toThrow();
});
it('takes reports that nobody can read back', async () => {
  await as('authenticated', A, `insert into reply_reports (reply, reason) values ('bad reply', 'harmful')`);
  await expect(as('authenticated', A, 'select * from reply_reports')).rejects.toThrow();
});
it('erases only your own backup, and everything when the account goes', async () => {
  await as('authenticated', B, `insert into records (user_id, id, blob) values ('${B}', '${R}', 'b')`);
  await as('authenticated', A, 'select reset_backup()');
  expect(await as('authenticated', B, 'select * from records')).toHaveLength(1);
  await db.exec(`delete from auth.users where id = '${B}'`);
  expect((await db.query('select * from records')).rows).toHaveLength(0);
});
