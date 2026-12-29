# 08 · Technisch testverslag

*Uitgevoerd op 24 november 2026, lokaal op Windows 11 met Node 24, Playwright 1.65.1 (Chromium, Firefox, WebKit) en Lighthouse 12. Alle cijfers hieronder zijn echt gemeten; de ruwe Lighthouse-rapporten staan in `tests/lighthouse/*.json`.*

## 1. Samenvatting

| Onderdeel | Resultaat |
|---|---|
| Eenheidstests (`npm run test:unit`) | **8/8 geslaagd** (Untappd-kern, openingstijden) |
| End-to-end (`npx playwright test`) | **216 geslaagd, 0 mislukt**, 4 bewust overgeslagen (linkcontrole draait één keer), in 5 profielen: Chromium, Firefox, WebKit, Pixel 7 (mobiel Chromium), iPhone 14 (mobiel WebKit) |
| Toegankelijkheid (axe-core, WCAG 2.0/2.1/2.2 A + AA-regels) | **0 schendingen** op alle 24 pagina’s, desktop en mobiel |
| Breedtes 320, 375, 390, 430, 768, 1024, 1440, 1920 px | 200 schermen, **0 met horizontale overflow** na de fix in ronde 2 (de menukaart op 320 px) |
| Lighthouse (productiebouw, lokaal, met brotli) | Zie §3: alle pagina’s **≥ 97** op alle vier categorieën |

## 2. Wat de geautomatiseerde tests controleren

Per pagina (`tests/e2e/paginas.spec.mjs`), in alle profielen:
- HTTP 200; precies één `h1`; titel 10–75 tekens; meta description 50–170 tekens; canonical klopt; `noindex` in de lokale omgeving; JSON-LD is geldige JSON; elke `img` heeft een `alt`-attribuut; geen horizontale overflow; geen JavaScript-fouten; **geen cookies en geen localStorage** na het bezoek; axe-core zonder schendingen (Chromium-profielen).
- 404-pagina geeft status 404; vier oude URL’s geven een 301 naar de juiste nieuwe pagina; alle interne links (alle pagina’s afgelopen) geven < 400.

Interactie (`tests/e2e/interactie.spec.mjs`):
- **Reserveren** (Guestplan nagebootst, er wordt nooit echt gereserveerd): het script laadt niet vooraf maar wel na een klik, met de opties `showFab:false`, `open:false`, `locale:'nl'` en de juiste accessKey. De kerst-servicecode `4MgTmJ4` wordt doorgegeven. Een geblokkeerd script leidt naar de officiële Guestplan-pagina. Zonder JavaScript is de knop een gewone link.
- **Navigatie:** de skiplink focust `#inhoud`. Het mobiele menu opent met Enter, houdt de focus vast (20× Tab), sluit met Escape en geeft de focus terug aan de knop. Zonder JavaScript zijn de navigatie en de tijden zichtbaar.
- **Menukaart:** zoeken (‘zuurvlees’ → 2), het vegetarische filter, de melding ‘geen resultaten’, en prijzen die met de bron overeenkomen (Wieëtsjaf burger 23,50; hartige muffin 15,-).
- **Bierkaart:** met (test)data: 8 bieren, status ‘Actueel’, testdata-melding, zoeken (‘rolduc’ → 3), filter ‘Fles & blik’ → 4, geen dialoogvenster of `<script>` uit externe tekst (XSS). Verouderde data → ‘Mogelijk niet actueel’. Geen API → embed pas na een klik (iframe `…/22030/83945`). Netwerkstoring → melding en Untappd-link.

Toestemmingsmechanisme (`tests/e2e/consent.spec.mjs`, uitgeschakeld op de site, apart getest): een script draait niet vóór toestemming en wel na ‘Alles accepteren’; niets staat vooraf aangevinkt; ‘Alles weigeren’ blokkeert; de keuze wordt onthouden en is te wijzigen via ‘Cookievoorkeuren’.

## 3. Lighthouse (gemeten, niet geschat)

Productiebouw (`--productie`), geserveerd door `scripts/dev-server.mjs` met brotli-compressie, Lighthouse 12, standaard mobiel profiel (gesimuleerde trage 4G en CPU-vertraging), tenzij ‘desktop’.

