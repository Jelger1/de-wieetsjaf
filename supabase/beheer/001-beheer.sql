-- =====================================================================================================
-- Beheer van de website Dé Wieëtsjaf (/beheer/): wie mag inloggen, en de inhoud die het team zelf
-- aanpast (eerst de agenda).
--
-- Alleen toevoegingen: raakt de nieuwsbrief-tabellen niet. Mag opnieuw gedraaid worden.
-- Plaatsen: node scripts/beheer/installeer.mjs  (of plakken in Supabase → SQL Editor → Run)
--
-- De database beslist wie wat mag (Row Level Security), niet de beheerpagina:
--   iedereen (publishable key) : alleen lezen wat op de site staat (site_items met op_site = true)
--   beheerders                 : alle inhoud lezen, toevoegen, wijzigen en verwijderen; het team en het logboek zien
--   eigenaren                  : daarnaast mensen uitnodigen en toegang intrekken (via de functie 'beheer')
-- =====================================================================================================

-- 1. Wie mag beheren ----------------------------------------------------------------------------------
create table if not exists public.beheerders (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  email            text not null,
  naam             text not null default '' check (length(naam) <= 80),
  rol              text not null default 'redacteur' check (rol in ('eigenaar', 'redacteur')),
  onboarding_klaar boolean not null default false,
  toegevoegd_op    timestamptz not null default now(),
  toegevoegd_door  uuid references auth.users (id) on delete set null,
  laatst_gezien    timestamptz
);
alter table public.beheerders enable row level security;

create or replace function public.is_beheerder() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.beheerders b where b.user_id = (select auth.uid()));
$$;

create or replace function public.is_eigenaar() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.beheerders b where b.user_id = (select auth.uid()) and b.rol = 'eigenaar');
$$;

-- Naam van wie nu ingelogd is (voor 'gewijzigd door' en het logboek)
create or replace function public.beheer_naam() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select coalesce(nullif(b.naam, ''), b.email) from public.beheerders b where b.user_id = (select auth.uid())),
    'systeem');
$$;

drop policy if exists "beheerders: team zien" on public.beheerders;
create policy "beheerders: team zien" on public.beheerders
  for select to authenticated using ((select public.is_beheerder()));
drop policy if exists "beheerders: eigen gegevens bijwerken" on public.beheerders;
create policy "beheerders: eigen gegevens bijwerken" on public.beheerders
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.beheerders from anon, authenticated;
grant select on public.beheerders to authenticated;
-- Zelf alleen je naam, de rondleiding en 'laatst gezien' bijwerken. Rol en toegang: alleen via de functie 'beheer'.
grant update (naam, onboarding_klaar, laatst_gezien) on public.beheerders to authenticated;

-- 2. Inhoud: één rij per item (agenda-evenement; later ook andere soorten) -----------------------------
-- 'data' heeft dezelfde vorm als een evenement in data/agenda.json en is openbaar zodra op_site = true.
-- Alles wat alleen voor het team is, staat in aparte kolommen (notitie, bijgewerkt_door, bijgewerkt_naam) die
-- bezoekers niet kunnen opvragen (kolomrechten hieronder).
create table if not exists public.site_items (
  soort            text not null check (soort in ('agenda')),
  id               text not null check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) between 3 and 80),
  data             jsonb not null check (
                     jsonb_typeof(data) = 'object'
                     and length(coalesce(data ->> 'titel', '')) between 1 and 120
                     and pg_column_size(data) < 60000),
  op_site          boolean not null default true,
  aangemaakt_op    timestamptz not null default now(),
  bijgewerkt_op    timestamptz not null default now(),
  bijgewerkt_door  uuid references auth.users (id) on delete set null,
  bijgewerkt_naam  text,
  notitie          text check (length(notitie) <= 1000),
  primary key (soort, id)
);
alter table public.site_items add column if not exists notitie text check (length(notitie) <= 1000);
alter table public.site_items enable row level security;

drop policy if exists "site_items: openbaar wat op de site staat" on public.site_items;
create policy "site_items: openbaar wat op de site staat" on public.site_items
  for select to anon, authenticated using (op_site);
drop policy if exists "site_items: beheerders zien alles" on public.site_items;
create policy "site_items: beheerders zien alles" on public.site_items
  for select to authenticated using ((select public.is_beheerder()));
drop policy if exists "site_items: beheerders voegen toe" on public.site_items;
create policy "site_items: beheerders voegen toe" on public.site_items
  for insert to authenticated with check ((select public.is_beheerder()));
drop policy if exists "site_items: beheerders wijzigen" on public.site_items;
create policy "site_items: beheerders wijzigen" on public.site_items
  for update to authenticated using ((select public.is_beheerder())) with check ((select public.is_beheerder()));
