# 09 · Beheerhandleiding

Voor medewerkers en de beheerder van de website. De agenda, menukaart en openingstijden pas je aan op **/beheer/** (`14-beheer.md`). De rest van de inhoud staat in **JSON-bestanden in de map `data/`**. Na een wijziging bouwt de site zichzelf opnieuw (bij hosting via git automatisch na een commit).

> **Tip:** open JSON-bestanden in VS Code of een andere editor die fouten laat zien. Let op komma’s en aanhalingstekens. Gaat er iets mis, dan stopt de bouw met een foutmelding en blijft de oude site online.

## Wat hoef je níet op de website te doen?

- **Bierkaart:** alleen bijwerken in **Untappd for Business**. De website neemt het automatisch over (zie `03-untappd-integratie.md`).
- **Reserveringen:** alleen in **Guestplan**.

## Kerncijfers — `data/site.json` → `aanbod`

```json
"aanbod": { "bieren": "meer dan 200", "wijnen": "zo’n 50", "tappunten": 19 }
```
Deze cijfers staan op de homepage, de bierkaart, de walk-in fridge-pagina, Over ons, De Kluis en in Google-omschrijvingen. Pas ze alleen hier aan.

## De Kluis, reserveren en vacature — ook in `data/site.json`

```json
"kluis":       { "maxPersonen": 25, "zaalhuur": 25, "zaalhuurOnder": 100, "techniek": "…", "vergaderen": { "koffieVlaai": 8.5, "lunchplank": 16.5 } },
"reserveren":  { "onlineMaxPersonen": 9, "aanbetaling": "Annuleer je tot 2 dagen van tevoren, …" },
"vacature":    { "open": false },
"juridisch":   { "statutaireNaam": "Wieetsjaf B.V.", "kvkNummer": "83533028", "btwId": "NL862906908B01" }
```
- **`kluis`** staat op `/de-kluis/`, de homepage en `/groepen/`. Bedragen als getal (8.5 wordt € 8,50).
- **`reserveren.onlineMaxPersonen`** staat onder de reserveerknop en bij Groepen. Pas het ook in Guestplan aan als het verandert.
- **`vacature.open`**: `true` zet de vacature uit `src/pages/werken-bij.mjs` op de site, met links in de voet en op Over ons. Bij `false` zegt `/werken-bij/` dat er geen vacatures zijn (niet in Google).
- **`juridisch`** staat in de voet van elke pagina, in de privacyverklaring en in Google.

## Openingstijden — via het beheer op `/beheer/`

Openingstijden en feestdagen pas je aan in het beheer (zie `14-beheer.md`). Het bestand `data/openingstijden.json` hieronder is alleen de terugval en wordt gebruikt voor lokale bouw en tests; een wijziging daarin verandert de live site niet.

```json
"zaak":   { "ma": ["12:00", "23:00"], "vr": ["10:00", "00:00"], … },
"keuken": { "ma": ["12:00", "20:00"], … }
```
- Gesloten op een dag: zet `null` in plaats van de tijden.
- **Afwijkende dag** (feestdag, sluiting): voeg een blok toe onder `afwijkend` en zet `"actief": true`:
```json
{ "datum": "2026-12-31", "zaak": ["10:00", "18:00"], "keuken": null, "label": "Oudejaarsdag", "actief": true }
```
De tijden verschijnen automatisch in de kop, de voet, op de contactpagina, in ‘Nu open’ en in Google (structured data).

## Menukaart — via het beheer op `/beheer/`

Gerechten, prijzen, volgorde en teksten pas je aan in het beheer (zie `14-beheer.md`). In `data/menukaart.json` staan nog de indeling (groepen, kaarten, vormgeving), ‘Aan de bar’, de allergenenmelding en de pdf; de gerechten daarin zijn de terugval en worden gebruikt voor lokale bouw en tests.

Elk gerecht:
```json
{ "naam": "Limburgs zuurvlees", "omschrijving": "Zacht gegaard stoofvlees …", "prijs": 22.5, "favoriet": true, "streek": true, "veg": "V" }
```
- **Prijs** als getal met een **punt**: `22.5` wordt “22,50” en `15` wordt “15,-”.
- Twee prijzen: `"prijzen": [{ "label": "normaal", "prijs": 17.5 }, { "label": "klein", "prijs": 15.5 }]`.
- Toeslag op het lunchplankje: `"toeslag": 0.5`.
- `"veg": "V"` = vegetarisch, `"V*"` = vegetarisch mogelijk; `"favoriet": true` = hartje; `"streek": true` = pin (lokaal recept); `"tip": "Onze wijntip: …"`.
- Gerecht weghalen: verwijder het blok tussen `{ }` (let op de komma ervóór of erachter).
- Werk ook `"bijgewerkt"` bij (datum).

**Drankenkaart** (`data/drankenkaart.json`, live uit het beheer): dezelfde opbouw als de menukaart. Daar hoort ook **Uitgelicht van de bar** bij (`"uitgelicht"` → `"items"`, nu: ube latte): een drankje met foto en verhaal. De link is `/drankenkaart/#ube-latte`; `/menukaart/#ube-latte` brengt je daar vanzelf heen.
- `"prijs"` mag `null` blijven zolang die niet bevestigd is; met een getal (bijv. `4.5`) verschijnt “€ 4,50” naast de titel.
- `"afbeelding"` is een sleutel uit `data/afbeeldingen.json` (zie Foto’s).

**Bierkaart:** komt uit Untappd, zie `03-untappd-integratie.md`. In het beheer van de site hoeft niemand iets te doen.

**Zoeken op de drie kaarten** (`js/lib/menu-zoek.js`). Gasten typen vaak een ander woord dan er op de kaart staat. Vindt iemand iets niet, zet het woord er dan bij, met een regel in `tests/unit/menu-zoek.test.mjs`:

- `OOK`: een ander woord voor hetzelfde. ‘Zoervleis’ vindt zuurvlees, ‘kwadrupel’ vindt quadrupel.
- `BIJ_ONDERDEEL`: woorden bij een heel onderdeel. ‘Kinderen’ geeft het kopje Voor de kids.
- `VULLING`: woorden die niets zeggen, zoals ‘een glas’. Op elke kaart horen daar ook de eigen woorden bij: ‘bier’ telt niet mee op de bierkaart, wel op de drankenkaart.
- `VERTAAL`: gewone Duitse en Engelse woorden. ‘Suppe’ vindt de soepen, ‘red wine’ de rode wijn.
- `ALLERGIE`: bij deze woorden zegt de kaart dat het zoekvak niet naar allergenen kijkt. Zet daar nooit zomaar een woord uit.
- ‘Zwaar’ (vanaf 8%), ‘donker’ en ‘fruitig’ hangen aan het bier zelf: `zoekwoorden` in `js/lib/bier-regels.js`.

**Allergenen:** pas tonen als de keuken ze heeft gecontroleerd.
1. Laat de keuken `docs/allergenen-controlelijst.csv` invullen (een `x` per allergeen, plus naam en datum).
2. `node scripts/allergenen-import.mjs` controleert de lijst.
3. `node scripts/allergenen-import.mjs --publiceer` zet de allergenen in de menukaart. De site toont daarna per gerecht “Bevat: …”.

> Sinds de menukaart uit het beheer komt (24-12-2026) schrijft deze import alleen naar `data/menukaart.json`. Voor de live site moeten de allergenen ook in de database komen. Dat bouwen we zodra de keuken de lijst heeft ingevuld.

## Evenementen — via het beheer op `/beheer/`

**Evenementen zet je voortaan in het beheer**, niet meer in dit bestand: log in op `/beheer/` (nu https://jelger1.github.io/de-wieetsjaf/beheer/, na de livegang https://www.wieetsjaf.nl/beheer/). Daar kunnen het team en jij evenementen toevoegen, aanpassen, kopiëren en verwijderen, met een voorbeeld ernaast en uitleg bij elk vakje. Binnen ongeveer 10 minuten staat het op de site. Alles over inloggen, collega's uitnodigen en hoe het technisch werkt staat in [`14-beheer.md`](14-beheer.md).

De online site haalt de evenementen uit het beheer. Het lijstje `evenementen` in `data/agenda.json` gebruikt de site alleen voor de lokale preview en de tests. **Beermonday** pas je ook aan in het beheer. Alleen de **video's** staan nog in `data/agenda.json`.

De velden hieronder zijn dezelfde als in het beheerformulier. Ter naslag, voor wie lokaal test: kopieer een bestaand blok onder `evenementen` en pas het aan. (De `//`-uitleg hieronder is alleen ter verduidelijking: JSON kent geen commentaar, dus neem die niet over.)
```json
{
  "id": "whisky-proeverij-2027",            // wordt de URL: /agenda/whisky-proeverij-2027/
  "titel": "Whiskyproeverij in De Kluis",
  "start": "2027-02-10T19:30",              // of alleen de datum: "2027-02-10"
  "eind":  "2027-02-10T22:00",
  "datumTekst": "Woensdag 10 februari 2027, 19.30 uur",
  "kort": "Eén zin voor in de lijst.",
  "omschrijving": "Een paar zinnen voor de eigen pagina.",
  "prijs": "€ 35 p.p.", "prijsWaarde": 35,
  "reserveren": { "verplicht": true, "via": "guestplan", "guestplanService": "CODE-UIT-GUESTPLAN" },
  "afbeelding": "wijnen",                    // sleutel uit data/afbeeldingen.json
  "bevestigd": true                          // alleen dan krijgt Google het evenement te zien
}
```
- Voorbije evenementen verdwijnen vanzelf (ook als de site een paar dagen niet opnieuw is gebouwd).
- **Uitverkocht?** Zet `"uitverkocht": true` in het blok. De reserveerknop verdwijnt overal (agenda, homepage, eigen pagina) en er staat ‘Uitverkocht’. Google krijgt dat ook door. Bij een evenement met meerdere diensten (zoals zaterdag en zondag) kan het ook per dienst: zet dan `"uitverkocht": true` bij die ene dienst in `diensten`.
- Een **High Wine** krijgt `"reeks": "high-wine"`. Dan staat hij ook groot op `/high-wine/` (met Google-evenementgegevens als `bevestigd: true`). Zonder geplande editie toont die pagina dat de datum nog volgt.

### Beermonday — `data/agenda.json` → `terugkerend`

> **Op de online site telt het beheer** ([docs/14](14-beheer.md)). Onderstaande velden gebruikt de site alleen nog voor de lokale preview en de tests; de video’s en de regel (elke eerste maandag) blijven wel gelden.

| Wat je wilt | Wat je doet |
|---|---|
| Brouwerij of thema bekendmaken | `"brouwerijPerDatum": { "2027-01-04": "Brouwerij Rolduc" }` |
| Een editie laten vervallen | Datum in `"uitzonderingen": ["2027-04-05"]` |
| Een editie verplaatsen (bijv. naar tweede paasdag) | Oude datum in `uitzonderingen`, nieuwe in `"extraData": ["2027-03-29"]` |
| Beermonday (tijdelijk) helemaal van de site | `"actief": false` |
| Andere aanvangstijd | `"tijd": "19:30"` |

De site rekent de eerstvolgende editie zelf uit, bij de bouw én in de browser van de bezoeker (tijdzone Kerkrade). Ook als de site een maand niet opnieuw is gebouwd, staat de juiste datum er dus. Op de dag zelf blijft die editie staan.

## Menukaart als pdf

**Staat uit sinds 25-12-2026.** Op de papieren kaart (oktober 2026) spreken de allergenentekens elkaar bij een paar gerechten tegen, zie punt 35 in `10-openstaande-punten.md`. Een gast met een allergie kan daarop vertrouwen, dus de pdf komt pas terug als de keuken hem heeft nagekeken.

Printen kan altijd, met ‘Deze kaart printen’ op `/menukaart/`: de actuele kaart uit het beheer in twee kolommen, met de tekst over allergenen eronder (nu 3 vellen A4: lunch, diner, en borrel, kids en desserts). De printregels staan onderaan `css/pages/menukaart.css` in `@media print`.

Terugzetten: zet de nieuwe pdf in `assets/downloads/` en vul in `data/menukaart.json` → `pdf` het pad (`pad`), de versie en de grootte in. De link ‘De papieren kaart als pdf’ staat dan vanzelf weer op `/menukaart/`. Zolang `pad` leeg is, komt ook het bestand zelf niet op de site; het oude adres gaat naar de menukaart. Let op: de pdf is een momentopname. De tekstversie op de site (uit `menukaart.json`) is leidend; werk beide tegelijk bij.

## Seizoensconcepten en arrangementen — `data/arrangementen.json`

> **Op de online site telt het beheer** ([docs/14](14-beheer.md)). Onderstaande velden gebruikt de site alleen nog voor de lokale preview en de tests; `kop`, `held` en `afbeeldingen` van de gondelpagina blijven wel gelden.

- `actief: false` haalt een arrangement van de site; `tot: "2027-01-21"` laat het na die datum automatisch verdwijnen.
- `uitgelicht: true`: het arrangement staat groot op de homepage (één tegelijk).
- `afbeeldingen`: de eerste foto staat op de homepage en in het overzicht op `/arrangementen/`. Kies daarvoor een liggende foto: op de telefoon toont de site hem in 4:3. Bij de gondels is dat `gondel-proost`.
- `archiveren: true`: de pagina blijft bestaan met de melding “niet te boeken” (zonder indexering); `false`: de pagina verdwijnt.
- Guestplan-services staan onder `reserveren` (`guestplanService` of een lijst `diensten`).

## Bedrijfsgegevens — `data/site.json`

Naam, adres, telefoon, e-mail, social media, en (nog in te vullen) **statutaire naam, KvK-nummer en btw-id**. Eén keer aanpassen geldt overal: kop, voet, contact, structured data.

## Foto’s — `data/afbeeldingen.json` + `npm run images`

1. Zet de originele foto in de hoofdmap `Dé Wieëtsjaf` (of in `assets/originals/`).
2. Voeg een regel toe met een sleutel, het bronpad, een **beschrijvende alt-tekst** en de breedtes, bijvoorbeeld `[480, 800, 1200]`.
3. Draai `npm run images` (Python + Pillow): dat maakt AVIF- en WebP-versies. Originelen blijven onaangetast.
4. Gebruik de sleutel in een pagina of in `agenda.json`.

**Foto’s groter laten bekijken.** Gebruik `fotoLink('sleutel', …)` in plaats van `picture('sleutel', …)`. Meer is niet nodig: de paginaschil (`src/templates/layout.mjs`) ziet dat en zet de kijker en het script erbij. Alle foto’s van een pagina vormen samen één reeks waar je doorheen bladert. Voorbeeld: `src/pages/de-kluis.mjs`.

**Naam van de maker.** `makerLink({ naam, url })` zet de naam neer met een klein logo ervoor. Een nieuw logo: SVG in `assets/brand/` en een regel in `MAKER_LOGOS` (`src/templates/componenten.mjs`). Nu alleen Filmerij, op De Kluis, De zaal, de walk-in fridge en Beermonday.

## Video's — `assets/video/` + `data/agenda.json` → `videos`

De Beermonday-pagina toont video's van eerdere edities. De pagina blijft snel, omdat er vóór een klik alleen een klein voorplaatje laadt (7–32 kB). Pas na een klik op het voorplaatje haalt de browser de video op en speelt hem af. Er zijn geen externe spelers (YouTube, Vimeo) en dus geen trackers of cookiemelding nodig.

De speler is eigen werk in de huisstijl (`js/modules/video.js`, sjabloon in `src/pages/agenda.mjs`, opmaak in `css/pages/paginas.css`). Hij heeft knoppen voor afspelen/pauzeren, geluid en volledig scherm, en een tijdlijn waarop goud het gespeelde deel is en licht crème wat al geladen is. Klik op het beeld om af te spelen of te pauzeren; met de muis opent een dubbelklik volledig scherm. Toetsen: spatie of K (afspelen/pauzeren), M (geluid), F (volledig scherm), pijltjes (5 seconden terug of vooruit). Tijdens het afspelen verdwijnt de balk na een paar seconden. Bij bewegen, tikken of een toets komt hij terug.

1. Zet het origineel in `Dé Wieëtsjaf/videos/beermonday/` en een still (het voorplaatje) met dezelfde naam als `.jpg` ernaast.
2. Maak een webversie (720p, H.264, met *faststart*, zodat hij al speelt terwijl hij nog laadt). Met ffmpeg:

   ```
   ffmpeg -i origineel.mp4 -vf "scale=-2:720:flags=lanczos" -c:v libx264 -preset slow -crf 27 -profile:v high -level 4.0 -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 96k -ac 2 assets/video/beermonday-naam.mp4
   ```

   Een video van 40–50 seconden wordt zo 6–9 MB. Cloudflare Pages accepteert maximaal 25 MB per bestand.
3. Voeg de still toe in `data/afbeeldingen.json` (sleutel `bm-video-naam`, breedtes `[480, 960]`) en draai `npm run images`.
4. Voeg een regel toe in `data/agenda.json` → Beermonday → `videos` (nieuwste bovenaan): `titel`, `datum` (of `null`), `bestand`, `poster`, `duur` in seconden, `ondertiteld` en `maker` (naam en website van wie de video maakte, nu `Filmerij`, https://filmerij.nl/). Hebben alle video's dezelfde maker, dan staat er één regel onder het overzicht ("Video's gemaakt door Filmerij"). Anders staat de maker bij elke video. De maker komt ook in `humans.txt`.
5. **Een video vervangen? Geef het nieuwe bestand een nieuwe naam** (bijvoorbeeld `-v2`). Bestanden in `assets/` worden een jaar in de browser bewaard, dus onder dezelfde naam ziet een terugkerende bezoeker nog de oude video.

### 360°-foto's (rondkijken)

Op /de-kluis/, /walk-in-fridge/ en /de-zaal/ staat een gewone foto met de knop "Kijk rond". Pas na een klik laadt de kijker: eerst een klein bestand (± 20–60 kB), dan alleen de kanten die in beeld zijn. Er is geen Google Maps of ander extern programma voor nodig.

1. Zet de originele panoramafoto (dubbel zo breed als hoog, bijvoorbeeld 11904 × 5952) in de map `360-foto's Filmerij` naast deze website. Die map gaat niet naar GitHub.
2. Voeg een standpunt toe in `data/rondkijken.json`: `id`, `naam` (staat op de knop), `bron`, en met `draai` en `hoogte` waar je bij het openen naar kijkt.
3. Draai `python scripts/rondkijken.py` en daarna `npm run images`. Het eerste standpunt van een plek wordt ook de gewone foto op de pagina.
4. Andere foto of andere draai voor een bestaande plek? Draai dan `python scripts/afbeeldingen.py --alles`, anders blijft de oude gewone foto staan.

Je kunt niet recht naar beneden kijken: daar staat in elke foto het statief met het logo van de maker. De gps-gegevens uit de camera gaan niet mee naar de website.

### Video bovenaan de gondelpagina

Bovenaan `/arrangementen/alpine-gondel-dining/` loopt de bewerkte Instagram-reel als stille loop, zonder knoppen. Hij staat over een foto heen (`held.afbeelding` in `data/arrangementen.json`, nu `gondel-held`).
- De video start pas als de pagina helemaal geladen is. Daardoor blijven de foto, de titel en de knoppen even snel als zonder video.
- Wie op de telefoon of computer ‘minder beweging’ of databesparing aan heeft staan, ziet alleen de foto. Zonder JavaScript ook.
- Buiten beeld pauzeert de video.
- Bestanden: `assets/video/gondel-held.webm` (AV1, ± 1,8 MB) en `gondel-held.mp4` (H.264, ± 2,1 MB, voor oudere iPhones). Beide zijn 720×900 en ± 16 seconden.
- Opmaak: `css/pages/paginas.css`. Script: `js/modules/held-video.js`.

Andere video erin zetten:
1. Pas het pad naar de bron aan in `scripts/gondel-held-video.py` en draai `python scripts/gondel-held-video.py`.
   - Het script snijdt een 4:5-uitsnede uit het midden van een staande video.
   - Op telefoons toont de site daar weer het vierkante midden van. Zorg dus dat in elk shot de gondel en het eten in het midden staan.
2. Gebruik een nieuwe naam (zie punt 5 hierboven): hernoem de uitvoer en zet die naam bij `held.video` in `data/arrangementen.json`.
3. Weg met de video? Haal `video` weg bij `held`. Dan staat er alleen de foto.

Let op bij nieuwe video's:
- **Ondertitels.** Wordt er gesproken? Zet dan ondertitels in beeld, want veel mensen kijken zonder geluid en het is beter voor de toegankelijkheid.
- **Alcoholreclame (Reclamecode voor Alcoholhoudende dranken).** Mensen die in beeld drinken of met bier poseren moeten er duidelijk ouder dan 25 uitzien.

## Teksten van pagina’s

Staan in `src/pages/*.mjs` (HTML in JavaScript-templates). Juridische teksten staan in `data/teksten/` (Markdown en JSON). Zoek de zin op en pas hem aan; houd de `${…}`-delen intact.

**Lange woorden in grote koppen.** De koppen zijn groot. Een lang samengesteld woord past dan op een smalle telefoon niet op één regel. Zet in de titel van de paginakop een zacht afbreekstreepje op de logische plek, bijvoorbeeld `loyalty&shy;programma`. Het streepje is alleen te zien als het woord echt moet afbreken, en dan als ‘LOYALTY-’ / ‘PROGRAMMA’. Een titel met een woord van 13 letters of meer krijgt vanzelf een bredere kop. `npm test` controleert op elke pagina, van 320 tot 1440 px breed, dat nergens een woord midden in het woord wordt afgebroken.

## Nieuwe pagina toevoegen

1. Kopieer bijvoorbeeld `src/pages/cadeaukaart.mjs` naar `src/pages/mijn-pagina.mjs` → URL `/mijn-pagina/`.
2. Pas titel, omschrijving en inhoud aan.
3. Wil je hem in het hoofdmenu? Voeg hem toe in de functie `navigatie()` in `src/templates/layout.mjs`; met `sub: […]` krijgt een onderdeel een lijstje eronder.
4. De sitemap past zich vanzelf aan.

## Huisstijl

Kleuren, lettertypes, ruimtes en vormen staan op één plek: `css/tokens.css`. Pas daar een kleur aan en hij verandert overal.

Het **NIX18-logo** is het officiële bestand, omgezet naar SVG en strak bijgesneden: `assets/brand/nix18-wit.svg` (op donkergroen, in de voet), `nix18-grijs.svg` (op licht, naast de slogan op de bierkaart en bij de walk-in fridge) en `nix18-kleur.svg` (oranje/geel, nu niet gebruikt). Verander de kleuren of verhoudingen niet; zet het altijd naast ‘Geniet, maar drink met mate.’

## Aanvragen: De Kluis, de zaal en groepen

De formulieren op `/de-kluis/#aanvragen`, `/de-zaal/#aanvragen` en `/groepen/#aanvragen` versturen via de site zelf; de bezoeker hoeft geen mailprogramma te openen.

- **Wat er gebeurt:** de browser stuurt de aanvraag naar de Supabase-functie `aanvraag` (`supabase/functions/aanvraag/index.ts`; het adres staat in `data/integraties.json` → `aanvraag.endpoint`). Die controleert de invoer (`api/lib/aanvraag.mjs`) en verstuurt via **Resend** twee mails: de aanvraag naar de zaak (antwoorden gaat direct naar de gast) en een bevestiging naar de gast (‘aanvraag ontvangen, nog geen definitieve reservering’). De vrije tekst van de gast komt niet in de bevestiging.
- **Keuzes bij ‘Waarvoor?’, het maximum aantal personen (De Kluis: 25) en de knoptekst** staan in `api/lib/aanvraag.mjs` → `SOORTEN`. Na een wijziging daar: `node scripts/beheer/installeer.mjs` draaien, want de functie gebruikt een kopie van dat bestand.
- **Spam:** een verborgen veld en een minimale invultijd; maximaal 5 aanvragen per IP-adres per 10 minuten, alleen vanaf de eigen site (github.io-preview, de testomgeving wieetsjaf.pages.dev en wieetsjaf.nl), en hooguit 30 aanvragen per uur in totaal (tabel `aanvraag_teller`, alleen tijdstippen). Daarboven valt het formulier terug op kopiëren/mailen. Komt er toch veel spam, dan kan Cloudflare Turnstile erbij.
- **Meldingen bij de velden** (‘Kies een datum.’) staan in `src/templates/aanvraag.mjs` als `data-leeg`, `data-ongeldig` en `data-te-veel`. De server geeft bij zijn eigen controle dezelfde soort zinnen terug; die komen ook bij het veld te staan.
- **Lukt versturen niet** (storing of te druk), dan toont het formulier de aanvraag kant-en-klaar om te kopiëren of te mailen, met het telefoonnummer.
- **Instellingen (geheimen van de Supabase-functie, nooit in de code):** `node scripts/beheer/installeer.mjs` zet ze, samen met de functie zelf.
  - `RESEND_API_KEY`: dezelfde sleutel als de nieuwsbrief (uit `../nieuwsbrief/.env`);
  - `AANVRAAG_NAAR`: ontvanger. Komt uit `.env` in de websitemap; **tot de livegang jelger.sieler1@gmail.com**, daarna die regel weghalen (dan wordt het info@wieetsjaf.nl) en de installer opnieuw draaien;
  - `AANVRAAG_AFZENDER` (optioneel): standaard `Dé Wieëtsjaf <aanvraag@wieetsjaf.nl>`;
  - `AANVRAAG_HERKOMST` (optioneel): sites die mogen versturen, standaard de github.io-preview, wieetsjaf.pages.dev en (www.)wieetsjaf.nl.
- **Lokaal testen:** `npm run dev` stuurt het formulier naar de eigen dev-server en verstuurt niets; de opgestelde mails komen als html in `.cache/aanvragen/`. Echt versturen kan lokaal alleen met `AANVRAAG_ECHT=1` plus een sleutel, en alleen naar een testadres.

## Meten

`js/modules/meten.js` zet gebeurtenissen klaar voor een meettool. Zelf verstuurt het niets; de Meta Pixel (na toestemming) zet ze om, zie ‘Meta Pixel’. Komt er na toestemming Google Tag Manager of iets vergelijkbaars dat `window.dataLayer` aanmaakt, dan komen deze gebeurtenissen vanzelf binnen als `event: 'wieetsjaf_meting'` met een `actie`:

| actie | Wanneer |
|---|---|
| `reserveer_klik` | Klik op een reserveerknop (met `bron`, bijv. `home-held`, `actiebalk`, en `dienst` bij arrangementen) |
| `reserveer_venster_open` | Het Guestplan-venster is echt geopend |
| `reservering_afgerond` | De gast heeft in de Guestplan-widget een reservering afgerond (event `guestplan:booking-created` van Guestplan), met `dienst`, `personen` en bij een aanbetaling `bedrag` en `valuta`. Geen naam, contactgegevens, datum of tijd |
| `reserveer_terugval` | Het venster opende niet; de bezoeker ging naar de Guestplan-pagina |
| `bel_klik`, `mail_klik`, `route_klik` | Klik op telefoonnummer, e-mailadres of routelink |
| `kaart_bekeken`, `kaart_klik` | Menukaart- of bierkaartpagina geopend / link ernaartoe |
| `menukaart_pdf`, `bierkaart_embed` | Pdf gedownload / Untappd-kaart geladen |
| `nieuwsbrief_aanmelding`, `nieuwsbrief_aanmelding_mislukt` | Aanmeldformulier nieuwsbrief verstuurd (de bevestigingsmail is onderweg) / lukte niet (met `status`) |
| `kluis_interesse` | Klik op ‘Vraag De Kluis aan’ |
| `aanvraag_verstuurd`, `aanvraag_terugval` | Aanvraag (De Kluis, de zaal of een groep) is verstuurd, met soort en aantal / versturen lukte niet, de gast kreeg de mailknop |
| `video_start` | Een video is gestart |
| `rondkijken_start`, `rondkijken_stand`, `rondkijken_stip` | Een 360°-foto is geopend (`plek`), er is een andere plek gekozen (`stand`), of er is een verhaal gelezen (`stip`) |
| `prins_gezocht`, `doorgestuurd` | Gezocht op de prinsenmuur (`uitkomst`; de zoekvraag zelf wordt niet bewaard) / op 'Stuur door' getikt (`wat`) |
| `arrangement_interesse` | Klik naar een arrangement, High Wine of Beermonday |

**Let op:** een klik op reserveren is géén reservering. Een afgeronde reservering komt alleen binnen als de gast in de widget op de site reserveert, niet via de losse Guestplan-pagina (bijvoorbeeld als het venster niet opende) of telefonisch.

### Bezoekcijfers (Cloudflare Web Analytics)
Sinds 24-12-2026 aan op www.wieetsjaf.nl: paginaweergaven, bezoeken, verwijzende sites, landen, apparaten en laadtijden. Zonder cookies en zonder opslag in de browser, dus ook van bezoekers die de cookies weigeren. Bekijken: https://dash.cloudflare.com/?to=/:account/web-analytics (account van JelgersDesign). Instellen: `data/integraties.json` → `bezoekcijfers`; code: `js/modules/bezoekcijfers.js`. Bezoekers met een adblocker tellen niet mee. De nieuwsbriefpagina’s achter een persoonlijke link en het beheer meten we niet.

### Herkomst van reserveringen
`js/modules/herkomst.js` onthoudt tijdens het bezoek (sessieopslag, weg bij het sluiten van het tabblad) via welke link iemand binnenkwam. Bij een reservering gaat die naam als `referral` mee naar Guestplan. Je ziet hem daar in het rapport Reserveringen, bij ‘Reserveringen per bron’ en ‘Gasten per bron’.

| Link of verwijzing | Naam in Guestplan |
|---|---|
| `utm_source=ig&utm_medium=paid&utm_campaign=gondel` | `instagram-advertentie-gondel` |
| `utm_source=nieuwsbrief&utm_medium=email&utm_campaign=2026-12-gondel-bites` | `nieuwsbrief-2026-12-gondel-bites` |
| Link in de Instagram-bio (Instagram voegt zelf `utm_source=ig` toe) | `website-via-instagram` |
| Alleen `fbclid` (gewone post of advertentie zonder codes) | `website-via-instagram`, `website-via-facebook` of `website-via-facebook-of-instagram` |
| Google, Bing, Tripadvisor en andere sites | `website-via-google`, `website-via-bing`, `website-via-tripadvisor` of `website-via-` met het domein |
| Rechtstreeks, of herkomst onbekend | `website` |

Twee namen zijn van Guestplan zelf en kunnen wij niet veranderen: `online` (geboekt op een Guestplan-pagina zonder bronnaam, dus via een losse link buiten de site) en `user` (door het personeel ingevoerd).

**Oude namen:** van 24 tot en met 27 december 2026 stonden de sitenamen er nog zonder `website-via-` in: `google` en `bing`. Wie toen rechtstreeks naar de site kwam, telt mee bij `online`, net als alles van vóór 24 december. Die reserveringen houden hun oude naam.

**Meta-advertenties:** laat ze naar een pagina op www.wieetsjaf.nl gaan (niet rechtstreeks naar Guestplan) en vul bij *URL-parameters* in: `utm_source={{site_source_name}}&utm_medium=paid&utm_campaign=gondel` (het laatste deel zelf kiezen). Zonder die codes is een advertentie niet van een gewone post te onderscheiden.

## Redirects en verlopen pagina’s

Als een arrangement of evenement verloopt, wordt de pagina niet meer gebouwd. Wijst een redirect daarheen, dan stuurt de bouw hem automatisch door naar de bovenliggende pagina (bijv. `/arrangementen/`) en meldt dat als waarschuwing. Een redirect vanaf een pad dat weer een echte pagina is (zoals `/walk-in-fridge/`), vervalt vanzelf.

**Nieuwe berichten op de oude site** (zolang die nog live staat): haal de actuele `https://www.wieetsjaf.nl/post-sitemap.xml` op, zet die in `docs/bronnen/oude-post-sitemap.xml` en draai `node scripts/redirects-berichten.mjs`. Het script deelt nieuwe berichten op trefwoord in. Past dat niet (bijv. een drankje dat bij de agenda uitkomt), zet dan een eigen regel in `data/redirects.json`; die gaat voor. Laatst bijgewerkt: 14-12-2026 (299 berichten).

## Nieuwsbrief, cadeaukaart, tracking

- Nieuwsbrief aanmelden: staat aan (`site.json` → `nieuwsbrief.aanmelden`). Er is één formulier, onder de agenda (`/agenda/#nieuwsbrief`), met een link ‘Nieuwsbrief’ in de voet. Zie hieronder.
- Cadeaukaart: vul `site.json` → `cadeaukaart.shopUrl`. De knop ‘Bestel een cadeaukaart’ verschijnt dan.
- Tracking: de Meta Pixel staat aan (met de cookiemelding), zie hieronder. Een ander script: het script toevoegen met `type="text/plain" data-consent="marketing" data-src="…"`. Pas de privacy- en cookiepagina aan.

### Meta Pixel (aan sinds 17-12-2026)

De pixel is ‘Pixel van De Wieetsjaf’ (ID 201717983500126) uit het advertentieaccount De Wieetsjaf. Hij had op 16-12-2026 nog nooit iets ontvangen. Sinds 17-12-2026 staat hij aan, met de cookiemelding, ook op de testsite wieetsjaf.pages.dev: zo kunnen advertenties al naar de nieuwe pagina’s linken (zoals de gondelpagina) voordat de nieuwe site live is.

**Aan- en uitzetten:** zet in `data/integraties.json` zowel `metaPixel.actief` als `consent.actief` op `true`. Zonder cookiemelding weigert de bouw de pixel. Daarna gebeurt dit vanzelf:
- Elke pagina krijgt de cookiemelding met alleen de keuze ‘Marketing’ (statistieken staan op `inGebruik: false`).
- `js/meta-pixel.js` staat geblokkeerd in de pagina en laadt pas na toestemming.
- De beveiligingsheader laat `connect.facebook.net` en `www.facebook.com` dan toe (alleen als de pixel aan staat).
- De privacyverklaring en de cookiepagina tonen de tekst over de pixel. De stukken staan in `privacy.md` tussen `<!-- als metaPixel -->` en `<!-- /als -->`, en in `cookies.json` (`alleenMetPixel`).
- **De pixel werkt alleen op `metaPixel.domeinen`** (nu www.wieetsjaf.nl en wieetsjaf.pages.dev). Op de GitHub-preview en lokaal zie je wel de melding, maar gaat er niets naar Meta. Bij de livegang wieetsjaf.pages.dev uit de lijst halen (docs/15, stap 4), zodat alleen de echte site meetelt.

**Wat Meta krijgt** (na toestemming, zonder namen, mailadressen of telefoonnummers; automatische metingen door Meta staan uit):

| Gebeurtenis bij Meta | Wanneer |
|---|---|
| PageView | Elke pagina, één keer. Een sprong binnen de pagina (Lunch, Diner) telt niet mee: `fbq.disablePushState` in `js/meta-pixel.js` |
| ViewContent (menukaart, bierkaart) | Menukaart- of bierkaartpagina |
| Contact (bellen, mailen) | Klik op telefoonnummer of e-mailadres |
| FindLocation | Klik op de routelink |
| Lead (kluis of groep) | Aanvraag verstuurd |
| CompleteRegistration (nieuwsbrief) | Aanmelding voor de nieuwsbrief verstuurd |
| InitiateCheckout (reservering) | Klik op een reserveerknop; `content_name` is de knop (`bron`), `content_ids` de Guestplan-dienst bij arrangementen |
| ReserveringGeopend (eigen) | Het Guestplan-venster is echt geopend |
| Schedule (reservering) | Reservering afgerond in de Guestplan-widget; `content_name` is de dienst, plus `personen`, en bij een aanbetaling `value` en `currency` (de aanbetaling, niet de hele rekening) |
| ArrangementBekeken (eigen) | Klik naar een arrangement, High Wine of Beermonday |

Sturen in advertenties: kies als conversie **Schedule** (echte reserveringen). Komen er in het begin te weinig binnen om op te sturen, kies dan **InitiateCheckout** (klik op reserveren). Voor alleen de gondel: een *aangepaste conversie* op Schedule met `content_name` bevat ‘Gondel’. Schedule komt van het event dat de Guestplan-widget zelf geeft (https://docs.guestplan.com/#/analytics, gecontroleerd in hun widgetcode op 17-12-2026); een echte testreservering is nog niet gedaan.

**In Meta Events Manager (eenmalig):**
- Bij Instellingen → *Verkeersmachtigingen*: een lijst met toegestane domeinen (wieetsjaf.nl, en tot de livegang ook wieetsjaf.pages.dev), zodat niemand anders de pixel kan vervuilen.
- *Automatische geavanceerde matching* uit laten: de site stuurt bewust geen persoonsgegevens.
- Testen kan met *Gebeurtenissen testen* en de Meta Pixel Helper, op wieetsjaf.pages.dev (en na de livegang op www.wieetsjaf.nl). Geautomatiseerde testbrowsers (Playwright) negeert Meta.

**Na het aanzetten:** meet de cookies opnieuw (`node tests/meet-cookies.mjs`) en zet de datum in `cookies.json`. Laat de eigenaar de tekst in de privacyverklaring controleren (de punten tussen [vierkante haken]).

**Getest (16-12-2026):** lokaal met het echte fbevents.js. De verzoeken naar Meta werden lokaal afgevangen, er kwam niets bij Meta binnen. Resultaat:
- vóór toestemming niets;
- na accepteren PageView en ViewContent, met de cookie _fbp;
- na een klik op Reserveren ReserveerKlik en ReserveringGeopend (sinds 17-12-2026 heet de klik InitiateCheckout);
- na intrekken is de cookie weg en stopt de pixel;
- geen meldingen van de beveiligingsheader (CSP).

Opnieuw gemeten op 26-12-2026, op dezelfde manier: het geboortejaar of de naam die iemand bij de stadsprinsen intypt, gaat niet naar Meta, want het komt nergens in het adres te staan (`js/modules/prinsen.js`).

Vaste test: `tests/e2e/meta-pixel.spec.mjs` (ook met een nagebootst Guestplan-event voor een afgeronde reservering).

### Aanmelden voor de nieuwsbrief (dubbele bevestiging)

1. De bezoeker vult zijn e-mailadres in (voornaam mag, voor de aanhef). Het formulier post naar de Supabase-functie `nieuwsbrief-aanmelden` (`supabase/functions/nieuwsbrief-aanmelden`, controle en mail in `api/lib/nieuwsbrief.mjs`).
2. De functie legt de aanmelding vast in `nieuwsbrief_aanmeldingen` (status ‘wacht’, alleen een hash van de code) en stuurt via Resend een mail van nieuwsbrief@wieetsjaf.nl met een link naar `/nieuwsbrief/bevestigen/?a=<code>`. De link werkt 3 dagen.
3. Op die pagina klikt de bezoeker op ‘Ja, meld me aan’ (een knop, omdat virusscanners links in mails automatisch openen). Pas dan komt het adres in `nieuwsbrief_contacten` met status ‘actief’ en bron ‘website’, en krijgt het de volgende campagne. Daarna volgt `/nieuwsbrief/welkom/`; een verlopen of kapotte link gaat naar `/nieuwsbrief/verlopen/`.

- **Stond het adres er al?** Actief: er verandert niets. Afgemeld (of een bounce of spammelding): weer actief, want de bevestiging is nieuwe toestemming; de oude toestemmingstekst blijft bewaard.
- **Het formulier zegt altijd ‘Check je mail’**, ook als het adres al op de lijst staat. Zo kan niemand via de site uitzoeken wie er op de lijst staat.
- **Remmen:** per IP-adres 5 keer per 10 minuten (alleen in het werkgeheugen), per e-mailadres hooguit één mail per 10 minuten en 3 per dag, voor de hele site hooguit 60 mails per uur. Plus een verborgen veld en een minimale invultijd tegen robots.
- **Opruimen:** onbevestigde aanmeldingen verdwijnen 30 dagen nadat de link is verlopen. Bevestigde aanmeldingen blijven als bewijs van toestemming (adres en tijdstippen, geen IP-adres).
- **Plaatsen of wijzigen:** `node scripts/beheer/installeer.mjs` (tabel, functie). De functie gebruikt de geheimen van de nieuwsbrief: `NIEUWSBRIEF_DB_KEY`, `RESEND_API_KEY` en `NIEUWSBRIEF_PAGINA_URL` (die zet `../nieuwsbrief/scripts/functies-plaatsen.mjs`). Bij de livegang verandert die laatste naar www.wieetsjaf.nl (zie `nieuwsbrief/LEESMIJ.md`); daarmee wijzen nieuwe bevestigingslinks vanzelf naar de echte site.
- **Lokaal testen:** `npm run dev` verstuurt niets en slaat niets op; de bevestigingsmail komt als html in `.cache/nieuwsbrief/` en elke geldige code geeft lokaal ‘welkom’.
- **Aanmeldingen bekijken:** in Supabase → Table Editor → `nieuwsbrief_aanmeldingen` (of `nieuwsbrief_contacten` met bron ‘website’).

### Popup voor de nieuwsbrief

Een kaart onderin beeld met hetzelfde formulier, alleen het e-mailadres. De pagina blijft gewoon bruikbaar. Aan of uit: `data/site.json` → `nieuwsbrief.popup`.

- **Wanneer:** na 20 seconden op de eerste pagina van een bezoek, op een volgende pagina na 8 seconden. De tijd telt pas na de cookiekeuze en alleen als de pagina in beeld is.
- **Wacht** zolang iemand typt, het menu, een foto of een 360°-foto open heeft, of de telefoon gekanteld houdt. Wie op Reserveer klikt, krijgt hem op die pagina niet meer.
- **Eén keer:** gezien of weggeklikt is 60 dagen stil, aangemeld is voorgoed stil. Dat staat in de browser van de bezoeker (`wieetsjaf-nieuwsbrief`, zie ook de pagina Cookies).
- **Nooit** voor wie via een link in de nieuwsbrief binnenkomt, en niet op Reserveren, de agenda, De Kluis, de zaal, Groepen, de gondelpagina en de juridische pagina’s.
- **Zelf bekijken:** open de site in een privévenster, kies bij de cookiemelding en wacht 20 seconden.
- Techniek: `js/modules/nieuwsbrief-popup.js`, regels in `js/lib/popup-regels.js`, tekst in `src/templates/nieuwsbrief.mjs`.

## Meertaligheid (later)

De site is nu Nederlands. Voor Duits en Engels: teksten per taal in `data/` (bijv. `menukaart.de.json`) en een taalmap (`/de/`, `/en/`) in de bouwstap. Laat vertalingen controleren door een moedertaalspreker: er worden **geen** automatische vertalingen gepubliceerd.

## Oude inhoud archiveren

Evenementen en arrangementen verdwijnen vanzelf. Wil je een oude pagina weghalen die bezoekers nog via Google vinden? Voeg een redirect toe in `data/redirects.json` (`{ "van": "/oud/", "naar": "/nieuw/" }`).
