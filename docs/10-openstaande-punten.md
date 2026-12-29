# 10 · Openstaande punten

Op volgorde van prioriteit. ✅ = de site is er al op voorbereid (alleen de gegevens ontbreken).

**Antwoorden van de eigenaar op 15-12-2026** (via WhatsApp aan JelgersDesign) zijn verwerkt: punten 1, 4, 6, 11, 12, 13, 16, 24, 27–29, 32, 35, 38, 41 en 42. Daarna ook 11 (cadeaukaart in de zaak) en 38 (walk-ins welkom, annuleren kan gewoon). Het NIX18-logo (15) staat er ook in. Nog geen antwoord op: de drankenkaart (33) en de prijs van het wildmenu (24). Voor de overdracht van de huidige site (punt 40) is **Rai**, de huidige websitebeheerder, het aanspreekpunt; het bericht aan hem staat in `../mail-aan-developer-overdracht.txt`.

## Hoog: vóór livegang

| # | Punt | Wie | Waar invullen |
|---|---|---|---|
| 1 | ~~**Statutaire naam, KvK-nummer, btw-id**~~ ✔ Wieetsjaf B.V., KvK 83533028, btw NL862906908B01 (eigenaar, 15-12-2026). Staat in de voet, de privacyverklaring en in Google | – | `data/site.json` → `juridisch` |
| 2 | **Privacyverklaring** afronden. ✔ Hosting (Cloudflare) en bewaartermijnen ingevuld, akkoord eigenaar (16-12-2026). **Nog open:** verwerkersovereenkomsten (punt 3), doorgifte buiten de EER (Cloudflare, Resend) en de grondslag voor het meten van de nieuwsbrief. Daarna het concept-label weghalen | Eigenaar (+ jurist) | `data/teksten/privacy.md`, `src/pages/juridisch.mjs` |
| 3 | **Verwerkersovereenkomsten** met Guestplan (en Stripe), hosting, Supabase/Resend (nieuwsbrief) en Loyalty in a Box. GiveACard valt af (zie 11) | Eigenaar | – |
| 4 | **Voorwaarden bij aanbetalingen** (gondel € 100, kerst € 25 p.p.). ✔ *Annuleren:* tot 2 dagen van tevoren krijg je de aanbetaling terug, daarna niet (eigenaar, 15-12-2026); staat bij de gondels en het kerstmenu. ✔ Tekst voor Guestplan, met ‘geen bedenktijd van 14 dagen’, goedgekeurd (eigenaar, 16-12-2026). **Nog open, in Guestplan** (staat op het gespreksblad van 28-12-2026; nagekeken in de openbare widgetgegevens, 28-12-2026): bij alle vier de gondeldiensten staat ‘Min. tijd vooraf wijzigen/annuleren’ op 3 dagen in plaats van 2. Daarna kan de gast online niet meer annuleren en gaat het geld niet vanzelf terug, terwijl de site 2 dagen belooft. De tekst staat er ook nog niet. Zet hem in de omschrijving van de dienst: ‘Annuleren kan tot 2 dagen van tevoren, dan krijg je je aanbetaling terug. Daarna niet meer. Omdat je voor een vaste datum reserveert, geldt er geen bedenktijd van 14 dagen.’ (Ook High Wine: 2 dagen, zie punt 60.) | Eigenaar | Guestplan-instellingen |
| 5 | **Hosting kiezen** en de domeinoverstap plannen (advies: Cloudflare Pages; zie README). DNS pas omzetten na akkoord. ✔ Stappenplan klaar: `docs/15-livegang.md`, met de huidige DNS en de controle `node scripts/livegang-controle.mjs` (16-12-2026). Wacht op toegang tot Versio (punt 40) | Eigenaar / JelgersDesign | – |
| 5a | **Aanvraagformulier bij de livegang**: het formulier verstuurt al echt (Supabase-functie `aanvraag` + Resend), ook op de preview. Tot de livegang gaan de aanvragen naar jelger.sieler1@gmail.com. Bij de livegang: de regel `AANVRAAG_NAAR` uit `.env` halen (dan gaan ze naar info@wieetsjaf.nl), `node scripts/beheer/installeer.mjs` draaien en één testaanvraag doen (zie 09, ‘Aanvragen’) | JelgersDesign | Supabase |
| 6 | **Menukaart**: ✔ de kaart van oktober is actueel (eigenaar, 15-12-2026). Nog even nalopen: de redactionele correcties (Caesar, Focaccia, Cannelloni, Gnocchi, Gruyère; ‘opgelsagen’ → ‘opgeslagen’). Doorgestuurd naar de keuken (16-12-2026) | Keuken | `data/menukaart.json` |

