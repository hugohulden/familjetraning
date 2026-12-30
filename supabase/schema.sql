-- Familjeflödet. Klistra in hela filen i Supabase → SQL Editor → New query → Run.
-- Filen kan köras flera gånger. Delas av alla fyra apparna i familjen.

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (length(code) >= 10),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null check (length(name) between 1 and 30),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  -- Visas under namnet i profilen, t.ex. "Tränar mot Göteborgsvarvet".
  goal text check (length(goal) <= 80),
  -- Tidigare inloggningar (gamla telefoner). Deras bilder får personen fortfarande radera.
  former uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create unique index if not exists members_name on public.members (family_id, lower(name));

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references public.members (user_id) on update cascade on delete cascade,
  kind text not null check (kind in ('lop', 'springga', 'styrka', 'sim', 'fast', 'annat')),
  title text not null check (length(title) between 1 and 80),
  stats jsonb not null default '{}'::jsonb,
  text text not null default '' check (length(text) <= 500),
  photos text[] not null default '{}' check (cardinality(photos) <= 6),
  created_at timestamptz not null default now(),
  notified boolean not null default false
);
create index if not exists posts_feed on public.posts (family_id, created_at desc);

create table if not exists public.reactions (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.members (user_id) on update cascade on delete cascade,
  emoji text not null check (emoji in ('eld', 'hjarta', 'tumme', 'applad')),
  created_at timestamptz not null default now(),
  notified boolean not null default false,
  primary key (post_id, user_id, emoji)
);

create table if not exists public.push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.members (user_id) on update cascade on delete cascade,
  subscription jsonb not null,
  endpoint text generated always as (subscription ->> 'endpoint') stored unique
);

-- ---------------------------------------------------------------- Hjälpfunktioner

create or replace function public.my_family() returns uuid
language sql stable security definer set search_path = '' as $$
  select family_id from public.members where user_id = auth.uid()
$$;