drop policy if exists "site_items: beheerders verwijderen" on public.site_items;
create policy "site_items: beheerders verwijderen" on public.site_items
  for delete to authenticated using ((select public.is_beheerder()));

revoke all on public.site_items from anon, authenticated;
-- Bezoekers (publishable key): alleen de openbare kolommen. Notities en namen van het team niet.
grant select (soort, id, data, op_site, bijgewerkt_op) on public.site_items to anon;
grant select, insert, update, delete on public.site_items to authenticated;

-- Stempel: wie, wanneer. clock_timestamp() zodat elke opslag een eigen tijd heeft (die gebruikt het beheer
-- om te voorkomen dat twee mensen elkaars wijziging overschrijven).
create or replace function public.site_items_stempel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.bijgewerkt_op := clock_timestamp();
  new.bijgewerkt_door := (select auth.uid());
  new.bijgewerkt_naam := public.beheer_naam();
  if tg_op = 'UPDATE' then
    new.soort := old.soort;
    new.id := old.id;
    new.aangemaakt_op := old.aangemaakt_op;
  else
    new.aangemaakt_op := clock_timestamp();
  end if;
  return new;
end $$;
drop trigger if exists site_items_stempel on public.site_items;
create trigger site_items_stempel before insert or update on public.site_items
  for each row execute function public.site_items_stempel();

-- 3. Logboek: elke toevoeging, wijziging en verwijdering, met de oude en de nieuwe versie --------------
create table if not exists public.site_log (
  id       bigint generated always as identity primary key,
  op       timestamptz not null default now(),
  soort    text not null,
  item_id  text not null,
  actie    text not null check (actie in ('toegevoegd', 'gewijzigd', 'verwijderd')),
  door     uuid,
  naam     text,
  oud      jsonb,
  nieuw    jsonb
);
create index if not exists site_log_op on public.site_log (op desc);
alter table public.site_log enable row level security;
drop policy if exists "site_log: beheerders lezen" on public.site_log;
create policy "site_log: beheerders lezen" on public.site_log
  for select to authenticated using ((select public.is_beheerder()));
revoke all on public.site_log from anon, authenticated;
grant select on public.site_log to authenticated;

create or replace function public.site_items_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.site_log (soort, item_id, actie, door, naam, oud, nieuw)
  values (
    coalesce(new.soort, old.soort), coalesce(new.id, old.id),
    case tg_op when 'INSERT' then 'toegevoegd' when 'UPDATE' then 'gewijzigd' else 'verwijderd' end,
    (select auth.uid()), public.beheer_naam(),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end $$;
drop trigger if exists site_items_log on public.site_items;
create trigger site_items_log after insert or update or delete on public.site_items
  for each row execute function public.site_items_log();

-- 4. Alleen voor de functie 'beheer' (geheime sleutel): mails tellen en publicaties bijhouden ---------
create table if not exists public.beheer_mails (
  id     bigint generated always as identity primary key,
  op     timestamptz not null default now(),
  email  text not null,
  soort  text not null
);
create index if not exists beheer_mails_email_op on public.beheer_mails (email, op desc);
alter table public.beheer_mails enable row level security;
revoke all on public.beheer_mails from anon, authenticated;

create table if not exists public.site_publicaties (
  id         bigint generated always as identity primary key,
  op         timestamptz not null default now(),
  door       uuid,
  via        text,
  resultaat  text
);
alter table public.site_publicaties enable row level security;
revoke all on public.site_publicaties from anon, authenticated;

-- 5. Foto's die het team uploadt (openbaar leesbaar; de site kopieert ze bij het bouwen naar de eigen server) --
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-beelden', 'site-beelden', true, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "site-beelden: beheerders lezen" on storage.objects;
create policy "site-beelden: beheerders lezen" on storage.objects
  for select to authenticated using (bucket_id = 'site-beelden' and (select public.is_beheerder()));
drop policy if exists "site-beelden: beheerders uploaden" on storage.objects;
create policy "site-beelden: beheerders uploaden" on storage.objects
  for insert to authenticated with check (bucket_id = 'site-beelden' and (select public.is_beheerder()));
drop policy if exists "site-beelden: beheerders vervangen" on storage.objects;
create policy "site-beelden: beheerders vervangen" on storage.objects
  for update to authenticated using (bucket_id = 'site-beelden' and (select public.is_beheerder()));
drop policy if exists "site-beelden: beheerders verwijderen" on storage.objects;
create policy "site-beelden: beheerders verwijderen" on storage.objects
  for delete to authenticated using (bucket_id = 'site-beelden' and (select public.is_beheerder()));

-- Controle
select 'beheerders' as tabel, count(*) from public.beheerders
union all select 'site_items', count(*) from public.site_items
union all select 'site_log', count(*) from public.site_log;
