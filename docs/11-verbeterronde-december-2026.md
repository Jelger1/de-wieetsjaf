# 11 · Verbeterronde december 2026: eindverslag

*Branch `verbetering/redesign-2026-12`, 1 december 2026. Alles lokaal: niets gepubliceerd, niets gepusht. De site op `main` is ongewijzigd.*

**Statuslabels:** ✅ afgerond en getest · 🟡 gedeeltelijk (wacht op gegevens of toegang) · ⛔ nog niet mogelijk.

## 1–2. Wat is verbeterd, en waarom

Uitgangspunt was een al sterke basis (statische site uit `data/*.json`, huisstijl van de menukaart, Guestplan-koppeling, Untappd voorbereid, Lighthouse 97–100). Deze ronde richtte zich op wat de site nog niet liet zien: **waarom je juist hier naartoe gaat.**

| Prioriteit | Bevinding (audit) | Verbetering | Status |
|---|---|---|---|
| P1 | Twee redirects van oude URL’s kwamen op een 404 uit (verlopen chefsmenu en Autumn High Wine); na kerst en de gondels zouden er meer volgen | Vangnet in de bouw: een redirect naar een verlopen pagina gaat automatisch naar de bovenliggende pagina; redirects vanaf een bestaande pagina vervallen. Getest met een gesimuleerde bouw in januari 2027 | ✅ |
| P1 | De walk-in fridge, het belangrijkste onderscheid, had geen eigen plek; op de homepage stond hij in een statistiekenblok (200+ / 50 / 3) | Eigen pagina **/walk-in-fridge/** (oude URL hergebruikt) en een nieuw homepageblok ‘Je bier kies je zelf’ met foto’s uít de fridge. Statistiekblok weg | ✅ |
| P1 | De Kluis stond als onderdeel van ‘Groepen’; op de homepage stond er een foto van de zaal naast, wat suggereerde dat dát de kluis was | Eigen zakelijke pagina **/de-kluis/** met feiten, gebruik en een aanvraagformulier. Geen misleidende foto meer; alleen beelden van wat er geserveerd wordt | ✅ (feiten 🟡 te bevestigen) |
| P1 | High Wine had geen pagina; oude High Wine-URL’s gingen naar de wijnsectie van de bierkaart | Pagina **/high-wine/** die zich vult zodra een editie in de agenda staat; 8 oude URL’s sturen ernaar door | ✅ (prijs/data 🟡) |
| P1 | De 19 tappunten en het Rabobank-gebouw kwamen nauwelijks voor | Kerncijfers centraal in `site.json` en zichtbaar op home, bierkaart, fridge, Over ons, Beermonday en in Google-omschrijvingen | ✅ (19 🟡 te bevestigen) |
| P1 | Beermonday-pagina herhaalde zes keer ‘brouwerij wordt bekendgemaakt’; geen handmatige uitzondering of verplaatsing mogelijk; bij een verouderde bouw verscheen een voorbije datum | Eerstvolgende editie groot; `actief`, `uitzonderingen` en `extraData` in de data; de browser rekent de datum zelf uit (tijdzone Kerkrade) | ✅ |
| P2 | Homepage op mobiel 11.800 px lang, met dubbele openingstijden | Opbouw herzien, max. 3 agenda-items, tijden niet drie keer; nu ±10.000 px | ✅ |
| P2 | Navigatie: ‘Groepen & De Kluis’ lang en vaag; Over ons in het hoofdmenu, fridge niet | Hoofdmenu: Menukaart · Bierkaart · Walk-in fridge · Agenda · Arrangementen · De Kluis · Contact; tweede lijn in mobiel menu en voet | ✅ |
| P2 | Menukaart: alleen printen, geen pdf van de papieren kaart; op mobiel braken namen met twee prijzen lelijk af | Papieren kaart (okt. 2026) als optionele pdf; op smalle schermen staan dubbele prijzen op een eigen regel; gereedschap compacter | ✅ |
| P2 | Teksten met AI- en marketingpatronen | Zie punt 4 | ✅ |
| P2 | Geen meetpunten voor conversies | `meten.js`: klaargezet, verstuurt niets zonder meettool en toestemming | ✅ |
| P3 | Untappd-uitleg twee keer onder elkaar; ontwikkelaarstekst (‘zodra de koppeling actief is’) zichtbaar voor bezoekers | Eén heldere keuze; tekst voor bezoekers | ✅ |
| P3 | Seizoensblok bleef op de homepage staan als de site na de einddatum niet opnieuw gebouwd werd | Verdwijnt nu ook in de browser na `tot` | ✅ |

## 3. Aangepaste en nieuwe bestanden

**Nieuw:** `src/pages/walk-in-fridge.mjs`, `src/pages/de-kluis.mjs`, `src/pages/high-wine.mjs`, `js/modules/kluisaanvraag.js`, `js/modules/meten.js`, `assets/downloads/menukaart-oktober-2026.pdf`, 6 nieuwe beelden (fridge, wijn, High Wine), `docs/11`, `docs/12-fotografie-shotlist.md`, `docs/13-benchmark-horecawebsites.md`.

**Aangepast:** `src/pages/home.mjs` (opbouw en teksten), `agenda.mjs` (Beermonday), `bierkaart.mjs`, `groepen.mjs`, `arrangementen.mjs`, `menukaart.mjs`, `over-ons.mjs`, `werken-bij.mjs`, `contact.mjs`, `reserveren.mjs`; `src/templates/layout.mjs` (navigatie, voet, configuratie), `componenten.mjs` (agenda-rij, lenzen, naadlogo); `js/main.js`, `js/modules/agenda.js`, `reserveren.js` (meetpunten), `tijden.js` (terugkerende data), `bierkaart.js`; `css/` (home, pagina’s, menukaart, componenten, layout); `scripts/build.mjs` (redirect-vangnet), `scripts/redirects-berichten.mjs`; `data/site.json`, `agenda.json`, `menukaart.json`, `arrangementen.json`, `afbeeldingen.json`, `redirects.json`; tests; docs 06, 09, 10.

**Niet aangeraakt:** de Guestplan-integratie zelf (alleen meetpunten toegevoegd), de Untappd-kern, het consentmechanisme, de juridische pagina’s, de hosting- en buildopzet.

## 4. Verwijderde AI-patronen

**Tekst** (voorbeelden, vóór → na):
- ‘het kloppende hart van Dé Wieëtsjaf’ → ‘een koelcel vol speciaalbier en wijn waar je gewoon naar binnen loopt’
- ‘Of je nu komt voor een snelle lunch, een uitgebreid diner, een borrel of een feestje: bij ons voel je je thuis’ → wat je er doet, en dat verenigingen er hun vaste plek hebben
- ‘Van frisse witbieren tot volle trappisten’ en ‘Van Beermonday tot kerstdiner’ (van-tot-constructies) → concrete opsomming
- Vacature: ‘horecatopper’, ‘niet alleen … maar ook’ (2×), ‘draait het om beleving’, ‘topbeleving’, ‘toplocatie’, uitroepteken → wat je doet en wat je krijgt, alle feiten behouden
- ‘Jullie de gezelligheid, wij de rest’ en ‘we maken er samen iets moois van’ → wat je moet doorgeven om een voorstel te krijgen
- ‘sfeervol ingerichte gondels’, ‘Maak het compleet’, ‘Elk nieuw bier is een volgend hoofdstuk’ → feitelijk
- Herhaling: Beermonday-uitleg stond drie keer op één pagina; ‘brouwerij wordt bekendgemaakt’ zes keer
- Eigen eerste versies kritisch herlezen: ‘niet van een kaart, maar uit de koeling’, ‘de leukste manier’, ‘op de juiste temperatuur’ en ‘een paar keer per jaar’ (High Wine, niet bevestigd) zijn er weer uitgehaald

Bewust behouden: ‘Welkom bij Dé Wieëtsjaf’ in blokken (letterlijk de voorkant van de papieren kaart), ‘Lunch ◉ Diner ◉ Borrel ◉ Feestzaal’ (idem), ‘Geniet, maar drink met mate’ (verplichte NIX18-slogan), uitroeptekens in de afmeldbevestiging van de nieuwsbrief (gewone microcopy).

**Vormgeving:** statistiekblok 200+/50/3, misleidende zaalfoto bij De Kluis, decoratieve radiale gradient in het kerstmenublok, foto die twee keer op dezelfde pagina zou staan (voorkomen), breedvoerige eyebrow boven de H1 (‘Markt 47 · Kerkrade · sinds 2008’). Geen nieuwe kleuren, lettertypes, schaduwen, pillen of kaartenrasters toegevoegd.

**Code:** dubbele `<img>`-code voor het ronde logo (nu één `naadlogo()`), cijfers die op zes plekken hard in de templates stonden (nu `site.json` → `aanbod`).

## 5–7. UX/UI, conversie en SEO

**UX/UI:** walk-in fridge en De Kluis met eigen beeldtaal (scheurrand en collage zoals op de kaart, feitenlijsten in Bebas); homepage-volgorde volgt de vragen van een bezoeker; Beermonday als posterachtig datumblok; mobiel: foto’s eerder, menukaartprijzen leesbaar, minder herhaling; tussenruimte na paginakoppen kleiner.

**Conversie:** reserveerknop blijft in kop, held, actiebalk en bij elk relevant blok; De Kluis heeft een eigen aanvraagroute (geen omweg via tafelreserveren); 12 meetbare gebeurtenissen klaar (lijst in `09-beheerhandleiding.md`), met onderscheid tussen een klik op reserveren, het geopende Guestplan-venster en een terugval. Een afgeronde reservering is alleen in Guestplan zelf te zien.

**SEO:** drie nieuwe indexeerbare pagina’s op echte zoekintenties (walk-in fridge, vergaderen in een bankkluis in Kerkrade, High Wine Kerkrade); unieke titels en omschrijvingen met de kerncijfers; Event-gegevens voor de eerstvolgende Beermonday; 11 oude WordPress-URL’s sturen nu naar een inhoudelijk passende pagina in plaats van een algemene; redirect-vangnet tegen 404’s.

## 8–9. Uitgevoerde tests en resultaten

| Test | Resultaat |
|---|---|
| Unit-tests (`npm run test:unit`), incl. 6 nieuwe controles op Beermonday-data | 9 van 9 geslaagd |
| End-to-end (Playwright, 5 browserprofielen: Chromium, Firefox, WebKit, Pixel 7, iPhone 14), incl. axe-toegankelijkheid op elke pagina en 5 nieuwe tests | 246 geslaagd, 0 mislukt, 4 bewust overgeslagen (linkcontrole draait alleen in Chromium) |
| Nieuwe tests | Kluis-aanvraag (verplichte velden, foutmelding, focus, complete mail); Beermonday bij verouderde bouw (klok op 10-01-2027); homepage max. 3 agenda-items, geen statistiekblok; pdf downloadbaar |
| Schermcontrole: 26 pagina’s × 320, 375, 390, 430, 768, 1024, 1440, 1920 px | 208 schermen: 0× horizontale overflow, 0 console-fouten, overal één H1 (de 404-pagina geeft bewust status 404) |
| Visuele controle (screenshots bekeken) | Home, walk-in fridge, De Kluis, High Wine, Beermonday, menukaart, bierkaart, groepen, arrangementen, mobiel menu; gevonden problemen opgelost en opnieuw bekeken |
| Beelden laden | Alle zichtbare beelden laden op 390 en 1440 px |
| Redirects | 320 regels: 0 dode doelen, 0 lussen; ook in een gesimuleerde bouw van januari 2027 |
| Lighthouse 12.8 (mobiel, gesimuleerd, lokale server) | Performance / Toegankelijkheid / Best practices: home 97/100/100 · walk-in fridge 100/100/100 · De Kluis 100/100/100 · High Wine 99/100/100 · menukaart 99/100/100 · Beermonday 100/100/100 · bierkaart 100/100/100. LCP 1,7–2,4 s, CLS 0–0,027 |
| Lighthouse SEO op een productiebouw (zonder de lokale noindex) | 100 op home, De Kluis, menukaart, walk-in fridge en High Wine |

**Niet getest:** een echte reservering (bewust niet), de echte Untappd-API (geen token), versturen van een echte Kluis-aanvraag (alleen het opstellen), schermlezers met de hand (alleen axe), echte toestellen (alleen emulatie). De Lighthouse-cijfers zijn labmetingen op een lokale server; echte cijfers volgen na livegang (Search Console, CrUX).

## 10–11. Integraties

| Integratie | Status |
|---|---|
| Guestplan (reserveren, ook per dienst voor gondel en kerst) | ✅ Werkt zoals voorheen; alleen meetpunten toegevoegd. Getest met een nagebootste widget |
| Untappd: officiële embed (na klik) | ✅ Werkt |
| Untappd: eigen taplijst met tapnummers via de API | 🟡 Klaar, wacht op read-only token, e-mail primaire gebruiker en menu-ID (punt 8) |
| Meetpunten | 🟡 Klaar, maar bewust zonder meettool; eerst consent aanzetten (punt 37) |
| Kluis-aanvraag | ✅ Via het mailprogramma van de bezoeker; een direct verstuurd formulier vraagt een keuze en privacytekst (punt 36) |

## Aanvulling 1 december 2026 (antwoorden eigenaar)

- **De Kluis** is alleen via een trap bereikbaar, niet geschikt voor een rolstoel; de zaak zelf is rolstoelvriendelijk. Centraal in `site.json` → `bereikbaarheid`, getoond op /de-kluis/, Met een groep en Contact, en als `amenityFeature` in Google.
- **Wine in Bloom** (High Wine, za 6 en zo 7 maart 2027, € 65 p.p.) staat in de agenda en groot op /high-wine/. De Guestplan-gegevens (publieke widget-API, alleen gelezen) lieten zien dat er **twee** diensten zijn: zaterdagavond `EqvgKbP` en zondagmiddag `9CeSB8Z`; de doorgestuurde link opende alleen de zaterdag. Aanvangstijden, duur, groepsgrootte en ‘uiterlijk een week vooraf’ komen uit Guestplan. De tekst uit het bericht is herschreven tot de feiten.
- **Beermonday:** proefglazen gratis (ook als `isAccessibleForFree` in Google).
- **Walk-in fridge:** fles neerzetten, een medewerker waarschuwen, die brengt hem naar je tafel.

## 12. Te bevestigen door Dé Wieëtsjaf

Zie `10-openstaande-punten.md`, punten 27–38. De belangrijkste: **19 tappunten**; **De Kluis** (capaciteit, geen zaalhuur, techniek, bereikbaarheid, originele details, prijzen vergaderen); **High Wine** (data, prijs, opzet); **Beermonday** (kosten proefglazen); **walk-in fridge** (afrekenen, meenemen); **drankenkaart**; **reserveerbeleid**.

## 13. Ontbrekende fotografie

Zie `12-fotografie-shotlist.md`. Belangrijkst: **De Kluis** (er is geen enkele foto), een gast die de **fridge in loopt**, de **tapwand**, een **Beermonday-avond**, **High Wine aan tafel**, de **gevel overdag**.

## 14. Toekomstige wijzigingen

Alles staat in `09-beheerhandleiding.md`. Kort: kerncijfers in `site.json` → `aanbod`; Beermonday-uitzonderingen in `agenda.json`; een nieuwe High Wine is een evenement met `"reeks": "high-wine"`; seizoensconcepten aan/uit in `arrangementen.json`; nieuwe pdf van de kaart in `assets/downloads/` + `menukaart.json` → `pdf`.

## 15. Lokaal bekijken en testen

```bash
cd wieetsjaf-website-nieuw
git switch verbetering/redesign-2026-12
npm run dev                  # http://localhost:4321, bouwt opnieuw bij elke wijziging
npm run test:unit            # 9 unit-tests
npx playwright test          # 250 end-to-end tests (eigen server op :4322)
node tests/schermen.mjs tmp/schermen 320,390,768,1440   # screenshots + overflow-rapport
```

Samenvoegen met `main` en publiceren: pas na akkoord.