## Midden

| # | Punt | Wie |
|---|---|---|
| 7 | ✅ **Allergenen per gerecht**: de controlelijst laten invullen door de keuken | Keuken → `docs/allergenen-controlelijst.csv` |
| 8 | ~~**Untappd**~~ ✔ de koppeling met de API werkt sinds 28-12-2026: tap, fridge, prijzen en etiketten komen vanzelf op de site (`03-untappd-integratie.md`). De leessleutel staat bij Cloudflare en in `.env` | – |
| 9 | **Keukentijden**: is de keuken op maandag vanaf 12.00 open? Desserts tot 21.00 terwijl de keuken om 20.00 sluit? | Eigenaar |
| 10 | ✅ **Nieuwsbriefdienst** kiezen (MailPoet werkt alleen met WordPress) en de 6.000 adressen met toestemmingsbewijs overzetten. *Stand 14-12-2026:* lijst staat in Supabase en mailen gaat via Resend. Aanmeldformulier op de site: klaar (16-12-2026, zie 52). **Nog nodig:** een MailPoet-export met status en aanmelddatums (toestemmingsbewijs, afmelders) van de huidige developer | Eigenaar / JelgersDesign |
| 11 | ~~**Cadeaukaart online**~~ ✔ GiveACard stopt: de commissie is te hoog (eigenaar, 15-12-2026). De site verkoopt geen cadeaukaarten online; saldo checken blijft via Loyalty in a Box. In de zaak kun je wel een cadeaukaart kopen (15-12-2026); dat staat op /cadeaukaart/ | Eigenaar | `data/site.json` → `cadeaukaart` |
| 12 | ~~**De Kluis**~~ ✔ 25 personen, scherm/speakers/wifi/airco zelf te bedienen, bestellen via QR, € 25 zaalhuur als de besteding onder € 100 blijft, koffie met vlaai € 8,50 p.p., lunchplank € 16,50 p.p. (eigenaar, 15-12-2026) | – |
| 13 | ~~**Vacature**~~ ✔ geen vacatures op dit moment (15-12-2026). /werken-bij/ zegt dat nu; de links in de voet en op Over ons zijn weg. Nieuwe vacature: `vacature.open` op true in `data/site.json` | – |
| 14 | ~~**Volkstoneel-menu**~~ vervallen: het menu (26–28 november 2026, uit Guestplan) is voorbij | – |
| 15 | ~~**NIX18-logo**~~ ✔ officiële bestanden ontvangen (15-12-2026). Wit logo in de voet, grijs logo naast de slogan op /bierkaart/ en /walk-in-fridge/. Bestanden: `assets/brand/nix18-wit.svg`, `nix18-grijs.svg`, `nix18-kleur.svg` | – |
| 16 | **Gebruiksrechten foto’s**: ✔ de eigenaar is akkoord met alle foto’s die nu op de site staan, en stuurt een map met meer foto’s (15-12-2026). **Nog open:** afspraken met de fotograaf (interieur/gerechten/team/gondels) en de leeftijd van mensen op bierfoto’s (≥ 25 jaar volgens de RvA) | Eigenaar |
| 17 | **Guestplan**: Stripe alleen laden bij services met betaling? Alt-teksten en taal in de widget? | Guestplan support |
| 18 | **EAA**: aantal medewerkers en jaaromzet, om te bepalen of de Europese toegankelijkheidswet geldt | Eigenaar |

## Laag / later

