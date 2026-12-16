-- Aanvraagformulier (De Kluis en groepen): rem voor de hele site, maximaal 30 aanvragen per uur.
-- Zonder persoonsgegevens: de tabel bewaart alleen tijdstippen, en nooit langer dan een uur.
-- Aangeroepen door de functie supabase/functions/aanvraag (met de geheime sleutel). Mag je opnieuw draaien.

create table if not exists public.aanvraag_teller (
  id   bigint generated always as identity primary key,
  tijd timestamptz not null default now()
);
alter table public.aanvraag_teller enable row level security;
revoke all on public.aanvraag_teller from anon, authenticated;
grant all on public.aanvraag_teller to service_role;

create or replace function public.aanvraag_ruimte(p_max int default 30) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('aanvraag_ruimte'));
  delete from public.aanvraag_teller where tijd < now() - interval '1 hour';
  if (select count(*) from public.aanvraag_teller) >= p_max then return false; end if;
  insert into public.aanvraag_teller default values;
  return true;
end $$;
revoke execute on function public.aanvraag_ruimte(int) from public, anon, authenticated;
grant execute on function public.aanvraag_ruimte(int) to service_role;

notify pgrst, 'reload schema';
select 'aanvraag_teller' as tabel, count(*) from public.aanvraag_teller;
