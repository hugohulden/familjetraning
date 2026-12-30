-- Gemensamma tider för pappa och mamma. Samma del finns i schema.sql.
-- Klistra in i Supabase → SQL Editor → New query → Run. Kan köras flera gånger.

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

-- Så att appen ser tabellerna direkt.
notify pgrst, 'reload schema';
