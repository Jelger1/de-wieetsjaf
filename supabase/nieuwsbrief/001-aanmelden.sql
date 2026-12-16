-- Aanmelden voor de nieuwsbrief via de website, met dubbele bevestiging (double opt-in).
-- Alleen toevoegingen: de bestaande tabel nieuwsbrief_contacten (map nieuwsbrief/, sql/001) blijft zoals hij is.
-- Aangeroepen door de functie supabase/functions/nieuwsbrief-aanmelden (met de geheime sleutel). Mag je opnieuw draaien.
--
-- nieuwsbrief_aanmeldingen: één rij per aanvraag via de site.
--   - Onbevestigd ('wacht'): verdwijnt 30 dagen nadat de link is verlopen (zie de privacyverklaring).
--   - Bevestigd: blijft staan als bewijs van toestemming (e-mailadres en tijdstippen; geen IP-adres).
--   - De code uit de link staat er alleen als hash in.

create table if not exists public.nieuwsbrief_aanmeldingen (
  id             bigint generated always as identity primary key,
  email          text not null check (email = lower(email) and position('@' in email) > 1),
  voornaam       text,
  code_hash      text not null unique,
  status         text not null default 'wacht' check (status in ('wacht', 'bevestigd', 'mislukt')),
  aangevraagd_op timestamptz not null default now(),
  verloopt_op    timestamptz not null,
  bevestigd_op   timestamptz,
  contact_id     uuid references public.nieuwsbrief_contacten(id) on delete set null
);
comment on table public.nieuwsbrief_aanmeldingen is 'Aanmeldingen voor de nieuwsbrief via de website (double opt-in). Pas na bevestiging komt iemand in nieuwsbrief_contacten.';
create index if not exists nieuwsbrief_aanmeldingen_email on public.nieuwsbrief_aanmeldingen (email, aangevraagd_op);
create index if not exists nieuwsbrief_aanmeldingen_tijd on public.nieuwsbrief_aanmeldingen (aangevraagd_op);

alter table public.nieuwsbrief_aanmeldingen enable row level security;
revoke all on public.nieuwsbrief_aanmeldingen from anon, authenticated;
grant all on public.nieuwsbrief_aanmeldingen to service_role;

-- Stap 1: een aanmelding vastleggen. Uitslag:
--   'versturen' = stuur de bevestigingsmail;
--   'wacht'     = dit adres kreeg net (< 10 min) of vandaag al 3 keer een mail: niets versturen, de vorige link werkt nog;
--   'druk'      = sitebreed meer dan 60 mails in het afgelopen uur: niets versturen.
create or replace function public.nieuwsbrief_aanmelding_maken(p_email text, p_voornaam text, p_hash text, p_geldig_uren int default 72)
returns text language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(trim(p_email));
begin
  perform pg_advisory_xact_lock(hashtext('nieuwsbrief_aanmelden'));
  delete from public.nieuwsbrief_aanmeldingen
    where status in ('wacht', 'mislukt') and verloopt_op < now() - interval '30 days';
  if (select count(*) from public.nieuwsbrief_aanmeldingen
      where aangevraagd_op > now() - interval '1 hour' and status <> 'mislukt') >= 60 then
    return 'druk';
  end if;
  if exists (select 1 from public.nieuwsbrief_aanmeldingen
             where email = v_email and status <> 'mislukt' and aangevraagd_op > now() - interval '10 minutes')
     or (select count(*) from public.nieuwsbrief_aanmeldingen
         where email = v_email and status <> 'mislukt' and aangevraagd_op > now() - interval '1 day') >= 3 then
    return 'wacht';
  end if;
  insert into public.nieuwsbrief_aanmeldingen (email, voornaam, code_hash, verloopt_op)
    values (v_email, nullif(trim(p_voornaam), ''), p_hash, now() + make_interval(hours => p_geldig_uren));
  return 'versturen';
end $$;

-- Lukte het versturen van de mail niet, dan telt de aanmelding niet mee voor de remmen.
create or replace function public.nieuwsbrief_aanmelding_mislukt(p_hash text)
returns void language sql security definer set search_path = '' as $$
  update public.nieuwsbrief_aanmeldingen set status = 'mislukt' where code_hash = p_hash and status = 'wacht';
$$;

-- Stap 2: bevestigen via de link. Uitslag: 'aangemeld', 'al-aangemeld', 'verlopen' of 'onbekend'.
-- Nieuw adres: komt in nieuwsbrief_contacten met status 'actief' en bron 'website'.
-- Bestaand adres dat was afgemeld (of een bounce/spammelding had): weer 'actief', want de nieuwe bevestiging is
-- nieuwe toestemming. De oude toestemmingstekst blijft staan; de nieuwe komt erachter.
create or replace function public.nieuwsbrief_bevestigen(p_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  a public.nieuwsbrief_aanmeldingen%rowtype;
  c public.nieuwsbrief_contacten%rowtype;
  v_toestemming text;
begin
  select * into a from public.nieuwsbrief_aanmeldingen where code_hash = p_hash for update;
  if a.id is null then return 'onbekend'; end if;
  if a.status = 'bevestigd' then return 'al-aangemeld'; end if;
  if a.status <> 'wacht' or a.verloopt_op < now() then return 'verlopen'; end if;

  v_toestemming := 'Aangemeld via de website op ' || to_char(a.aangevraagd_op at time zone 'Europe/Amsterdam', 'DD-MM-YYYY HH24:MI')
    || ', bevestigd via de link in de mail op ' || to_char(now() at time zone 'Europe/Amsterdam', 'DD-MM-YYYY HH24:MI') || ' (double opt-in)';

  select * into c from public.nieuwsbrief_contacten where email = a.email for update;
  if c.id is null then
    insert into public.nieuwsbrief_contacten (email, voornaam, status, bron, toestemming, in_lijst_sinds)
      values (a.email, a.voornaam, 'actief', 'website', v_toestemming, (now() at time zone 'Europe/Amsterdam')::date)
      returning * into c;
  elsif c.status = 'actief' then
    update public.nieuwsbrief_contacten set voornaam = coalesce(voornaam, a.voornaam) where id = c.id;
  else
    update public.nieuwsbrief_contacten
      set status = 'actief', afgemeld_op = null, voornaam = coalesce(voornaam, a.voornaam),
          toestemming = toestemming || ' | ' || v_toestemming
      where id = c.id;
    insert into public.nieuwsbrief_gebeurtenissen (contact_id, soort, details)
      values (c.id, 'heraangemeld', 'website, bevestigd via de mail (was ' || c.status || ')');
  end if;

  update public.nieuwsbrief_aanmeldingen set status = 'bevestigd', bevestigd_op = now(), contact_id = c.id where id = a.id;
  return 'aangemeld';
end $$;

revoke execute on function public.nieuwsbrief_aanmelding_maken(text, text, text, int), public.nieuwsbrief_aanmelding_mislukt(text),
  public.nieuwsbrief_bevestigen(text) from public, anon, authenticated;
grant execute on function public.nieuwsbrief_aanmelding_maken(text, text, text, int), public.nieuwsbrief_aanmelding_mislukt(text),
  public.nieuwsbrief_bevestigen(text) to service_role;

notify pgrst, 'reload schema';
select 'nieuwsbrief_aanmeldingen' as tabel, count(*) from public.nieuwsbrief_aanmeldingen;
