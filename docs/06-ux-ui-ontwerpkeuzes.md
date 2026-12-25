# 06 · UX- en UI-ontwerpkeuzes

## Uitgangspunt

De site moet voelen als de menukaart en de Instagram-posts van Dé Wieëtsjaf: hetzelfde bureau, dezelfde hand. Daarom is er geen nieuw beeldmerk, kleur of lettertype bedacht. Bestaande onderdelen zijn vertaald naar schermcomponenten (zie `01-huisstijlanalyse.md`, §5).

## Sitemap en navigatie (bijgewerkt december 2026)

```
Home
├── Menukaart              (lunch, diner, borrel, kids, desserts, allergenen)
├── Bierkaart              (19 tappunten via Untappd, Sanctus, wijn)
├── Walk-in fridge         (eigen pagina: zelf je bier kiezen, ruim 200 bieren, 50 wijnen)
├── Agenda                 ── /agenda/beermonday/, /agenda/<evenement>/
├── Arrangementen ▾        ── wat er nu loopt (gondel, kerstmenu, wildmenu …) + High Wine
├── Groepen ▾              ── In de zaak (/groepen/#in-de-zaak) · De zaal (/de-zaal/) · De Kluis (/de-kluis/)
├── Over ons               (verhaal, foto's, wandelen)
├── Contact                (openingstijden, route, parkeren, bus en trein)
├── Reserveren (knop)
└── Tweede lijn (mobiel menu + voet): Beermonday · Cadeaukaart · Wandelen · Nieuwsbrief · Privacy · Cookies · Toegankelijkheid · Voorwaarden loyaltyprogramma
```

Acht hoofdonderdelen plus een vaste reserveerknop. Sinds 25-12-2026 hebben er twee een lijstje eronder:
- **Groepen**: iemand met een gezelschap weet vaak nog niet of het de zaak, de zaal of De Kluis wordt. Daarom staan die drie bij elkaar in het menu, en vergelijkt `/groepen/` ze op personen, prijs en rolstoel. De zaal kreeg een eigen pagina met een eigen aanvraagformulier (stond eerst halverwege `/groepen/`).
- **Arrangementen**: het lijstje vult zich uit `data/arrangementen.json`, dus een afgelopen menu verdwijnt vanzelf.
- De naam zelf blijft altijd een gewone link; het pijltje ernaast opent het lijstje (ook met toetsenbord, Escape sluit). Op de telefoon staan de onderdelen meteen open in het menu: geen extra tik.
- **Walk-in fridge** is een hoofdonderdeel: dat heeft alleen Dé Wieëtsjaf.
- **Over ons** staat sinds 25-12-2026 weer in het hoofdmenu. Alleen in de voet was te verstopt: de opdrachtgever vond hem zelf niet terug.
- Acht onderdelen passen vanaf 1101 px op één regel. Tot en met 1100 px (ook een iPad in de breedte) staan er een menuknop en de balk onderin. Komt er een onderdeel bij, pas dan ook die grens aan (68,75rem in `css/layout.css` en `js/modules/navigatie.js`); een test bewaakt dat het menu niet over twee regels loopt.
- **High Wine** kreeg een eigen pagina die zich vult zodra er een editie in de agenda staat.

## De negen bezoekersvragen

| Vraag | Antwoord binnen 1 tik/scroll |
|---|---|
| Kan ik reserveren? | Knop in de kop, in de hero en in de mobiele actiebalk |
| Wat kan ik eten? | Homepage: Lunch/Diner-blok met prijzen; menukaart als doorzoekbare tekst |
| Welke bieren? | Homepage-blok ‘Uit de walk-in fridge’; bierkaart met zoeken en filters |
| Openingstijden? | ‘Vandaag’-band direct onder de hero (tijden van vandaag; na sluitingstijd wanneer we weer open zijn), voet, contact |
| Waar? | ‘Vandaag’-band + ‘Route’ in de actiebalk (opent navigatie) |
| Wat kost het? | Prijzen als tekst bij elk gerecht en arrangement |
| Evenementen? | ‘Binnenkort’ op home, agenda met datumblokken |
| Met een groep? | Groepen in het menu (in de zaak, de zaal, De Kluis), homepageblok ‘Met een groep’, pagina Groepen met vergelijking |
| Contact? | Bellen in de actiebalk, e-mail in de band en de voet |

## Mobile first