| Pagina | Performance | Toegankelijkheid | Best practices | SEO | LCP | CLS | TBT | Gewicht |
|---|---|---|---|---|---|---|---|---|
| Home (mobiel) | 98 | 100 | 100 | 100 | 2,2 s | 0,002 | 0 ms | 224 kB |
| Home (desktop) | 100 | 100 | 100 | 100 | 0,5 s | 0,004 | 0 ms | 305 kB |
| Menukaart | 99 | 100 | 100 | 100 | 1,8 s | 0 | 0 ms | 118 kB |
| Bierkaart | 100 | 100 | 100 | 100 | 1,7 s | 0,01 | 0 ms | 297 kB |
| Alpine Gondel Dining | 99 | 100 | 100 | 100 | 1,9 s | 0 | 0 ms | 173 kB |
| Agenda | 100 | 100 | 100 | 100 | 1,5 s | 0 | 0 ms | 72 kB |
| Groepen & De Kluis | 100 | 100 | 100 | 100 | 1,6 s | 0 | 0 ms | 125 kB |
| Contact | 100 | 100 | 100 | 100 | 1,6 s | 0 | 0 ms | 106 kB |

Verbeteringen tijdens de metingen: de menukaart had eerst CLS 0,10, doordat de zoekbalk pas na JavaScript verscheen (opgelost via een `.js`-klasse die vóór het tekenen wordt gezet). Desktop-toegankelijkheid scoorde eerst 96, door een te klein klikdoel bij e-maillinks (WCAG 2.5.8; opgelost).

**Lokaal versus praktijk:** dit zijn labmetingen op een lokale server. Echte bezoekers (Core Web Vitals in Google Search Console en CrUX) worden pas na livegang gemeten. INP is niet in het lab te meten; TBT van 0 ms en de kleine hoeveelheid JavaScript (±13 kB per pagina, ±6 kB gecomprimeerd; met menukaart- of bierkaartmodule ±29 kB in totaal; geen frameworks) wijzen op een lage INP. Het Guestplan-script (±3 MB) laadt pas na een klik en telt dus niet mee in deze cijfers.

## 4. Visuele controle (drie rondes)

| Ronde | Wat | Gevonden en opgelost |
|---|---|---|
| 1 | Alle pagina’s op 390 en 1440 px (Chromium), beoordeeld als artdirector | CSS-naamconflict (`.bier`) brak het bierblok; tijdregel ‘LUNCH’ brak af; berglijn te hoog; lege bierkaart oogde kaal (feitenblok uit de menukaart toegevoegd); datumbereik brak lelijk; lenzen op mobiel te lang (lijstweergave); cookietabel liep uit beeld; menugroepen lieten gaten vallen (kolommen); gezichten in de gondelfoto afgesneden |
| 2 | Alle 25 pagina’s × 8 breedtes (200 schermen), automatische overflowcheck | Overflow menukaart op 320 px (foto naast ‘DESSERTS’); namen ‘SanctusFusion’ zonder spatie in lijstweergave; tijden afwisselend ‘23:00’ en ‘23.00’ (nu overal ‘23.00’) |
| 3 | Firefox, WebKit en mobiele profielen via de testsuite; echte Guestplan-widget | WebKit zette localhost-verzoeken naar https door de productie-CSP (alleen lokaal; opgelost in de testserver); Guestplan-paneel heeft geen `role="dialog"` (detectie en focusbeheer aangepast en getest met de echte widget) |

## 5. Externe integraties (handmatig/semi-automatisch)

| Integratie | Getest | Resultaat |
|---|---|---|
| Guestplan, echte widget | Openen (niets ingevuld), onder CSP, toetsenbordfocus | Werkt; paneel in bosgroen; focus erin en terug |
| Guestplan, directe link `guestplan.io/?i=…` | HTTP-status | 200 |
| Untappd-embed (officieel) | Laden na klik | Werkt; laadt Segment-pixel (gedocumenteerd) |
| Untappd-API | – | **Niet getest**: geen token beschikbaar |
| Cookies/opslag | `tests/meet-cookies.mjs` | Site: geen. Na Guestplan: 3 Stripe-cookies (zie 04) |

## 6. Niet getest / beperkingen

- Echte reserveringen (bewust niet gedaan).
- Echte Untappd-API-aanroep (geen toegang).
- Schermlezers (NVDA/VoiceOver) handmatig: axe en toetsenbordtests zijn gedaan, een test met echte gebruikers en schermlezers wordt aanbevolen.
- Zoom 200%: gecontroleerd via de breedtetest (1440 px op 200% gedraagt zich als 720 px; geen overflow op 768 en 375 px).
- Gedrag op de definitieve hosting (headers, redirects): ✔ gecontroleerd op de Cloudflare-testomgeving, zie 7.

## 7. Kwaliteitscheck op Cloudflare (16-12-2026)

