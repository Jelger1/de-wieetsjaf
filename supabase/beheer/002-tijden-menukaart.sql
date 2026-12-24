-- =====================================================================================================
-- Beheer, deel 2: ook openingstijden en de menukaart in site_items.
--   openingstijden : één rij, id 'openingstijden' (vaste tijden, feestdagen, tijden per kaart)
--   menukaart      : één rij per groep (id = id van de groep in data/menukaart.json, bijvoorbeeld 'vlees')
-- Rechten, stempel en logboek gelden al voor de hele tabel (001-beheer.sql).
-- Alleen een ruimere controle op 'soort'; er worden geen gegevens gewijzigd. Mag opnieuw gedraaid worden.
-- =====================================================================================================
alter table public.site_items drop constraint if exists site_items_soort_check;
alter table public.site_items add constraint site_items_soort_check
  check (soort in ('agenda', 'openingstijden', 'menukaart'));

-- Verwijderen kan alleen bij evenementen: een menugroep of de openingstijden weghalen zou de site laten terugvallen
-- op oude gegevens. Een gerecht weghalen is een wijziging van de groep en kan gewoon.
drop policy if exists "site_items: beheerders verwijderen" on public.site_items;
create policy "site_items: beheerders verwijderen" on public.site_items
  for delete to authenticated using (soort = 'agenda' and (select public.is_beheerder()));

select 'site_items (' || soort || ')' as tabel, count(*) from public.site_items group by soort order by soort;