- **Actiebalk** onderaan (Bel · Route · Reserveer, 64 px hoog, rekening houdend met de iPhone-balk). De body krijgt evenveel ruimte onderaan, zodat de balk nooit inhoud afdekt.
- Menu als volledig paneel met grote Bebas-links, focusval, Escape en `inert` op de achtergrond.
- Menukaart: sticky sprongnavigatie (Lunch · Diner · Borrel · Kids · Desserts · Allergenen), zoeken en een filter op vegetarisch. Je zoekt in de gerechten én in de kopjes (‘tosti’, ‘vis’, ‘dessert’); accenten en apostrofs maken niet uit. ‘Vegetarisch’ of ‘vega’ typen geeft hetzelfde als het vinkje. Tijdens het zoeken gaan foto’s, uitleg en lege onderdelen weg, zodat het resultaat meteen in beeld staat.
- Tablet (vanaf 768 px): foto en tekst staan naast elkaar, net als op de computer. Eerst was dat pas vanaf 896 px, en vulde een staande foto op een iPad het hele scherm. Tussen 768 en 1024 px is de ruimte tussen de kolommen kleiner.
- Getest op 320, 375, 390, 430, 768, 820, 1024, 1440 en 1920 px zonder horizontale overflow.

## Compositie per pagina (geen template)

- **Home:** kop in blokken + fotocollage (bar, barman met gescheurde rand, rond logo op de naad) → groene ‘Vandaag’-band → ‘LUNCH / DINER’ zoals op de kaart → bosgroen bierblok met Sanctus-lenzen → agendalijst met datumblokken → schermvullende gondelfoto met groene band en logo op de naad → met een groep (zaal en Kluis).
- **Menukaart:** de kaart zelf, met labelblokken, panelen en kaders, in twee doorlopende kolommen op desktop.
- **Alpine Gondel Dining:** de opbouw van de Instagram-campagne V3 (foto, groen vlak, gecentreerde kop met gouden streep, ‘Goed om te weten’ met de eigen lijnillustraties).
- **Groepen:** drie kaarten naast elkaar (in de zaak, de zaal, De Kluis) met personen, prijs en rolstoel, daaronder ‘In de zaak’ en het aanvraagformulier.

## Gecontroleerd tegen de 50 valkuilen

Bewust **niet** gebruikt: gradients, glassmorphism, glow, zwevende vlekken, slagschaduwen, zwart-goud ‘luxe’, nieuwe accentkleuren, Inter/Roboto, labels boven elke kop, tekst-gradients, pillknoppen, overal dezelfde radius, drie identieke USP-kaarten, bento-grids, alles gecentreerd, SaaS-opbouw, badges, iconen boven elk tekstblok, pijltjes achter knoppen, verzonnen reviews of cijfers, stockfoto’s, AI-beeld, carrousels, scrollanimaties, eigen cursor.

Bewuste uitzonderingen, met reden:
- **Vier gelijke tegels** ‘Goed om te weten’ op de gondelpagina: letterlijke vertaling van de carrouselslides 2–5 uit de eigen campagne.
- **Gecentreerde tekst** alleen in het gondel- en seizoensblok, zoals in de posts. Elders links uitgelijnd.
- **Brede kapitalen** (`.ondertitel`) alleen voor korte regels zoals ‘Nieuw in hartje Kerkrade’, zoals in de posts.
- **Cijfers** ‘200+ bieren / 50 wijnen / 3 Sanctus’: komen letterlijk van de eigen menukaart, niet verzonnen.
- **Één foto twee keer:** `team-tap` op home en op Beermonday/werken-bij (andere context, beperkt fotoaanbod).

## Bewegen en reageren (UX-ronde 25-12-2026)

De regel: beweging laat zien waar iets vandaan komt of heen gaat, duurt hooguit een halve seconde en houdt je nooit op. Met ‘minder beweging’ op telefoon of computer staat alles stil.

| Wat je doet | Wat je ziet | Waar |
|---|---|---|
| Naar een andere pagina | De nieuwe pagina schuift als een vel met de gescheurde rand van de menukaart over de vorige, die donkerder wordt. Ga je terug, dan schuift het vel er weer af. De kop en de balk onderin blijven liggen. Klik je op een kaart met een foto, dan reist die foto mee naar zijn plek op het nieuwe vel (met het ronde logo op de rand, als dat er staat), en bij teruggaan weer naar zijn kaart. De video van de gondel wacht dan 1,8 seconde, zodat het beeld dat je aanklikte niet meteen wegspringt. | `css/layout.css` (`@view-transition`), `js/modules/overgang.js`; de richting en de rand komen uit `scripts/build.mjs`. Kaarten: `data-overgang`; de grote foto: `.vt-beeld` |
| Een link aanwijzen of aantikken | De volgende pagina wordt alvast opgehaald | regels in `scripts/build.mjs` (`vooruit`) |
| Klikken als het laden even duurt | Na 0,12 s loopt er een lijntje onder in de knop waar je op klikte | `aria-busy`, `css/components.css` |
| Menu op de telefoon | Groeit als een cirkel uit de menuknop en gaat daar weer in terug. Kies je iets, dan kleurt dat goud en blijft het menu staan tot de nieuwe pagina er is. | `js/modules/navigatie.js` |
| Op een foto tikken | De foto groeit vanaf zijn plek; vegen, knoppen of pijltjestoetsen bladeren | `src/templates/fotos.mjs`, `js/modules/fotos.js` |
| ‘Kijk rond’ (360°) | Idem, en de 360°-foto neemt het naadloos over | `js/modules/rondkijken.js` |
| Op ‘terug’ drukken bij een grote foto | De foto sluit en je blijft op de pagina. Daarna gaat ‘terug’ gewoon naar de vorige pagina. | `terugSluit` in `js/lib/groei.js` |
| Een aanvraagformulier of de keuze voor een gondel in beeld op de telefoon | De vaste balk onderin (Bel, Route, Reserveer) schuift weg en komt daarna terug. Zijn knop zou daar alleen naar hetzelfde stuk springen. | `js/modules/actiebalk.js` |
| Naar beneden scrollen | Telefoon en tablet: de kop schuift weg en komt terug als je bewust omhoog scrolt. Computer: de kop blijft staan, met het menu en ‘Reserveer’ erin. Alleen op de menukaart neemt de balk met Lunch, Diner en Borrel zijn plek in. | `js/modules/kop.js` |
| Springen naar een stuk van de pagina | Dat stuk begint precies onder de kop, zonder reepje van het vorige erboven | `--sprong` in `css/base.css` |