Op https://wieetsjaf.pages.dev, dus met de echte beveiligingskoppen (CSP), doorverwijzingen en cache-instellingen.

**Toegankelijkheid en fouten.** Alle 35 pagina’s, op telefoon (390 px) en desktop (1280 px), met axe (WCAG 2.2 AA): 0 problemen. Geen consolefouten, geen CSP-blokkades, geen mislukte verzoeken en nergens horizontaal scrollen.

**Externe onderdelen onder de CSP** (zonder iets te versturen of te reserveren):

- Guestplan opent op telefoon en desktop en toont de beschikbaarheid. De gondelknop opent direct de juiste dienst (aanbetaling € 100).
- De Beermonday-video start na een klik en speelt af.
- De Untappd-bierkaart laadt na een klik (iframe met de tap- en koelkastlijst).
- Saldo van de cadeaukaart: een gewone link naar Loyalty in a Box (geen iframe).

**Lighthouse** (versie 12, gesimuleerd traag 4G en een middelmatige telefoon):

| Pagina | Prestaties | Toegankelijkheid | Best practices | LCP |
|---|---|---|---|---|
| Home (mobiel) | 92–93 | 100 | 100 | 3,0 s |
| Walk-in fridge (mobiel) | 96 | 100 | 100 | 2,6 s |
| Menukaart, agenda, De Kluis, gondel, reserveren, bierkaart, over ons, contact (mobiel) | 99–100 | 100 | 100 | 1,8–2,1 s |
| Home, menukaart, De Kluis (desktop) | 99–100 | 100 | 100 | 0,5–0,9 s |

SEO scoort 69, alleen doordat de testsite ‘noindex’ is (`is-crawlable`). Op de echte site valt dat weg.

De homepage is op een telefoon het traagst: de foto is na ± 0,3 s binnen, maar de eerste weergave wacht op de opmaak en de lettertypes, terwijl ook de foto’s net onder het eerste scherm al worden opgehaald (Chrome doet dat bij ‘lazy’ foto’s die dichtbij staan). Op een normale verbinding is dat ruim sneller; na de livegang de echte cijfers volgen in Search Console (Core Web Vitals).

**Aangepast na deze check:**

- Cache: foto’s, video’s en downloads een week in de browser (daarna op de achtergrond vernieuwd) in plaats van een jaar. Een vervangen foto krijgt meestal dezelfde bestandsnaam en zou anders tot een jaar oud blijven. CSS en JS (met `?v=`) en lettertypes blijven een jaar.
- HSTS (`Strict-Transport-Security`) op de echte site, zonder `includeSubDomains` vanwege de mail op subdomeinen.
- Doorverwijzingen werken nu ook zonder slash aan het eind (zoals `/menu`), voor QR-codes en drukwerk.

## 8. UX-ronde (25-12-2026)

Wat er veranderde staat in docs/06 ('Bewegen en reageren', 'Formulieren', 'Eén keer zeggen'). Gemeten op de lokale bouw:

| Onderdeel | Resultaat |
|---|---|
| End-to-end, vijf profielen | 558 geslaagd, 0 mislukt, 37 bewust overgeslagen |
| Codetests (`npm run test:unit`) | 79 geslaagd |
| Lighthouse mobiel: home, groepen, de zaal, gondel | prestaties 97–100, toegankelijkheid 100, best practices 100 |
| Hoverlijntjes, 20 pagina's op 390 en 1280 px | geen enkel lijntje raakt nog andere tekst |
| Formulieren op 320, 390, 768 en 1280 px | niets valt buiten het scherm; leeg versturen geeft één melding per veld en springt naar het eerste |
| Hoofdmenu | één regel vanaf 1101 px; tot en met 1100 px een menuknop |

Hoogte tot de voet, telefoon (eerst → nu): contact 3450 → 2304, over ons 4552 → 3830, fridge 4953 → 4297, high wine 3447 → 2889, groepen 6140 → 5662, reserveren 2000 → 1561, home 8198 → 7744.

- Gevonden en hersteld: in het nieuwsbriefveld op Over ons was wat je typte bijna niet te lezen (lichte letters op een licht vlak). Er is nu een test voor.
- Overgangen tussen pagina's werken in Chrome, Edge en Safari. Firefox kent ze nog niet en wisselt gewoon van pagina.
- 'Minder beweging' op het toestel: dan geen groei-effect en geen overgang.

### Nacontrole op de live site (25-12-2026, middag)

Vier aparte controles (telefoon, computer, teksten, bediening) bekeken www.wieetsjaf.nl met een frisse blik. Daarna is elke vondst nagegaan en tegengesproken. Van de 32 vondsten klopten ze allemaal, geheel of voor een deel. De belangrijkste:

