# 05 · Guestplan-integratie (reserveren)

*Gecontroleerd op 24 november 2026 met de officiële ontwikkelaarsdocumentatie (https://docs.guestplan.com/#/websitedevelopers, `#/widget_settings`, `#/direct_link`, `#/analytics`) en de officiële loader `https://cdn.guestplan.com/widget.js`. Er is **niet** gereserveerd: in tests is het reserveringsvenster alleen geopend of nagebootst.*

## Gegevens

| Wat | Waarde | Bron |
|---|---|---|
| accessKey | `9f563a2008503edff53d98bbf3704571d1bc31d9` (publiek) | Widgetcode van de eigenaar (24-11-2026) en de huidige site |
| Restaurant-ID bij Guestplan | 5078 (uit de widget-API, ter info) | Netwerkverkeer bij openen van de widget |
| Directe link (zonder JavaScript) | `https://guestplan.io/?i=9f563a…1d9` | Huidige site; geeft HTTP 200 (volledige reserveringspagina) |
| Servicelink kerstmenu | `https://widget.guestplan.com/?id=4MgTmJ409f563a…&locale=nl` → servicecode **4MgTmJ4** | Huidige kerstmenupagina |
| Gondel Bites & Drinks (21-12-2026) | **C8H5hB5** avond · **KYXbsSr** middag. Links van de eigenaar (app, 21-12-2026). Plank € 25 p.p., daarna vrij bestellen; 2–6 p.; aanvang 12–14 / 17–19 uur; aanbetaling € 50 per gondel | Micha (app) |
| Services (publieke widget-API, 24-11-2026) | **LzwJrAP** Alpine Gondel Dining evening (23-11-2026 t/m 21-01-2027, start 17:00–18:00, 4–6 p., 180 min, aanbetaling € 100) · **8BFcwYf** idem afternoon (start 12:00–13:00) · **4MgTmJ4** Kerst 2026 (25–26 dec, start 18:00–19:00, aanbetaling € 25 p.p.) · **JZUP2ap** Volkstoneel Menu (26–28 nov, 3 gangen € 40,50) · **95qZvh6**/**SDNvxND** restaurant laag/hoog zitten | Gelezen uit het netwerkverkeer bij openen van de widget (niets gereserveerd) |

Alles staat centraal in `data/integraties.json` → `reserveren.guestplan`.

## Werking

1. Elke reserveerknop is een gewone link (`<a data-reserveer href="https://guestplan.io/?i=…">`). **Zonder JavaScript** opent die de officiële reserveringspagina van Guestplan.
2. Met JavaScript (`js/modules/reserveren.js`) wordt bij de **eerste klik** de officiële snippet geladen, met de gedocumenteerde opties:
   - `showFab: false`: geen zwevende knop over de site;
   - `open: false`: niet vanzelf openen;
   - `locale: 'nl'` en `color: '#11271B'` (bosgroen in plaats van het oude `#136813`).
3. Daarna roept de knop `_gstpln.openBookingWidget()` aan (met `{ serviceCode }` bij arrangementen: kerstmenu `4MgTmJ4`, gondel avond `LzwJrAP`, gondel middag `8BFcwYf`). De `href` van zo’n knop is de directe dienstlink, bijvoorbeeld `https://widget.guestplan.com/?id=8BFcwYf0<accessKey>&locale=nl` (middag). Getest met de echte widget op 25-11-2026: de middagknop opent ‘Alpine Gondel Dining afternoon’ en de avondknop ‘Alpine Gondel Dining evening’ (niets ingevuld of gereserveerd).
4. **Terugval:** laadt het script niet binnen 8 seconden (`wachttijdMs`), of verschijnt het paneel niet binnen 15 seconden na de klik (`maxWachttijdMs`, bijv. bij een koude cache van de ±3 MB-bundel), dan gaat de bezoeker naar de `href` van de knop: de directe link van precies die dienst. Bellen staat altijd vlak naast de knop.
   Het laadscript van Guestplan kent sinds kort ook een iframemodus (`iframe[data-gstpln-widget-host]`). Ons account laadt nu in scriptmodus, maar `reserveren.js` herkent beide.
5. **Focus:** het venster van Guestplan is een zijpaneel (geen modale dialoog) in een shadow root. Na openen zet de site de focus op het eerste bedienbare element in het paneel; na sluiten gaat de focus terug naar de knop waarmee het werd geopend.

6. **Afgeronde reservering meten:** de widget geeft na een reservering het browser-event `guestplan:booking-created` op `window`, ook in iframemodus (de loader zet het door), en zet `event: 'booking'` in `window.dataLayer` (https://docs.guestplan.com/#/analytics). Inhoud volgens hun widgetcode (17-12-2026): `partySize`, `date`, `time`, `service` (naam van de dienst), `referral`, `accountId`, en alleen bij een dienst met betaling `amount` (in euro’s, al gedeeld door 100) en `currency`. Geen naam of contactgegevens. `js/modules/meten.js` maakt er `reservering_afgerond` van; de Meta Pixel stuurt dat als Schedule (zie 09, ‘Meta Pixel’). Een reservering via de losse Guestplan-pagina (terugval of directe link) komt niet op onze site binnen en telt dus niet mee.

7. **Herkomst meegeven:** de site zet altijd `referral` in de widgetopties (en in de directe links), bijvoorbeeld `website-via-google`, `instagram-advertentie-gondel` of, als de herkomst onbekend is, `website`. De widget stuurt die naam mee met de reservering (nagekeken in hun code en in de echte widget op 24-12-2026, zonder te reserveren). Reserve with Google overschrijft hem met `Google`. Welke naam wanneer: `js/lib/herkomst-regels.js` en docs/09, ‘Herkomst van reserveringen’. Guestplan (DISH) toont de namen in het rapport Reserveringen, in de grafieken ‘Reserveringen per bron’ en ‘Gasten per bron’ (gezien op 27-12-2026).

Waarom pas bij een klik: de Guestplan-bundel is ±3 MB en laadt ook Stripe, dat cookies plaatst (zie `04-juridische-audit.md`). Op de oude site gebeurde dat bij elk bezoek.

## Plekken met een reserveerknop

Kop (desktop), mobiele actiebalk (altijd zichtbaar), hero op home, seizoensblok, menukaart, contact, reserveerpagina, over ons, elk evenement met verplichte reservering en elk arrangement.

## Getest

| Test | Resultaat |
|---|---|
| Script laadt niet vooraf, wel na klik; opties `showFab:false`, `open:false`, `locale:'nl'` | Geslaagd (5 browserprofielen) |
| Servicecode kerstmenu wordt doorgegeven | Geslaagd |
| Script geblokkeerd → doorsturen naar `guestplan.io/?i=…` | Geslaagd |
| Zonder JavaScript: gewone link | Geslaagd |
| Echte widget onder de strenge Content-Security-Policy (alleen openen, niets ingevuld) | Opent als zijpaneel in bosgroen, geen CSP-fouten (Chromium) |
| Toetsenbord met de echte widget: focus gaat het paneel in, na ‘Sluiten’ terug naar de knop | Geslaagd (Chromium) |

## Wat nog nodig is van de eigenaar of Guestplan

- **Verwerkersovereenkomst** met Guestplan (eTender B.V.). Er is geen publieke versie gevonden: opvragen via support@guestplan.com.
- Er wordt **aanbetaald** (gondel € 100, kerst € 25 p.p.). Wordt er ook een **no-showbedrag** ingehouden? Dan gelden extra informatieplichten (zie juridische audit, punt 16).
- De gondelpagina gebruikt de services **LzwJrAP** (avond) en **8BFcwYf** (middag); het kerstmenu **4MgTmJ4**; het Volkstoneel-menu **JZUP2ap**. Komt er een nieuwe service bij, vul de code in `data/arrangementen.json` of `data/agenda.json` in.
- **Voorwaarden bij aanbetalingen** in Guestplan instellen (zie juridische audit, punt 16).
- **Annuleertermijn per dienst**: het veld heet in Guestplan ‘Min. tijd vooraf wijzigen/annuleren’ (geavanceerde instellingen van de service). Binnen die termijn annuleert de gast zelf en gaat de aanbetaling vanzelf terug; daarna niet meer. In de openbare widgetgegevens heet het `minMinutesToModify`. Moet gelijk zijn aan wat de site zegt (gondels: 2 dagen).
- Kan Guestplan **Stripe alleen laden bij services met betaling**? Dat scheelt cookies bij gewone reserveringen.
- **Toegankelijkheid:** Guestplan publiceert geen toegankelijkheidsverklaring. De hosted pagina’s hebben geen `<html lang>`. Dat staat als beperking op `/toegankelijkheid/`.

## Vervangen door een andere aanbieder

Alleen `js/modules/reserveren.js` en `data/integraties.json` → `reserveren` aanpassen. Alle knoppen gebruiken `reserveerKnop()` uit `src/templates/layout.mjs`, dus de rest van de site blijft gelijk.
