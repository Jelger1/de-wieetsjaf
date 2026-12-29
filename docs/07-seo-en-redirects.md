# 07 · SEO en redirects

## Geïmplementeerd

| Onderdeel | Hoe |
|---|---|
| Unieke titels | Per pagina in `src/pages/*.mjs`, met plaatsnaam waar relevant (“Menukaart: lunchen en dineren in Kerkrade”) |
| Meta descriptions | Per pagina, 100–160 tekens (in de tests afgedwongen) |
| Koppen | Precies één `h1` per pagina (getest); logische `h2`/`h3` |
| Canonical | Absolute URL per pagina (`SITE_URL` bij een productiebouw) |
| Open Graph / Twitter | Titel, omschrijving, 1200 × 630-beelden in de huisstijl (`assets/og/`) |
| Sitemap | `dist/sitemap.xml` (automatisch, zonder 404 of verlopen arrangementen) |
| robots.txt | Productie: alles toegestaan behalve `/api/`. **Lokaal en preview: `Disallow: /`** + `noindex` in elke pagina + `X-Robots-Tag` |
| Structured data | `Restaurant`/`BarOrPub` met adres, geo, openingstijden, telefoon, `hasMenu`, `acceptsReservations`, `ReserveAction`; `Menu` met alle gerechten en prijzen; `Event` alleen voor **bevestigde** evenementen; `BreadcrumbList`; de zaal (`EventVenue`) en De Kluis (`MeetingRoom` en `EventVenue`) met het aantal personen en wat er is (`ruimteJsonLd` in `src/templates/seo.mjs`). **Geen** reviews of ratings |
| Interne links | Home → alle hoofdpagina’s; kruimelpaden; agenda ↔ arrangementen; menukaart ↔ bierkaart |
| Beschrijvende URL’s | `/menukaart/`, `/bierkaart/`, `/arrangementen/alpine-gondel-dining/`, `/agenda/beermonday/` |
| Alt-teksten | Elk beeld een beschrijvende alt (centraal in `data/afbeeldingen.json`); decoratief = leeg |
| Snelheid | Lighthouse SEO 100 op alle gemeten pagina’s (zie 08) |

**Zoekwoorden, natuurlijk verwerkt:** restaurant Kerkrade (home, titel), lunchen en dineren in Kerkrade (menukaart), speciaalbier Kerkrade (bierkaart), terras (home, over ons, gondel), Markt Kerkrade (home, contact), groepen/vergaderen Kerkrade (groepen), Beermonday (agenda).

**Zaal, feest en vergaderen (29-12-2026).** Uit Search Console bleek dat mensen zoeken op ‘zaal huren kerkrade’, ‘feestzaal’, ‘feestlocatie’, ‘vergaderlocatie’, ‘vergaderruimte’ en ‘private dining’, en dat de site daar ver naar achteren stond. De pagina’s heetten alleen ‘De zaal’ en ‘De Kluis’. Daarom staan die woorden nu in de titel, de kop en de eerste zin, en zegt de keuzelijst op `/groepen/` (‘Welke plek past bij jullie?’) per gelegenheid welke plek past. Alles is bevestigd door de eigenaar; geen dingen toevoegen die niet zijn nagevraagd.