Een browser die een overgang niet kent (Firefox), opent de pagina gewoon.

**Hover:** een streep onder een titel van meer regels raakte de regel eronder. Titels kleuren nu (`.titellink`); strepen staan alleen nog onder losse links in een zin. Een kaart met een foto is in zijn geheel aan te klikken (`.kaart`).

## Formulieren

- **Alleen vragen wat nodig is.** Verplicht: datum, aantal, waarvoor, naam en e-mail. Bij de rest staat ‘(optioneel)’.
- **Twee groepen met een titel:** ‘Je plannen’ (makkelijk, dus eerst) en ‘Je gegevens’. Wat bij elkaar hoort, staat bij elkaar: datum naast tijd. De ruimte binnen een groep is kleiner dan ertussen.
- **Eén signaal per fout:** één zin, bij het veld zelf, die zegt wat je moet doen. Geen lijst onderaan en geen schudbeweging meer.
- **Op het goede moment:** een ingevuld veld dat niet klopt hoor je zodra je verdergaat; een leeg veld pas bij het versturen. De melding verdwijnt zodra het klopt.
- **Label altijd boven het veld**, nooit alleen als voorbeeldtekst erin. Voorbeelden herhalen niet wat je hierboven al invulde.
- **Kiezen in plaats van typen** waar het kan (‘Waarvoor?’ met knoppen), en het juiste toetsenbord op de telefoon.
- **De knop zegt wat er gebeurt** (‘Vraag De Kluis aan’) en is op de telefoon de enige vaste knop in beeld: de balk onderin gaat bij een formulier weg.
- Techniek: `src/templates/velden.mjs` + `js/lib/velden.js`, gedeeld door de aanvragen en de nieuwsbrief.

## Eén keer zeggen

Bij elk onderdeel één plek die het vertelt; de rest verwijst. Datum en titel van een evenement staan niet meer dubbel, tijden staan op Contact in één tabel met één zin over de keuken, en de vergelijking van de drie groepsplekken staat alleen op `/groepen/`. Op de homepage staan de tijden van vandaag op een telefoon alleen in de regel onder de eerste foto, op een breed scherm alleen in de groene band. Het bolletje ervoor: groen is nu open, goud is vandaag nog open, rood is dicht.

In de nakijkronde van 25-12-2026 (avond) gingen er daarom ook af: de lege pagina `/voorwaarden/` (de voet linkt meteen naar de voorwaarden van het loyaltyprogramma), het tweede nieuwsbriefformulier op Over ons (er is er nog één, onder de agenda), het grote Beermondayblok in de agenda (Beermonday staat er gewoon als datum en heeft een eigen pagina), het blok over de tap op de fridge-pagina, ‘Waar groepen De Kluis voor boeken’ op De Kluis de leeftijdsgrens als losse zin naast het NIX18-logo, en de zwevende reserveerknop op de computer (de kop met ‘Reserveer’ blijft daar nu gewoon staan). Op een telefoon herhaalt de voet het menu niet: alleen wat niet in het menu staat, het adres en de tijden.

## Toegankelijkheid in het ontwerp

Contrast gemeten (zie 01). Focus altijd zichtbaar (3 px). Doelen ≥ 24 px (WCAG 2.2). `prefers-reduced-motion` gerespecteerd; er zijn geen animaties die wachten. Allergenen en vegetarische tekens hebben tekstalternatieven. De datumblokken zijn decoratief (`aria-hidden`); de datum staat als tekst eronder.