| # | Punt |
|---|---|
| 19 | **Nieuwe fotografie** in hoge resolutie: De Kluis met gasten (leeg is er sinds 24-12-2026), gevel overdag en het terras in de zomer, het team, interieur en gerechten op ≥ 2000 px (de huidige foto’s zijn 600–800 px) |
| 20 | **Rond logo als vector** (nu alleen PNG van 509 px) en de naam van de broodletter van de menukaart (nu benaderd met Hanken Grotesk) |
| 21 | **Google Bedrijfsprofiel** bijwerken (naam met accenten, website-, menu- en reserveerlink) en Search Console instellen |
| 22 | **Statistieken**: wil je bezoekcijfers? Kies een privacyvriendelijke dienst zonder cookies, of zet het toestemmingsmechanisme aan. ✔ Meta Pixel achter de cookiemelding: eigenaar akkoord (16-12-2026). ✔ Klaargezet (16-12-2026): pixel 201717983500126 uit het advertentieaccount De Wieetsjaf, staat uit; aanzetten en controles in `09-beheerhandleiding.md`, ‘Meta Pixel’. ✔ **Aan sinds 17-12-2026**, met de cookiemelding, op www.wieetsjaf.nl en de testsite wieetsjaf.pages.dev (zodat advertenties al naar de nieuwe pagina’s kunnen linken); bij de livegang pages.dev eruit halen (docs/15, stap 4). **Nog open:** de punten tussen [haken] in de privacytekst over Meta |
| 23 | **Meertaligheid** (Duits/Engels) met gecontroleerde vertalingen |
| 24 | ~~**Chefsmenu**~~ ✔ het menu van nu loopt tot 7 januari 2027 en heet Chefsmenu, niet Wildmenu (Micha, 29-12-2026). Staat bij de menukaart: `/menukaart/chefsmenu/`, in het hoofdmenu onder Menukaart en als vlak boven de kaart. **Nog open:** zie 56 |
| 25 | **Vaste jaarevenementen** (Nieuwjaar 1 januari, carnaval, High Wine) met datum en tijd in de agenda |
| 26 | Untappd-**embed-thema** aanpassen aan de huisstijl (transparante achtergrond, tekstkleur #30312C) zolang er geen API is |

## Nieuw uit de verbeterronde (december 2026)

Op volgorde van belang. Waar ‘staat al op de site’ staat, is de tekst gebaseerd op de briefing of het intakegesprek en moet de eigenaar hem bevestigen.

| # | Punt | Waar aanpassen |
|---|---|---|
| 27 | ~~**19 tappunten**~~ ✔ bevestigd (15-12-2026) | – |
| 28 | ~~**De Kluis**~~ ✔ bereikbaarheid (1-12-2026) en feiten en prijzen (15-12-2026), zie punt 12. **Nog open:** welke originele details van de bankkluis zijn er nog (deur, kluisjes)? | `src/pages/de-kluis.mjs` |
| 29 | ~~**Foto’s van De Kluis**~~ ✔ 360°-foto’s van Filmerij op /de-kluis/, /walk-in-fridge/ en /de-zaal/ (24-12-2026). Filmerij is akkoord; de tafels staan standaard in een U en kunnen naar wens anders (gebruiker, 24-12-2026). De zaal: eigen bar, scherm en wifi, muziek regel je zelf, rolstoelvriendelijk, gebruik en tijden in overleg (gebruiker, 24-12-2026). ✔ Zittend maximaal 45 en staand 75 personen; de huur hangt af van het soort partij of vergadering (Micha, 28-12-2026) | `src/pages/de-zaal.mjs`, `groepsplekken()` in `src/templates/componenten.mjs` en `SOORTEN.zaal` in `api/lib/aanvraag.mjs` |
| 30 | ~~**High Wine**: datum en prijs~~ ✔ Wine in Bloom, za 6 en zo 7 maart 2027, € 65 p.p., staat op de site met beide Guestplan-diensten (EqvgKbP en 9CeSB8Z). ✔ De aanbetaling is altijd € 25 per persoon (16-12-2026); zo staat het bij alle vier de High Wines in Guestplan (nagekeken 27-12-2026) en nu ook op de site. Aantal wijnen en gerechten: zie punt 60 | `data/agenda.json` |
| 31 | ~~**Beermonday**: kosten proefglazen~~ ✔ gratis op een gewone Beermonday; staat op de site en in Google (`isAccessibleForFree`) | – |
| 32 | ~~**Walk-in fridge**~~ ✔ afrekenen (1-12-2026) en flessen mee naar huis: mag, met een cadeauverpakking voor 3 flesjes (15-12-2026). Staat op /walk-in-fridge/ en /cadeaukaart/ | – |
| 33 | ~~**Drankenkaart**~~ ✔ live sinds 28-12-2026 op `/drankenkaart/`, van de drukklare kaart die Micha stuurde. In het beheer staat hij bij de menukaart. **Nog open:** de prijzen van de tap en van Sanctus (die staan niet op de kaart; op de site: ‘hoor je aan de bar’) | `data/drankenkaart.json` en het beheer |
| 34 | ~~**Untappd-tapnummers**~~ ✔ staan er al in (1 tot en met 19) en komen zo op de bierkaart | – |
| 35 | **Allergenen op de papieren kaart** (oktober 2026) laten nakijken door de keuken. De tekens spreken elkaar tegen: varkenshaassaté heeft op de lunchkaart geen pinda en op de dinerkaart wel; pasta kip en pasta scampi missen gluten; focaccia gerookte zalm heeft schaaldieren maar geen vis; salade scampi heeft vis maar geen schaaldieren. Dezelfde kaart ligt in de zaak. De pdf staat daarom sinds 25-12-2026 niet meer op de site. Er komt binnenkort een nieuwe kaart; de vraag aan Micha is of de keuken de allergenen daarop meteen nakijkt (vraag 2) | `docs/allergenen-controlelijst.csv` invullen; daarna `data/menukaart.json` → `pdf.pad` |
| 36 | ~~**Aanvragen De Kluis**~~ ✔ Kluis- en groepsaanvragen versturen nu via de site (Resend), met een bevestiging voor de gast; privacyverklaring aangevuld (16-12-2026). Sinds 16-12-2026 via een Supabase-functie in plaats van Cloudflare, zodat het ook op de preview werkt; bij de livegang alleen de ontvanger omzetten: zie 5a | `api/lib/aanvraag.mjs` |
| 37 | **Meten**: wil je reserveerklikken en Kluis-aanvragen meten? Dan eerst het toestemmingsmechanisme aanzetten (punt 22); de meetpunten staan klaar (`09-beheerhandleiding.md`, ‘Meten’). ✔ De Meta Pixel zet ze om naar Meta-gebeurtenissen (16-12-2026) | `data/integraties.json` → `consent` |
| 38 | ~~**Reserveerbeleid in gewone taal**~~ ✔ online t/m 9 personen, met meer personen telefonisch; zonder reservering ben je welkom, reserveren is wel aangeraden; een gewone reservering annuleren kan gewoon (15-12-2026). Staat op /reserveren/ en bij Groepen | `src/pages/reserveren.mjs` |
| 39 | **Ube latte** staat op de menukaart (uitgelicht, met de foto en tekst van het bericht op de oude site). Staat ook niet op de nieuwe drankenkaart. Nog nodig: **prijs**, en is hij warm en/of ijskoud te krijgen? Klopt het dat niemand anders in de omgeving hem schenkt (tekst van de oude site)? | `data/menukaart.json` → `uitgelicht` |

## Nieuw uit de vergelijking met de huidige site (14-12-2026)

| # | Punt | Waar aanpassen |
|---|---|---|
| 40 | **Overdracht door de huidige developer**: domein (houder, Versio-account), export van alle DNS-records, hostingpakket en mailboxen, WordPress-back-up (vooral `wp-content/uploads` met originele foto's), MailPoet-export, GiveACard-token, Search Console en Bedrijfsprofiel. **Let op:** website én mail (`mail.wieetsjaf.nl`, MX) staan op dezelfde server (185.182.56.184). Bij de overstap alleen de websiterecords wijzigen; het hostingpakket niet opzeggen zolang de mail daar draait. **Besluit (16-12-2026):** Rai zet het hele Versio-account over naar JelgersDesign (op naam van Jelger). De kosten blijven voor De Wieëtsjaf: de incasso komt op hun rekening (Micha stuurt Rai het IBAN). Nog na te gaan: of de facturen op naam van JelgersDesign goed zijn voor hun boekhouding; anders betaalt Jelger en belast hij door. Houder van het domein (SIDN) eventueel later op Wieetsjaf B.V. | Rai, Micha |
| 41 | ~~**Beermonday-tijd**~~ ✔ start om 20.00 uur, niet eerder: anders zitten de tafels al vol en is er geen plek meer voor eters (15-12-2026). De site zegt al 20.00 | – |
| 42 | ~~**Wandelaars**~~ ✔ de Smart Market-deals lopen nog (15-12-2026). Kader ‘Voordeel voor wandelaars’ met knop op `/over-ons/#wandelen` en de link ‘Wandelen’ in de voet. (De zoeklink van Smart Market blijft; een directe productlink kon niet automatisch worden opgehaald) | `src/pages/over-ons.mjs` |
| 43 | **Verenigingen**: Orgelkring Kerkrade (noemt de zaak haar stamcafé) erbij? Logo's en links van KVV 1936 en St. Lambertus overnemen? ‘(profidarts)’ viel weg | `src/pages/groepen.mjs` |
| 44 | **Dark ’n Stormy** (signature cocktail, bericht 17-11): ook als ‘Aan de bar’ op de menukaart, zoals ube latte? Prijs? | `data/menukaart.json` → `uitgelicht` |
| 45 | **Geprinte links en QR-codes** in de zaak en op drukwerk (tafels, menukaarten, flyers): naar welke adressen wijzen ze? Die moeten na de overstap blijven werken. Eigenaar weet het niet (16-12-2026): bij een bezoek zelf nalopen. Wel al gedaan: alle 320 adressen uit de oude sitemap werken op de nieuwe site, en de korte adressen die WordPress zelf doorstuurde (/menu, /lunch, /kerst, /loyalty) plus /openingstijden/ verwijzen nu ook door | `data/redirects.json` |
| 46 | **Foto's**: 10 van de 36 sfeer- en gerechtfoto's van de oude Impressie-pagina worden niet gebruikt. Grotere galerij op Over ons? | `src/pages/over-ons.mjs` |
| 47 | **Beermonday-video's**: bij **Rodenbach** en **Delirium** staan geen ondertitels in beeld. Wordt er gesproken, dan is een versie met ondertitels beter (toegankelijkheid, en veel mensen kijken zonder geluid). De Delirium-editie was op 1 april 2024 (gebruiker, 24-12-2026). Check ook of iedereen die in beeld drinkt er duidelijk ouder dan 25 uitziet (Reclamecode voor Alcoholhoudende dranken, zie ook punt 16) | `data/agenda.json` → `videos` |

## Beheer en nieuwsbrief (16-12-2026)

Het team kan nu zelf evenementen beheren op `/beheer/` (zie `14-beheer.md`).

| # | Punt | Wie |
|---|---|---|
| 48 | **Collega's uitnodigen**: wie van de Wieëtsjaf krijgt een inlog, en met welk e-mailadres? Een eigenaar nodigt hen uit via Beheer → Team (kies ‘redacteur’ voor iemand die alleen de agenda bijhoudt) | Eigenaar |
| 49 | **Sneller publiceren** (optioneel): nu staat een wijziging binnen ± 10 minuten online. Met een fine-grained GitHub-token (alleen *Actions: read and write* op deze repository) als `BEHEER_GITHUB_TOKEN` in `.env` en `node scripts/beheer/installeer.mjs` is dat ± 2 minuten | JelgersDesign |
| 50 | **Beheer bij de livegang**: `BEHEER_URL=https://www.wieetsjaf.nl/beheer/` in `.env` zetten en `node scripts/beheer/installeer.mjs` draaien (anders wijzen de links in de uitnodigings- en wachtwoordmails naar de GitHub-preview). Een deploy hook is niet meer nodig: GitHub Actions plaatst de site al op Cloudflare (punt 54). Bij de livegang in de taak ‘cloudflare’ van `.github/workflows/github-pages.yml` bouwen met `--productie --inhoud` en `SITE_URL` weghalen | JelgersDesign |
| 51 | **GitHub zet de 10-minutencontrole uit** als er 60 dagen geen commit in de repository is geweest. Dan krijg je een mail; klik op ‘Enable workflow’ in GitHub Actions, of doe af en toe een commit | JelgersDesign |
| 52 | ~~**Aanmelden voor de nieuwsbrief op de site**~~ ✔ Formulier onder de agenda (link in de voet; het tweede formulier op Over ons is er op 25-12-2026 af), met dubbele bevestiging: eerst een mail met een link, pas na een klik op ‘Ja, meld me aan’ op de lijst (`nieuwsbrief_contacten`, bron ‘website’). Privacyverklaring aangevuld (16-12-2026). Zie 09, ‘Aanmelden voor de nieuwsbrief’ | `api/lib/nieuwsbrief.mjs` |
| 53 | ~~**Formulier De Kluis en groepen**~~ ✔ Eerst datum, tijd en aantal, daarna ‘Waarvoor?’ als knoppen (niets vooraf gekozen), kleiner Wensen-veld dat meegroeit, knop ‘Vraag De Kluis aan’ met ‘Vrijblijvend’ eronder. De Kluis: maximaal 25 personen (was 60). Spamcontrole gebruikt nu de invulduur in plaats van de klok van de bezoeker (16-12-2026) | `src/templates/aanvraag.mjs` |
| 54 | **Testomgeving op Cloudflare** ✔ https://wieetsjaf.pages.dev (project ‘wieetsjaf’ in het Cloudflare-account van JelgersDesign, 16-12-2026). Niet vindbaar (noindex). Getest: alle 655 doorverwijzingen (na de herstelde volgorde in `_redirects`, 16-12-2026; zie docs/15), de beveiligingskoppen, de 404-pagina, de serverfunctie /api/bierkaart en 28 pagina’s zonder fouten. Bijwerken gaat vanzelf via GitHub Actions (taak ‘cloudflare’ in `.github/workflows/github-pages.yml`: bij elke push, na wijzigingen in het beheer en elke ochtend), met het geheim `CLOUDFLARE_API_TOKEN` (alleen ‘Cloudflare Pages Edit’, sinds 16-12-2026; eerste automatische plaatsing getest); sinds de livegang is dit ook het project van www.wieetsjaf.nl. Een proefversie bekijken: `node scripts/cloudflare-test.mjs` zet hem op een eigen adres (https://proef.wieetsjaf.pages.dev) en raakt de echte site niet. **Besluit (16-12-2026):** ook de echte site komt in het account van JelgersDesign; wil de zaak later een eigen account, dan zet JelgersDesign alles over. | JelgersDesign / Eigenaar |

## Nieuw uit de nakijkronde (25-12-2026, avond)

| # | Wat | Wie |
|---|---|---|
| 55 | ~~**Teksten in het beheer**~~ ✔ met akkoord aangepast op 26-12-2026: ‘Al gereserveerd?’ bij de gondel (eerst boeken, dan pas annuleren), ‘vol is vol’ weg bij de twee uitverkochte ontbijten, spelling op de menukaart (Margherita, Gemengd bittergarnituur, Rodewijnsaus, Crémeux). ✔ Beermonday 4 januari staat in het beheer: ‘REX Beer Blending & Bottling uit Valkenburg’ (naam zoals op Untappd; de zaak noemt hem op Instagram ‘REX brewing’, 27-12-2026) | JelgersDesign |
| 56 | **Chefsmenu tot 7 januari:** wat kost het menu, wat kost de wijn bij het hoofdgerecht (Bodegas Briego; Micha schreef ‘prijs kassa’), en is er een foto van de gerechten? Nu staat er een foto van het restaurant. Na 7 januari komt het nieuwe maandmenu | Micha |
| 57 | ~~**Keukentijden**~~ ✔ desserts tot 21.00 uur staat zo op de papieren kaart, en in de gondel begin je tussen 17.00 en 19.00 uur, dus voordat de keuken om 20.00 uur sluit. Hoeft niet gevraagd te worden | Micha |
| 58 | **Parkeren op Contact** komt van de website van de gemeente (december 2026): eerste uur gratis, betaald van maandag tot en met zaterdag van 9.00 tot 19.00 uur. Eén keer laten nakijken, en daarna elk jaar | Micha |
| 59 | **Kerstfoto’s vervangen in januari:** Contact (`gondel-04`, met gondels), Over ons (`team-dienblad` en `cocktails`) en menukaart (`cocktails`). Overal staan kerstboompjes op de achtergrond. ✔ Wine in Bloom heeft sinds 27-12-2026 de foto van de salade met eetbare bloemen (via het beheer) | JelgersDesign |
| 60 | **High Wine:** ✔ 5 wijnen met 5 gerechten, za 20.00–23.30 en zo 12.00–16.00 uur (flyer High Wines 2027, 27-12-2026). ✔ In het beheer gezet (27-12-2026): dat aantal bij Wine in Bloom, en de editie van juni: La Dolce Vita, za 5 en zo 6 juni 2027, € 65 p.p., aanbetaling € 25 p.p., Guestplan-diensten 9z548ww (za) en QtQRRyq (zo), nagekeken in de openbare widget. Zijn er meer edities, dan staat de eerste groot op /high-wine/ en de rest eronder bij ‘Daarna’. ✔ Gratis annuleren kan tot 2 dagen van tevoren (Micha, 28-12-2026); dat staat op de site. **Nog doen in Guestplan:** bij alle vier de High Wines staat nog 7 dagen, en de gast ziet daar ‘Gratis annuleren tot …’ | Micha, in Guestplan |
| 61 | **Untappd** (in hun eigen beheer): bij Pecheresse 0,0% staat geen prijs (de site zegt ‘Vraag de prijs’), bij Aperolling In the Dipa staat 0% (de site neemt 8,5% van Untappd zelf). Ook handig: ‘Tap bieren’ vooraan, een eigen naam voor de twee tabbladen ‘Beerfridge’ en de oude mededeling over WhatsApp weg | Micha |
| 62 | ~~**Evenement van twee dagen** (High Wine)~~ ✔ voor Google staan er alleen nog de twee datums (27-12-2026). Met de tijden erbij las Google het als één evenement van zaterdagavond tot zondagmiddag. Later eventueel als twee losse evenementen | JelgersDesign |
| 63 | ~~**Loyaltyprogramma**~~ ✔ loopt; je ziet je punten op dewieetsjaf.dishloyalty.com (Micha, 28-12-2026). Staat op `/cadeaukaart/#punten`, met aanmelden en inloggen. **Nog navragen:** wie levert het? Onze privacyverklaring en de voorwaarden noemen Loyalty in a Box, het adres is van DISH Loyalty | Micha |
| 64 | **Vegetarisch:** welke desserts, extra’s en het desembolletje mogen een V krijgen? En de Mini Pinsa Margherita? Zodra er een V bij staat, verdwijnt de melding op de menukaart vanzelf (vraag 3) | Keuken |
| 65 | **Foto van de zaal in gebruik:** nu staan er twee uitsneden uit de 360°-foto’s van een lege zaal. Een foto met mensen (een koor, een feest) zegt veel meer | JelgersDesign |

## Nieuw uit de verhalen aan de muur (26-12-2026)

| # | Wat | Wie |
|---|---|---|
| 66 | **Vragen voor Micha** (vernieuwd 29-12-2026): één blad van twee bladzijdes, alles optioneel: `Ideeën website/Voor Micha/Vragen voor Micha.pdf`. Nieuw: hij mag 3 tot 5 Kerkraadse spreuken insturen voor de viltjes (`data/kerkraads.json`). Welk nummer en welke letter waarbij hoort, staat in `16-muurverhalen.md`. Na de antwoorden bij de foto’s mogen de gouden stippen live; de meeste verhalen kloppen ook zonder antwoord | Micha |
| 67 | ~~**Contact met KVV** over de prinsenmuur~~ ✔ is geregeld (opdrachtgever, 27-12-2026). Wil iemand er liever niet bij staan, dan kan dat (zie `16-muurverhalen.md`, 'Bijhouden') | – |
| 68 | ~~**Kerkraadse viltjes op Over ons**~~ ✔ live sinds 26-12-2026, zonder geluid. **Nog doen:** de makers van het woordenboek een berichtje sturen (in hun colofon staat dat ze dat netjes vinden). Inspreken komt later | Opdrachtgever |
| 69 | **Nieuwe stadsprins** (wordt uitgeroepen op zondag 3 januari 2027): naam en foto erbij zetten, zie `16-muurverhalen.md`, ‘Bijhouden’ | JelgersDesign |
| 70 | ~~**Nieuwjaarsdag**~~ ✔ The Miners spelen vanaf 18.00 uur, met nummers van The Cure en Sam Fender (bericht van de zaak, 27-12-2026). ✔ Staat in het beheer, als ‘Gewoon binnenlopen’: op 31 december en 1 januari neemt Guestplan geen reserveringen aan. De zaak is open vanaf 17.00 uur | JelgersDesign |
| 71 | **Beheer, klein en later:** nakijken of de pagina bij ‘Extra knop’ bestaat (is het adres fout, dan verschijnt de knop niet, zonder melding), en een dubbele tik op ‘Weg’ haalt nu twee regels weg | JelgersDesign |
| 72 | **Nieuwe menukaart na carnaval** (Micha, 28-12-2026; carnaval is van 7 tot en met 9 februari 2027). Vraag de pdf op, laat de keuken meteen de allergenen nakijken en zet hem in het beheer. Het Lunchplankje op de foto’s van 28-12 is anders dan op de kaart van oktober: vraag welke klopt | JelgersDesign / keuken |
| 73 | **Bierkaart, later:** zoeken op etiket (de leessleutel is er nu) en de smaakomschrijving van Untappd bij een bier | JelgersDesign |
| 74 | **Komt begin 2027** (gesprek met Micha, 28-12-2026): een nieuwe wijnkaart, het terras en het nieuwe maandmenu. De wijnkaart komt bij de drankenkaart in het beheer, het maandmenu bij het Chefsmenu | Micha |
| 75 | **Inloggen in het beheer:** Micha vroeg een wachtwoord aan met info@wieetsjaf.nl, maar zijn account stond op zijn eigen adres. Het beheer mailt alleen adressen die het kent en zegt dat niet hardop (veiligheid). ✔ Sinds 29-12-2026 heeft info@wieetsjaf.nl ook een account (eigenaar). Let op: iedereen die in die mailbox kan, kan er een wachtwoord mee kiezen | – |
| 76 | **Popup voor de nieuwsbrief** (29-12-2026): tot die dag had nog niemand zich via de site aangemeld; het formulier stond alleen onder de agenda. Half januari tellen hoeveel er bij zijn gekomen (`nieuwsbrief_contacten`, bron ‘website’) en dan de tekst of de wachttijd aanpassen als dat nodig is. Zie 09, ‘Popup voor de nieuwsbrief’ | JelgersDesign |
| 77 | **Vindbaarheid zaal en De Kluis** (29-12-2026): de site is aangepast (zie 07). De zaak kan zelf nog: de zaal en De Kluis aanmelden op [eventplanner](https://www.eventplanner.nl/) (gratis) en in het Google Bedrijfsprofiel zetten. Eind januari of half februari 2027 opnieuw meten in Search Console | Micha / JelgersDesign |
| 78 | **Vragen voor de eigenaar:** ✔ Eten kan ook in de zaal en De Kluis, met verschillende mogelijkheden; een babyshower kan af en toe (29-12-2026, staat op `/de-zaal/` en `/groepen/`). Nog open: welke mogelijkheden zijn dat (buffet, menu, hapjes?) en wat kosten ze ongeveer, en kan een kinderfeestje, koffietafel of ontbijt? | Micha |
