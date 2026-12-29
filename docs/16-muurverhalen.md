# Verhalen aan de muur

| Onderdeel | Waar | Gegevens | Stand |
|---|---|---|---|
| De prinsen aan de muur | `/prinsen/`, zoekveld op Over ons | `data/prinsen.json`, `assets/images/prinsen/` | **Live sinds 26-12-2026** |
| Kerkraads op viltjes | Over ons, pagina 'niet gevonden' | `data/kerkraads.json` | **Live sinds 26-12-2026.** Inspreken komt later |
| Gouden stippen met een verhaal | 360°-foto van De Kluis en van de fridge | `data/stippen.json` | Proef. Wacht op de antwoorden van Micha (zie 'Vragenlijst') |

**Live zetten:** zet in het databestand `"live": true`. Een stip met alleen een vraag en geen tekst blijft dan nog steeds weg, en
de gestippelde vakjes met vragen staan nooit online. Haal beantwoorde vragen (`"vraag"`) wel weg uit het bestand.

**Wat nog niet live is,** staat alleen in een proefbouw: op deze computer (`npm run dev`, dan `/de-kluis/` en `/walk-in-fridge/`), of voor op een telefoon op een eigen adres met `node scripts/cloudflare-test.mjs`
(https://proef.wieetsjaf.pages.dev, niet vindbaar in Google; wie het adres kent, kan het wel zien). Op de echte site en op de openbare
testadressen (GitHub Pages en wieetsjaf.pages.dev) komt het niet. Dat bewaakt `tests/unit/proef.test.mjs`. De scripts en de opmaak
gaan altijd mee: zet daar dus geen namen in.

## De portretten van de prinsen

Alle 80 prinsen hebben een portret. De opdrachtgever gaf op 26-12-2026 akkoord om ze online te zetten. Het contact met KVV is geregeld (opdrachtgever, 27-12-2026).

- **Waar ze vandaan komen:** 73 van het prinsenoverzicht van KVV 1936 (`kvv1936.nl/wp-content/uploads/prinsen/<jaar>.jpg`). Van 1993, 1994,
  1995, 1997, 1998, 1999 en 2001 staat daar geen foto. Die komen uit KVV's eigen carnavalskrant van dat jaar, de
  [Vasteloavendstsiedónk](https://kvv1936.nl/vasteloavends-tsiedonk/): de voorpagina, en bij 1997 en 1998 bladzijde 21. Bij alle zeven
  staat de naam van de prins op dezelfde bladzijde; nagekeken op 26-12-2026.
- **Fotografen,** zoals de kranten ze noemen: Jo Pöttgens (bij de foto's van 1995, 1997, 1999 en 2001 met naam), en in het colofon ook
  Theo Gijzen (1993 tot en met 1995 en 1998) en John Paffen (1998). Ze staan onderaan `/prinsen/` (`bron.krant` in `data/prinsen.json`).
- **Bestanden:** in `assets/images/prinsen/` staat per prins een groot portret, `<jaar>.webp`. `python scripts/prinsen.py` maakt daaruit
  `muur.webp` (alle kleine portretten in één bestand, zwart-wit) en `portretten.json`.
- De foto's zijn alleen bijgesneden, rechtgezet, verkleind en zwart-wit gemaakt. Gezichten mooier maken met AI doen we niet.
- Wie geen foto heeft, krijgt vanzelf een getekende prins in zijn lijst.

## Vragenlijst voor Micha

**Nieuw blad sinds 29-12-2026** (`Ideeën website/Voor Micha/Vragen voor Micha.pdf`), korter en alles optioneel, met eigen nummers:
1 prijs Chefsmenu en wijn, 2 menu na 7 januari, 3 annuleren in Guestplan, 4 allergenen, 5 vegetarische desserts, 6 lunchplankje,
7 prijs Sanctus, 8 wijnkaart en terras, en 3 tot 5 Kerkraadse spreuken voor de viltjes. Foto's: A `regiment`, B `gedicht`,
C `oorkonde`, D `kist`, E `vat-in-de-gang`, F `vat`. Antwoorden uitlezen: `python gesprek-lees.py "<pdf>"` in `.cache/vragenlijst/`.
De spreuken van Micha hoeven niet in het woordenboek te staan (opdrachtgever, 29-12-2026).

Het vorige blad was van 27-12-2026. Dezelfde vragen gaan ook als appje. Micha stuurt per
nummer of letter een antwoord via WhatsApp.

- **Foto's, met een letter** (de stip in `data/stippen.json` staat erachter): A `regiment`, B `gedicht`, C `kist`, D `oorkonde`,
  E `vat-in-de-gang`, F `tekening`, G `groepsfoto`, H `vat` (fridge), I `cuvee` (en op welke plank de flessen liggen).
- **Vragen, met een nummer:** 1 nieuw menu na 30 december, 2 nieuwe menukaart en allergenen, 3 vegetarische desserts en de mini pinsa,
  4 drankenkaart en ube latte, 5 inlog van Untappd, 6 de zaal (personen en huur), 7 High Wine annuleren, 8 loyaltyprogramma, 9 map met foto's.
- **Al beantwoord op 28-12-2026:** 2 (nieuwe kaart na carnaval), 4 (drankenkaart), 5 (Untappd), 6 (de zaal), 7 (High Wine: 2 dagen) en 8 (loopt). 1 en 9 stuurt
  Micha nog. Open: 3 en de foto's A tot en met I. Die staan op het gespreksblad `Ideeën website/Gesprek met Micha 28 december.pdf`.
- **Al beantwoord op 27-12-2026:** Beermonday 4 januari (REX Brewing), nieuwjaarsdag (The Miners, vanaf 18.00 uur), High Wine (5 wijnen,
  5 gerechten) en KVV. De nieuwe stadsprins komt later (punt 69 in `10-openstaande-punten.md`).

## Wat nog mooier kan

- **De zinnen horen.** Iemand uit Kerkrade spreekt ze in (telefoon is goed genoeg). Dan komt er op elk viltje een knop. Geen
  computerstem.
- **Een plek op de homepage** in de carnavalstijd (carnaval is in 2027 van 7 tot en met 9 februari). Je komt nu bij de prinsenmuur via Over ons.
- **Zoeken op etiket** in de bierkaart: later. De leessleutel van Untappd is er sinds 28-12-2026.

Afgevallen: het hek van De Kluis als uitnodiging (26-12-2026, geen goed idee gevonden).

## Zo werkt de prinsenmuur

- **Zoeken:** op jaar (`1983`, `83`, `23-04-1983`) of op naam. Accenten, leestekens, f of v, c of k en ij of y maken niet uit.
- **Wat iemand typt, blijft in zijn browser.** Vaak is het zijn geboortejaar, en alles wat in het adres staat, gaat na 'Accepteren'
  mee naar Meta. Daarom komt het nergens in het adres te staan. Van Over ons naar de muur gaat het mee in de sessieopslag van het
  tabblad (`wieetsjaf-prins`), en de muur haalt het daar meteen weg. Na herladen staat dezelfde prins er weer.
- **Doorsturen:** de link is `/prinsen/#zoek=1983`. Wie hem opent, ziet die prins, en daarna is het jaar uit het adres.
- **Zonder JavaScript** hangt de hele muur er gewoon, met jaar en naam.
- **Waar een lijst precies hangt,** zegt de site niet (gebruiker, 26-12-2026): verhangt de zaak er een, dan klopt de pagina nog steeds.

## Bijhouden

- **Nieuwe stadsprins:** wordt uitgeroepen op zondag 3 januari 2027.
  1. Zet onderaan `data/prinsen.json` een regel erbij, bijvoorbeeld `["2027", "Naam"]`. De plek aan de muur volgt vanzelf: drie
     onder elkaar, daarna een rij naar links. `kolommenRechts` is het aantal rijen rechts van het scherm.
  2. Draai `python scripts/prinsen.py 2027 "C:/map/foto.jpg"` met een foto die op de site mag. Zonder foto staat er een getekende prins.
     Is de uitsnede niet mooi, geef dan zelf links, boven en breedte in pixels mee (zie de uitleg bovenin het script).
- **Kerkraadse zin:** letter voor letter uit het woordenboek overnemen. Verzin er geen bij, en geen zinnen over (veel) drinken.
- **Stip:** in `data/stippen.json` staat per standpunt `[draai, hoogte, zoom]` in graden; draai 0 is het midden van de panoramafoto.
  De tests lopen alle stippen langs en kijken of ze niet achter het verhaal verdwijnen.
- **Hangt er iets anders?** De foto's zijn van juni 2025. Verhuist er iets of gaat het weg, haal dan de stip weg.
- **Iemand wil er liever niet bij staan:** maak de naam leeg in `data/prinsen.json`, bijvoorbeeld `["1983", ""]`, en laat het jaar
  staan. Gooi ook `assets/images/prinsen/1983.webp` weg en draai `python scripts/prinsen.py`. Op de muur staat dan 'Naam weggelaten'
  met een getekende prins, en doorsturen kan niet meer. Een test geeft een fout als de foto er nog staat. In de geschiedenis van de
  GitHub-repository blijft de foto bestaan; wil iemand hem daar ook weg, dan moet die geschiedenis worden opgeschoond.

## Waar komen de feiten vandaan

Gelezen op 25 en 26 december 2026.

- Namen en jaren van de prinsen: [overzicht van KVV 1936](https://kvv1936.nl/prinse-uverzicht/). 80 prinsen; geen prins in 1940 tot
  en met 1945 en in 2021 en 2022. Op 26 december alle 80 vergeleken met de zes pagina's van dat overzicht. Namen staan zoals KVV
  ze schrijft: 1994 is Jos Quaedflieg met een f, zo staat het ook in hun krant van dat jaar. KVV zet een kruisje achter wie is
  overleden; dat nemen we niet over, want dan moet iemand het bijhouden. De volgorde aan de muur is afgelezen van de foto van de zaak (maart 2023, 77 lijsten); dat 2024, 2025 en 2026 er zo
  bij hangen, klopt (gebruiker, 26-12-2026).
- 36er Regiment: [KVV 1936](https://kvv1936.nl/kommissiejoen/36er-regiment/).
- Alaaf betekent 'leve': [Kerkraads woordenboek, letter A](https://dieksiejoneer-kirchroa.nl/a-dialect/).
- Kerkraadse zinnen en hun betekenis: letter voor letter uit het [Kerkraads woordenboek](https://dieksiejoneer-kirchroa.nl/),
  te vinden bij de letters H, J, S en W (daar staat ook `wieëtsjaf`: café, met de klemtoon op wieët). Op 26 december alle zinnen
  opnieuw letter voor letter vergeleken. Volgens hun [colofon](https://dieksiejoneer-kirchroa.nl/colofon/) mag iedereen alles gebruiken,
  maar vinden de makers het netjes als je het even vraagt.
- Brouwerij Rolduc: [hun eigen site](https://www.brouwerij-rolduc.nl/) (brouwen binnen de muren van de abdij, honing van de kloosterbijen in
  Rolducker Zwaere). De stip staat bij de flessen met hetzelfde etiket als hun Abdijbier Dubbel.
- World Cooperage: [hun eigen site](https://www.worldcooperage.com/?p=16). Het merk is afgelezen van het deksel op de foto.
- Kompel komt uit Maasmechelen, de namen staan op jullie eigen bierkaart. Tynt Meadow:
  [het weiland waar de monniken in 1835 begonnen](https://en.wikipedia.org/wiki/Tynt_Meadow). D'r Joep:
  [gemeente Kerkrade](https://en.kerkrade.nl/dr-joep).
- De stations op de kist (Brest en Frankfurt aan de Oder): afgelezen van de foto.
- Van de opdrachtgever (27-12-2026): het vat in de gang is een ketel of biertank van Brouwerij Rolduc, op de tekening staan mensen
  van het 36er Regiment, en op de foto in de zilveren lijst staan ze in de bibliotheek van Rolduc. Of de mensen op de eigen
  wijn bekenden zijn, is niet zeker: waarschijnlijk zijn het zomaar oude foto's.
