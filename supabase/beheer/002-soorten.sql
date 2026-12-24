-- =====================================================================================================
-- Beheer, deel 2: welke soorten inhoud er in site_items staan.
--   agenda         : één rij per evenement (001-beheer.sql)
--   openingstijden : één rij, id 'openingstijden' (vaste tijden, feestdagen, tijden per kaart)
--   menukaart      : één rij per groep (id = id van de groep in data/menukaart.json, bijvoorbeeld 'vlees')
--   beermonday     : één rij, id 'beermonday' (tijd, tekst en per editie de brouwerij)
--   arrangement    : één rij per arrangement (id = webadres /arrangementen/<id>/)
-- Rechten, stempel en logboek gelden al voor de hele tabel (001-beheer.sql).
-- Alleen een ruimere controle op 'soort'; er worden geen gegevens gewijzigd. Mag opnieuw gedraaid worden.
-- Komt er een soort bij? Zet hem in deze lijst (niet in een nieuw bestand: dat botst bij opnieuw draaien).
-- =====================================================================================================
alter table public.site_items drop constraint if exists site_items_soort_check;
alter table public.site_items add constraint site_items_soort_check
  check (soort in ('agenda', 'openingstijden', 'menukaart', 'beermonday', 'arrangement'));

-- Verwijderen kan alleen bij evenementen en arrangementen. Een menugroep, de openingstijden of Beermonday weghalen zou de
-- site laten terugvallen op oude gegevens. De gondels hebben een vaste pagina: die kun je uitzetten, niet weghalen.
drop policy if exists "site_items: beheerders verwijderen" on public.site_items;
create policy "site_items: beheerders verwijderen" on public.site_items
  for delete to authenticated using (soort in ('agenda', 'arrangement') and id <> 'alpine-gondel-dining' and (select public.is_beheerder()));

select 'site_items (' || soort || ')' as tabel, count(*) from public.site_items group by soort order by soort;
