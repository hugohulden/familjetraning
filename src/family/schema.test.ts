/** Kör supabase/schema.sql mot en riktig Postgres (PGlite) och provar att RLS håller. */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const U = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;
let pg: PGlite;
let code = '';
let fam = '';

/** Kör som inloggad användare, precis som Supabase gör. */
async function as<T = Record<string, unknown>>(user: number, sql: string): Promise<T[]> {
  await pg.exec(`set role authenticated; set test.uid = '${U(user)}';`);
  try {
    return (await pg.query<T>(sql)).rows;
  } finally {
    await pg.exec('reset role');
  }
}
const join = async (user: number, name: string, c = code, over = false) => (await as<{ r: { status: string } }>(user, `select join_family('${c}', '${name}', '#1F4E8C', ${over}) r`))[0].r.status;

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema storage;
    grant usage on schema auth, storage, public to authenticated, anon;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant all on storage.objects to authenticated;
    create function storage.foldername(n text) returns text[] language sql as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
    insert into auth.users select ('00000000-0000-0000-0000-00000000000' || g)::uuid from generate_series(1, 5) g;
  `);
  const sql = readFileSync('supabase/schema.sql', 'utf8');
  await pg.exec(sql);
  await pg.exec(sql); // ska gå att köra om
  const f = (await pg.query<{ id: string; code: string }>('select id, code from families')).rows;
  expect(f).toHaveLength(1);
  code = f[0].code;
  fam = f[0].id;
  await pg.exec(`insert into families (code) values ('ANNANFAMILJ1')`);
  expect(await join(1, 'Pappa')).toBe('ok');
  expect(await join(2, 'Mamma', code.toLowerCase())).toBe('ok');
  expect(await join(3, 'Främling', 'ANNANFAMILJ1')).toBe('ok');
  await as(1, `insert into posts (family_id, user_id, kind, title, photos) values ('${fam}', '${U(1)}', 'styrka', 'Styrka A', '{${fam}/${U(1)}/a.jpg}')`);
}, 60_000);

describe('supabase/schema.sql', () => {
  it('fel kod och upptaget namn stoppas', async () => {
    expect(await join(4, 'X', 'FELKODFELKOD')).toBe('wrong_code');
    expect(await join(4, 'pappa')).toBe('taken');
  });
  it('bara familjen ser inlägg och medlemmar', async () => {
    expect(await as(2, 'select * from posts')).toHaveLength(1);
    expect(await as(2, 'select * from members')).toHaveLength(2);
    expect(await as(3, 'select * from posts')).toHaveLength(0);
    expect(await as(3, 'select * from members')).toHaveLength(1);
    expect(await as(5, 'select * from posts')).toHaveLength(0);
  });
  it('familjekoden kan inte läsas och man kan inte byta familj eller skriva åt andra', async () => {
    await expect(as(1, 'select * from families')).rejects.toThrow(/permission denied/);
    await expect(as(3, `update members set family_id = '${fam}'`)).rejects.toThrow(/permission denied/);
    await expect(as(3, `insert into members (user_id, family_id, name, color) values ('${U(3)}', '${fam}', 'X', '#000000')`)).rejects.toThrow(/permission denied/);
    await expect(as(3, `insert into posts (family_id, user_id, kind, title) values ('${fam}', '${U(3)}', 'lop', 'X')`)).rejects.toThrow(/row-level security/);
    await expect(as(2, `insert into posts (family_id, user_id, kind, title) values ('${fam}', '${U(1)}', 'lop', 'X')`)).rejects.toThrow(/row-level security/);
  });
  it('bara egna inlägg kan ändras och raderas', async () => {
    await as(2, `delete from posts`);
    await as(2, `update posts set title = 'Hackad'`);
    expect(await as<{ title: string }>(1, 'select title from posts')).toEqual([{ title: 'Styrka A' }]);
  });
  it('reaktioner: familjen får, främlingar inte', async () => {
    const id = (await as<{ id: string }>(1, 'select id from posts'))[0].id;
    await as(2, `insert into reactions (post_id, user_id, emoji) values ('${id}', '${U(2)}', 'eld')`);
    await expect(as(3, `insert into reactions (post_id, user_id, emoji) values ('${id}', '${U(3)}', 'eld')`)).rejects.toThrow(/row-level security/);
    expect(await as(1, 'select * from reactions')).toHaveLength(1);
    expect(await as(3, 'select * from reactions')).toHaveLength(0);
  });
  it('bilder: egen mapp i egen familj', async () => {
    await as(1, `insert into storage.objects values ('familjebilder', '${fam}/${U(1)}/a.jpg')`);
    await expect(as(2, `insert into storage.objects values ('familjebilder', '${fam}/${U(1)}/b.jpg')`)).rejects.toThrow(/row-level security/);
    await expect(as(3, `insert into storage.objects values ('familjebilder', '${fam}/${U(3)}/b.jpg')`)).rejects.toThrow(/row-level security/);
    expect(await as(2, 'select * from storage.objects')).toHaveLength(1);
    expect(await as(3, 'select * from storage.objects')).toHaveLength(0);
    await as(2, 'delete from storage.objects');
    // Att lista någon annans bild i ett eget inlägg ger ingen rätt att radera den.
    await as(2, `insert into posts (family_id, user_id, kind, title, photos) values ('${fam}', '${U(2)}', 'fast', 'Yoga', '{${fam}/${U(1)}/a.jpg}')`);
    await as(2, 'delete from storage.objects');
    await as(2, `delete from posts where title = 'Yoga'`);
    expect(await as(1, 'select * from storage.objects')).toHaveLength(1);
  });
  it('notisprenumerationer är privata', async () => {
    await as(1, `insert into push_subs (user_id, subscription) values ('${U(1)}', '{"endpoint":"https://web.push.apple.com/1"}')`);
    expect(await as(2, 'select * from push_subs')).toHaveLength(0);
  });
  it('ny telefon tar med sig inlägg och får radera gamla bilder', async () => {
    expect(await join(4, 'Pappa', code, true)).toBe('ok');
    expect(await as<{ user_id: string }>(4, 'select user_id from posts')).toEqual([{ user_id: U(4) }]);
    expect(await as(1, 'select * from posts')).toHaveLength(0);
    expect(await as(2, 'select * from members')).toHaveLength(2);
    await as(4, 'delete from storage.objects');
    expect((await pg.query('select * from storage.objects')).rows).toHaveLength(0);
  });
});

describe('gemensamma tider', () => {
  const put = (u: number, f: string, k: string, v: string) => as(u, `insert into shared (family_id, key, value, set_by) values ('${f}', '${k}', '${v}', '${U(u)}') on conflict (family_id, key) do update set family_id = excluded.family_id, key = excluded.key, value = excluded.value, set_by = excluded.set_by`);
  it('båda kan välja och ändra, främlingar ser och når inget', async () => {
    await pg.exec(readFileSync('supabase/tider.sql', 'utf8'));
    await put(4, fam, 'tid:1:styrka-a', '17:30');
    await put(2, fam, 'tid:1:styrka-a', '18:00');
    expect(await as(4, 'select key, value from shared')).toEqual([{ key: 'tid:1:styrka-a', value: '18:00' }]);
    expect(await as(3, 'select * from shared')).toHaveLength(0);
    await expect(put(3, fam, 'tid:1:sim', '14:00')).rejects.toThrow(/row-level security/);
    await expect(put(2, fam, 'hej', 'x')).rejects.toThrow(/check constraint/);
    await expect(as(2, 'select * from reminders')).rejects.toThrow(/permission denied/);
  });
});