| Gevonden | Wat er nu gebeurt |
|---|---|
| In Safari liep het tabblad vast als je op een pagina met een formulier het menu opende en verderging | Het menu ruimt pas op als je terugkomt (`js/modules/navigatie.js`) |
| Op het kerstmenu en High Wine openden de vaste knoppen een gewone tafel | Ze openen de reservering waar je over leest (`eigenReservering`). Het wildmenu heeft geen eigen reservering in Guestplan; daar openen alle knoppen gewoon een tafel |
| ‘Cookievoorkeuren’ deed niets als je tikte voordat het script er was | De tik wordt onthouden (`js/main.js`); 24 van 24 snelle tikken goed |
| Zoeken op ‘tosti’, ‘dessert’ of ‘kids’ gaf ‘Geen gerechten gevonden’, en wat er wel was stond buiten beeld | Zoekt ook in de kopjes; het resultaat staat meteen onder het zoekvak |
| De pdf van de papieren kaart had allergenentekens die elkaar tegenspreken | Link weg tot de keuken de kaart heeft nagekeken (punt 35 in docs/10) |
| Met de terugknop verliet je bij een grote foto de pagina | De foto sluit en je blijft waar je was |
| De gouden knop ‘Reserveer’ van de vaste balk leek de verzendknop van het aanvraagformulier | De balk schuift weg zolang het formulier in beeld is |
| De sprong naar Sanctus op de bierkaart kwam verkeerd uit | Het blok van Untappd staat er meteen en verspringt niet meer |
| Op tablets (768 tot 895 px) vulde een staande foto het hele scherm | Foto en tekst naast elkaar vanaf 768 px; de pagina's zijn daar tot 40% korter |
| ‘Deze kaart printen’ gaf 12 vellen in één kolom, met het zoekvak erbij | 3 vellen in twee kolommen; elke prijs staat gegarandeerd bij zijn eigen gerecht |
| Op de telefoon stond de cookievraag voor de knop ‘Ja, meld me af’ van de nieuwsbrief | De vraag komt niet op de nieuwsbriefpagina's; op de volgende pagina wel |
| Oude afmeldlinks (`/nieuwsbrief-afmelden/`) kwamen uit bij het áánmeldformulier | Ze gaan naar `/nieuwsbrief/afmelden/`, met uitleg als de code niet meer werkt |
| Zoeken op ‘vegetarisch’ gaf 3 gerechten, het vinkje 17 | Beide geven 17 |
| Een link naar een evenement dat voorbij is, gaf ‘pagina niet gevonden’ | Tijdelijke doorverwijzing (302) naar de agenda, net als bij arrangementen |
| In Safari schoof de pagina 64 px op als je het menu sloot | De pagina blijft staan |
| Drie foto's hadden een zwarte rand onderin (zat in het origineel) | Uitsnede in `data/afbeeldingen.json` |

Na deze ronde: 646 end-to-end tests geslaagd in vijf browsers, 0 mislukt, 44 bewust overgeslagen; 84 codetests geslaagd. (In de volledige ronde zakte eerst één nieuwe test in Firefox, door een fout in de test zelf: twee vloeiende scrollstappen haalden elkaar in. Verbeterd en daarna vijf keer achter elkaar goed in elke browser.)

Niet getest: een echte telefoon of tablet, een echte printer en het venster van Guestplan zelf.

Live sinds 25-12-2026, 16.33 uur (commit 5853fe9). Daarna nagelopen op www.wieetsjaf.nl: 27 pagina's op telefoon en computer zonder fouten; Safari 12 van 12 keer goed bij formulierpagina → menu → Contact; zoeken op ‘vegetarisch’ 17 gerechten; printen 3 vellen; de pdf van de papieren kaart verwijst naar `/menukaart/`; de lijst van Untappd laadt in Chrome, Safari en Firefox.

Snelheid (Lighthouse, telefoon, homepage): 86 tot 88. De versie van die ochtend haalde op hetzelfde moment 87 tot 93, dus geen verschil door deze ronde. Het cijfer hangt sterk af van hoe snel de laptop op dat moment rekent (`benchmarkIndex` 2600 tegen 4460 bij de eerdere 99). Vergelijk daarom altijd om en om met een oudere versie; elke publicatie houdt een eigen adres (`cf pages projects deployments list --project-name wieetsjaf`). Werkelijke laadtijd van het grootste beeld: 0,35 tot 0,55 seconde.