create or replace function public.post_family(p uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select family_id from public.posts where id = p
$$;

-- Gå med i familjen. Finns namnet redan svarar den 'taken'. Med take_over = true flyttas
-- personens gamla inlägg till den här telefonen (ny telefon eller ominstallerad app).
create or replace function public.join_family(family_code text, member_name text, member_color text, take_over boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  fam uuid;
  old uuid;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select id into fam from public.families where code = upper(trim(family_code));
  if fam is null then
    perform pg_sleep(1); -- gör det långsamt att gissa koder
    return jsonb_build_object('status', 'wrong_code');
  end if;
  select user_id into old from public.members where family_id = fam and lower(name) = lower(trim(member_name)) and user_id <> uid;
  if old is not null then
    if not take_over then return jsonb_build_object('status', 'taken'); end if;
    delete from public.members where user_id = uid;
    delete from public.push_subs where user_id = old;
    update public.members set user_id = uid, color = member_color, former = former || old where user_id = old;
  else
    insert into public.members (user_id, family_id, name, color) values (uid, fam, trim(member_name), member_color)
    on conflict (user_id) do update set family_id = excluded.family_id, name = excluded.name, color = excluded.color;
  end if;
  return jsonb_build_object('status', 'ok', 'family_id', fam, 'user_id', uid);
end $$;

revoke all on function public.join_family(text, text, text, boolean) from public, anon;
grant execute on function public.join_family(text, text, text, boolean) to authenticated;
revoke all on function public.my_family() from public, anon;
grant execute on function public.my_family() to authenticated;
revoke all on function public.post_family(uuid) from public, anon;
grant execute on function public.post_family(uuid) to authenticated;

-- ---------------------------------------------------------------- Behörigheter (RLS)

alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.posts enable row level security;
alter table public.reactions enable row level security;
alter table public.push_subs enable row level security;

-- Bara det som behövs. "notified" sätts av edge-funktionen och familjekoden kan ingen läsa via appen.
revoke all on public.families, public.members, public.posts, public.reactions, public.push_subs from anon, authenticated;
grant select on public.members, public.posts, public.reactions, public.push_subs to authenticated;
grant update (name, color, goal) on public.members to authenticated;
grant insert (id, family_id, user_id, kind, title, stats, text, photos, created_at) on public.posts to authenticated;
grant update (title, stats, text, photos) on public.posts to authenticated;
grant delete on public.posts to authenticated;
grant insert (post_id, user_id, emoji) on public.reactions to authenticated;
grant delete on public.reactions to authenticated;
grant insert (user_id, subscription) on public.push_subs to authenticated;
grant delete on public.push_subs to authenticated;
grant all on public.families, public.members, public.posts, public.reactions, public.push_subs to service_role;

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (family_id = public.my_family());
drop policy if exists members_update on public.members;
create policy members_update on public.members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists posts_read on public.posts;
create policy posts_read on public.posts for select to authenticated using (family_id = public.my_family());
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated with check (user_id = auth.uid() and family_id = public.my_family());
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated using (user_id = auth.uid());

drop policy if exists reactions_read on public.reactions;
create policy reactions_read on public.reactions for select to authenticated using (public.post_family(post_id) = public.my_family());
drop policy if exists reactions_insert on public.reactions;
create policy reactions_insert on public.reactions for insert to authenticated with check (user_id = auth.uid() and public.post_family(post_id) = public.my_family());
drop policy if exists reactions_delete on public.reactions;
create policy reactions_delete on public.reactions for delete to authenticated using (user_id = auth.uid());

drop policy if exists push_read on public.push_subs;
create policy push_read on public.push_subs for select to authenticated using (user_id = auth.uid());
drop policy if exists push_insert on public.push_subs;
create policy push_insert on public.push_subs for insert to authenticated with check (user_id = auth.uid());
drop policy if exists push_delete on public.push_subs;
create policy push_delete on public.push_subs for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------- Gemensamma tider
-- Små värden som pappas och mammas appar delar: tider för veckans gemensamma pass, vem som
-- har vilken app och mammas simfredagar. Den här delen kan köras för sig.

create table if not exists public.shared (
  family_id uuid not null references public.families (id) on delete cascade,
  key text not null check (key ~ '^(tid:[0-9]{1,4}:(lop|styrka-a|styrka-b|sim)|roll:(pappa|mamma)|simstart)$'),
  value text not null check (length(value) between 1 and 40),
  set_by uuid references public.members (user_id) on update cascade on delete set null,
  primary key (family_id, key)
);
-- Så att måndagens påminnelse bara skickas en gång per vecka. Appen kommer inte åt den.
create table if not exists public.reminders (
  family_id uuid not null references public.families (id) on delete cascade,
  day date not null,
  primary key (family_id, day)
);
alter table public.shared enable row level security;
alter table public.reminders enable row level security;
revoke all on public.shared, public.reminders from anon, authenticated;
grant select, insert, update on public.shared to authenticated;
grant all on public.shared, public.reminders to service_role;

drop policy if exists shared_read on public.shared;
create policy shared_read on public.shared for select to authenticated using (family_id = public.my_family());
drop policy if exists shared_insert on public.shared;
create policy shared_insert on public.shared for insert to authenticated with check (family_id = public.my_family() and set_by = auth.uid());
drop policy if exists shared_update on public.shared;
create policy shared_update on public.shared for update to authenticated using (family_id = public.my_family()) with check (family_id = public.my_family() and set_by = auth.uid());

-- ---------------------------------------------------------------- Bilder (privat bucket)
-- Sökväg: <family_id>/<user_id>/<fil>.jpg

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('familjebilder', 'familjebilder', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists familjebilder_read on storage.objects;
create policy familjebilder_read on storage.objects for select to authenticated
  using (bucket_id = 'familjebilder' and (storage.foldername(name))[1] = public.my_family()::text);
drop policy if exists familjebilder_insert on storage.objects;
create policy familjebilder_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'familjebilder' and (storage.foldername(name))[1] = public.my_family()::text and (storage.foldername(name))[2] = auth.uid()::text);
-- Egna bilder, även från en gammal telefon.
drop policy if exists familjebilder_delete on storage.objects;
create policy familjebilder_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'familjebilder' and (storage.foldername(name))[1] = public.my_family()::text
    and exists (select 1 from public.members m where m.user_id = auth.uid() and (storage.foldername(storage.objects.name))[2] = any (m.former::text[] || m.user_id::text))
  );

-- ---------------------------------------------------------------- Familjen
-- Skapar familjen med en slumpad kod första gången. Koden visas som resultat när du kör filen.
insert into public.families (code)
select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
where not exists (select 1 from public.families);

select code as familjekod from public.families;