**Vindbaar voor AI.** Er is geen apart bestand voor AI nodig: Google negeert `llms.txt` en vraagt geen speciale code ([uitleg van Google](https://developers.google.com/search/docs/appearance/ai-features)). Wat telt: de pagina staat in Google, en het antwoord staat letterlijk in een zin op de pagina. `robots.txt` laat ook de robots van ChatGPT, Perplexity en Claude toe. Gaan de nameservers naar Cloudflare, kijk dan bij Security → Settings of AI-robots niet worden geblokkeerd. FAQ-code is bewust weggelaten: Google toont die niet meer.

## Consistente bedrijfsgegevens (NAP)

Overal dezelfde naam, hetzelfde adres en telefoonnummer, uit één bron (`data/site.json`): **Dé Wieëtsjaf, Markt 47, 6461 ED Kerkrade, 045 888 85 42**. Ook het Google Bedrijfsprofiel moet deze schrijfwijze krijgen (open punt).

## Redirects (301)

De bouw maakt `dist/_redirects` (Cloudflare Pages/Netlify-formaat) uit:
1. `data/redirects.json`: alle oude **pagina’s** met de hand gekoppeld (tabel hieronder);
2. `data/redirects-berichten.json`: de overige oude **berichten** (276 regels), automatisch ingedeeld op trefwoorden door `scripts/redirects-berichten.mjs` (bron: `docs/bronnen/oude-post-sitemap.xml`);
3. archieven: `/category/*` en `/tag/*` → `/agenda/` (met een eigen onderwerp, zoals `/category/menukaart/*`, naar die pagina), `/author/*` en `/feed/*` → `/`;
4. automatisch, en tijdelijk (302): een arrangement of evenement dat voorbij is of van de site is gehaald → `/arrangementen/` of `/agenda/`.

**Losse foto- en bijlagepagina’s (29-12-2026).** WordPress maakte onder een bericht of pagina ook een pagina per foto, zoals `/verenigingen/logo-sjun-jek/`. Google kent die nog en ze gaven een foutpagina. Daarvoor staan regels met een sterretje in `data/redirects.json` (`/verenigingen/*`). Cloudflare stuurt ook door als er op dat adres een echte pagina staat; de bouw laat zo’n regel daarom vervallen als er een pagina onder valt. Hooguit 100 regels met een sterretje (nu 52).

| Oud | Nieuw |
|---|---|
| `/direct-online-reserveren/`, `/terras-reserveringen/` | `/reserveren/` |
| `/menukaart/`, `/bierkaart/`, `/reserveren/`, `/contact/` | blijven gelijk |
| `/info/` (was 404) | `/contact/` |
| `/wijnkaart/` | `/bierkaart/#wijn` |
| `/kerstmenu-2026/`, `/kerst-samen-natuurlijk/` | `/arrangementen/kerstmenu-2026/` |
| `/chefsmenu-november-2026/`, `/arrangementen/chefsmenu/`, `/chefsmenu/` | `/menukaart/chefsmenu/` (302: is er even geen Chefsmenu, dan naar `/menukaart/`) |
| `/impressie/`, `/links/` | `/over-ons/` |
| `/wandelingen/` | `/over-ons/#wandelen` |
| `/nieuwsbrief/`, `/nieuwsbrief-bevestiging/` (MailPoet) | `/agenda/#nieuwsbrief` |
| `/nieuwsbrief-afmelden/`, `/nieuwsbrief-abonnement-beheren/` (MailPoet, staat in oude mails) | `/nieuwsbrief/afmelden/` |
| `/nieuws/` | `/agenda/` |
| `/verenigingen/` | `/groepen/#verenigingen` |
| `/het-jaar-feestelijk-afsluiten/` | `/groepen/` |
| `/vacatures/` | `/werken-bij/` |
| `/saldo/`, `/saldo-2/`, `/cadeaubon/`, `/cadeaubonnen/` | `/cadeaukaart/` |
| `/gratis-parkeren-kerkrade-centrum/` | `/contact/#parkeren` |
| `/voorwaarden/` (tot 25-12-2026 een pagina met één link) | `/voorwaarden/loyaltyprogramma/` |
| `/algemene-voorwaarden/` | `/privacy/` |
| `/loyaltyprogramma-voorwaarden/` | `/voorwaarden/loyaltyprogramma/` |
| `/beermonday-is-terug/` (+ andere Beermonday-berichten) | `/agenda/beermonday/` |
| `/autumn-high-wine-bij-de-wieetsjaf/` | `/agenda/autumn-high-wine-2026/` |
| `/cuvee-de-wieetsjaf/` en andere wijnberichten | `/bierkaart/#wijn` |
| Gerechtberichten (`/onze-burgers/`, `/onze-nieuwe-lunchplank/`, …) | `/menukaart/` |
| Bierberichten (`/wmc-blond-bij-ons-verkrijgbaar/`, …) | `/bierkaart/` |
| Verhuisberichten (`/tijdelijk-nieuwe-locatie/`, …) | `/contact/` |
| Overige berichten (evenementen, acties, 2015–2026) | `/agenda/` |

De verdeling zie je als je `node scripts/redirects-berichten.mjs` draait.

**Niet doorgestuurd:** `/wp-content/uploads/*` (oude afbeeldingen). Die geven na de overstap een 404; externe links naar afbeeldingen zijn zeldzaam. Wil je dat voorkomen, laat de uploads-map dan tijdelijk op de oude server staan.

## Na livegang

1. Google Search Console: domein verifiëren, de nieuwe sitemap indienen, ‘Pagina’s’ controleren op 404’s.
2. Google Bedrijfsprofiel: website-, menu- en reserveringslink bijwerken.
3. Na 4–6 weken: 404-rapport bekijken en eventueel `data/redirects.json` aanvullen.