De lokale voorbeeldsite is sindsdien alleen op de eigen computer te openen. Met `npm run dev -- --netwerk` ook op een telefoon in hetzelfde netwerk; Windows kan dan om toestemming vragen (firewall).

### Nakijkronde en nieuwe overgang (25-12-2026, avond)

De hele site is nog twee keer met een frisse blik nagelopen (telefoon, computer, teksten), en elke vondst is daarna tegengesproken. De belangrijkste:

| Gevonden | Wat er nu gebeurt |
|---|---|
| De overgang tussen pagina's was zo zacht dat je hem niet zag | De nieuwe pagina schuift als een vel met een gescheurde rand over de vorige; een aangeklikte foto reist mee |
| Zoeken op ‘pinda’ of ‘noten’ gaf ‘Geen gerechten gevonden’, alsof er niets in zit | Er staat dat je dat aan ons moet vragen, met het telefoonnummer |
| Op Groepen, De zaal en De Kluis opende de vaste knop een gewone tafel | De knop heet daar ‘Aanvragen’ en gaat naar het formulier |
| Op de telefoon bracht ‘Reserveer’ op de gondelpagina je bij een kaart zonder knop in beeld; nog eens tikken deed niets | De knoppen staan daar vóór de lijst en de balk schuift weg |
| Bij de lunchtijden stond niet dat de zaak op maandag pas om 12.00 uur opent | Staat er nu bij op de homepage, de menukaart en Contact |
| Het vinkje ‘Vegetarisch’ verborg alle desserts zonder uitleg | Er staat bij dat de kaart daar geen V heeft en dat je het kunt vragen |
| Het formulier op Groepen zei niet voor welke plek het is | De titel zegt ‘in de zaak’, met links naar de zaal en De Kluis |
| Na een sprong stond er nog een strook van het vorige stuk boven | Je landt precies op het stuk |
| ‘Walk-in’ en ‘e-mailadres’ braken soms af na het streepje | Ze blijven heel |
| Op de telefoon stonden de tijden van vandaag twee keer kort onder elkaar | Eén regel onder de eerste foto, met de keuken erbij. De groene band toont daar alleen adres en telefoon |
| ‘Kopieer je aanvraag’ (als versturen niet lukt) deed niets als het klembord even bezet was | Kopieert dan via de selectie, en de knop zegt ‘Gekopieerd’ |

Ook weg: de zwevende reserveerknop op de computer. De kop met het menu en ‘Reserveer’ blijft daar nu staan.

**Uitslag:** 90 unittests goed. Van de 810 browsertests (vijf browsers, telefoon en computer) zijn er 747 goed en 63 bewust overgeslagen, omdat ze maar voor één browser of schermmaat gelden. Drie van die 747 bleven in de volledige ronde in Firefox hangen bij het sluiten van het testvenster, nadat de controle zelf al goed was. Los herhaald, elk tien keer: 30 van 30 goed.

Ook nagerekend met de tijden uit het beheer: wat er van 25 december tot en met 2 januari op elk moment van de dag onder de eerste foto staat. Op 25 en 26 december is dat ‘Vandaag open voor reserveringen’, op oudejaarsdag ‘Vandaag gesloten, morgen open vanaf 17.00 uur, met live muziek’.

Live gezet op 25-12-2026, rond 23.50 uur.

## 9. Zelf opnieuw testen

```bash
npm install
npx playwright install chromium firefox webkit
npm run test:unit
npx playwright test            # start zelf een testserver op poort 4322
node tests/schermen.mjs tests/screenshots 320,390,768,1440   # met draaiende preview (npm run dev)
```

## Snelheid volgens Google (29-12-2026)

Search Console meldt ‘LCP langer dan 2,5 s (mobiel)’ sinds 25-12-2026. Dat rapport rekent met echte bezoekers over de laatste 28 dagen, dus tot ongeveer 21 januari 2027 telt de oude WordPress-site nog mee.

Zelf gemeten op de echte site (telefoon, traag 4G, 4× tragere processor): alle pagina’s onder de 2,5 s, behalve de homepage (2,4 tot 2,9 s). Oorzaak: ook de telefoon haalde eerst de foto van de bar op, die daar pas verderop staat. Nu haalt de telefoon alvast de barman op en een breed scherm de bar. In dezelfde proef op de eigen computer ging de homepage van 2,3 naar 1,45 s. Getest in `tests/e2e/paginas.spec.mjs`.

Klik in Search Console pas na 22 januari op ‘Oplossing valideren’: Google kijkt dan 28 dagen mee, en één trage pagina is genoeg om af te keuren.
