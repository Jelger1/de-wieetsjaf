# 13 · Benchmark horecawebsites

*Onderzoek december 2026 voor de verbeterronde. Ontwerpprincipes, geen kopieën: er is geen ontwerp, tekst of beeld van deze sites overgenomen.*

## Wat we ermee deden

| Patroon uit de benchmark | Op de site van Dé Wieëtsjaf |
|---|---|
| Reserveerknop in de kop en herhaald; korte knop op mobiel | Kop (desktop), vaste actiebalk Bel · Route · Reserveer (mobiel), knoppen na elk relevant blok |
| HTML-menukaart met categorieën, prijzen, legenda; pdf hooguit als extra | Bestond al; nu met de papieren kaart als optionele pdf en betere prijsweergave op mobiel |
| Taplijst-teaser met een concreet getal | Homepage: ‘19 tappunten aan de bar’ met link naar de bierkaart |
| Genummerde taplijst met ‘bijgewerkt op’ | Klaar in de Untappd-koppeling (tapnummer, stijl, ABV, prijs, ‘laatst bijgewerkt’); wacht op het API-token |
| Gebouwgeschiedenis concreet maken (The Ned, Post-Plaza); niet verzwijgen (Haagsche Bierkluis) | Homepage, Over ons en /de-kluis/ noemen het Rabobank-gebouw en de kluis in de kelder. Welke originele details er nog zijn: gevraagd aan de eigenaar (punt 28) |
| Zaalpagina met capaciteit, voorzieningen en een aanvraagformulier | /de-kluis/ met feiten, gebruik en formulier (datum, tijd, aantal, soort, wensen) |
| Vaste weekavond als eigen merk | Beermonday met eigen pagina, eerstvolgende editie groot |
| Arrangement: formule, prijs, dagen, boekknop | /high-wine/ toont de formule; prijs en data volgen zodra bekend (punt 30) |
| Eerlijk over beperkingen | Open punten 28 (bereikbaarheid De Kluis) en 32 (afrekenen in de fridge) |
| Vermijden: verouderde live-lijsten, splashpagina’s, pop-ups, banners boven de hero | Bierkaart toont ‘mogelijk niet actueel’ bij oude data; geen splash, geen banners. Sinds 29-12-2026 wel één kaart onderin voor de nieuwsbrief, op zijn vroegst na 20 seconden (zie 09) |

Niet overgenomen: ‘drie USP-kaarten’ op de homepage (voorstel uit het onderzoek). Dat is precies het generieke kaartenraster dat we wilden vermijden; de drie kenmerken krijgen elk een eigen blok in een eigen opbouw.

---

Peildatum: 1 december 2026.

**Werkwijze en beperking.** Ik heb de pagina's opgehaald als ruwe HTML (curl) en als tekst (WebFetch). Ik heb ze niet gerenderd: browserautomatisering met screenshots werd geweigerd. Uitspraken over beeld, witruimte en animaties komen dus uit de broncode: CSS-klassen, geladen scripts en alt-teksten. Het visuele resultaat heb ik niet gezien.

## 1. Onderzochte sites

| # | Site | URL | Categorie | Waarom gekozen |
|---|---|---|---|---|
| 1 | Dishoom | https://www.dishoom.com/ | Moderne brasserie, digitale menukaart, mobiel (UK) | HTML-menu's, groepspagina, mobiele navigatie |
| 2 | Hawksmoor | https://thehawksmoor.com/ | Professioneel restaurant, private dining (UK) | Boekflow, zalen, vaste maandagavond |
| 3 | The Ned | https://www.thened.com/london | Historisch: voormalige Midland Bank (UK) | Bankerfgoed en kluisbar |
| 4 | Post-Plaza | https://www.post-plaza.nl/ | Voormalig postkantoor en bankgebouw; High Tea, High Wine & High Beer (NL) | Arrangementen en vergaderzalen in een historisch pand |
| 5 | Haagsche Bierkluis | https://www.haagschebierkluis.nl/ | Speciaalbiercafé in voormalig bankgebouw (NL) | Ligt het dichtst bij het concept van Dé Wieëtsjaf |
| 6 | Proeflokaal Arendsnest | https://www.arendsnest.nl/ | Speciaalbiercafé, 52 tapbieren (NL) | Taplijst via Untappd-embed |
| 7 | In de Wildeman | https://www.indewildeman.nl/ | Speciaalbiercafé (NL) | Taplijst-teaser, proeverij, FAQ |
| 8 | Restaurant De Kas | https://restaurantdekas.com/nl/tuin | Professioneel restaurant in kas uit 1926 (NL) | Reserveerregels, groepsruimte |
| 9 | Café-Restaurant Amsterdam | https://cradam.nl/ | Brasserie in pompgebouw uit 1900 (NL) | Praktische info, PDF-menu's (tegenvoorbeeld) |
| 10 | Oostwegel Collection | https://www.oostwegelcollection.nl/private-dining-zuid-limburg | Private dining Zuid-Limburg (NL) | Regionale referentie, zalen met capaciteit |
| 11 | ChurchKey | https://www.churchkeydc.com/ | Craft beer bar, ongeveer 50 drafts (US) | Taplijst als PDF, vaste bieravonden |
| 12 | The Euston Tap | https://eustontap.com/beer-list | Bierbar (UK) | Genummerde taplijst, verouderde tijdstempel |

**Niet (volledig) kunnen openen:**
- Moeder Lambic (moederlambic.be): HTTP 403.
- Craft Beer Co: het domein staat te koop.
- Mother Kelly's: alleen navigatie plus geïnjecteerde spamtekst, daarom niet gebruikt.
- hopduvel.be: is nu een festivalsite.
- The Ned: de inhoud wordt met JavaScript opgebouwd. Ik las alleen de JSON in de bron.
- ChurchKey: de draft-PDF kon ik niet uitlezen, alleen de metadata.
- Oostwegel: de arrangementkaarten toonden alleen "Loading...".

## 2. Observaties per site

### Dishoom
Bron: https://www.dishoom.com/, /menu/all-day-main/, /reservations/, /group-feasts/
- **Homepage:** h1 is een sfeerzin; schermvullende sticky hero met twee knoppen ("View menus", "Book a table"). Daarna seizoensblok, scrollvideo's, recepten, awards, Visit Us, nieuwsbrief: lang en seizoenszwaar.
- **Mobiel:** korte "Book"-knop in de header; menu als schermvullende panelen per onderdeel met knoppenbalk onderin.
- **Reserveerbeleid in gewone taal:** "Book a table anytime before 6pm", "After 6pm, groups of six or more may book", "we keep most of our tables for walk-ins".
- **Menukaart:** elke kaart een eigen HTML-pagina (All Day, Drinks, Vegan…); prijs direct achter de naam ("Vada Pau 7.50"), beschrijving eronder; codes (V)/(Ve)/(S) met legenda en link "View allergens".
- **Groepen:** capaciteit en dagdelen per ruimte ("seats up to 45"), per kaart "View menu" + "Make an enquiry"; "Breakfast Feast £22 per person".
- **Interactie:** vaste "Listen in"-geluidsknop, carrousels, scrollvideo; hoe opdringerig dat oogt, kon ik niet zien.

### Hawksmoor
Bron: https://thehawksmoor.com/, /book-a-table/, /private-dining/, /locations/airstreet/food/menu/
- **Homepage:** h1 met video → What's cooking (o.a. **BYO Wine Mondays**, met eigen pagina /byo/) → Menus → Restaurants → Group dining → Find us → FAQ met 13 vragen ("Do I need to book?", "Is there a dress code?").
- **Boeken:** "Book a Table" in de header en herhaald; Tripleseat, eerst lunch of diner kiezen; "15 or fewer… instant confirmation", grotere groepen naar het eventsteam; toegankelijkheidsnotitie per vestiging.
- **Menu:** HTML met dropdown "Choose a restaurant"; prijzen zonder valutateken, steaks per 100 g; allergenentekst plus Allergy Policy-PDF.
- **Private dining:** "NO HIRE FEE AND FLEXIBLE MINIMUM SPENDS", capaciteit per locatie ("Private Dining – 20"), "PERFECT FOR"-lijstjes, "MAKE AN ENQUIRY" na bijna elke sectie.
- **Beeld en pop-ups:** alt-teksten tonen gedeelde tafels, mensen en interieurs; vier pop-upmodals in de markup (trigger niet gezien).

### The Ned (Londen)
Bron: https://www.thened.com/london, /london/restaurants, /london/restaurants/lutyens-grill (broncode)
- **Bankerfgoed concreet** ("former Midland Bank headquarters"): "separated by 92 verdite columns and rows of Grade I-listed walnut banking counters". Lutyens Grill zit in "the former Bank Manager's office".
- **De kluis:** "a late-night bar in the original bank vault", verkocht als exclusief ledenvoordeel.
- **Restaurantpagina:** ankernavigatie "About | Booking | Menus | Gallery"; boekingsdropdown in de header (OpenTable per restaurant).
- **Menu's:** geïllustreerde kaarten met "VIEW MENU", die naar PDF's per menutype leiden.

### Post-Plaza (Leeuwarden)
Bron: https://www.post-plaza.nl/, /restaurant/high-wine, /high-tea, /events/ruimtes
- **Arrangementen in de hoofdnavigatie:** High Tea, High Wine & High Beer, Ruimtes, Aanvraagformulier.
- **High Wine & High Beer:** de kop bevat de formule "4 gerechtjes + 4 wijnen of bieren". Vier gerechten, "€ 39 p.p.", per variant een Zenchef-link. Ontbreekt: dagen, minimum, dieetopties.
- **High Tea:** "tussen 12:00 en 17:00 uur voor € 32 p.p.", "Ook vegetarisch mogelijk".
- **Ruimtes:** de pagina opent met de geschiedenis: "het voormalige Postkantoor en Bankgebouw van Leeuwarden". Elke zaal krijgt naam, m² en een verhaal ("Plugzaal – 140m2… vroeger wel 30 dames die al het telefoonverkeer… regelden"), met twee knoppen: "Bekijk vergaderruimte" en "Reserveer vergaderruimte". Capaciteit in personen zag ik niet.
- **Fout:** de knop "BEKIJK DE RUIMTES" op de homepage linkt naar een beta-domein (post-plaza.beta.becurious.com).

### Haagsche Bierkluis (Den Haag)
Bron: https://www.haagschebierkluis.nl/, /menu/, /groepen-en-events/
- **Homepage:** vacaturebanner boven alles, dan h1, over ons, highlights ("Beer & Bites" €32.50 p.p.), Groepen & Events (twee keer), Instagram-feed, footer met tijden. Geen reserveerknop (Zenchef alleen voor de cadeaubon).
- **Bankverleden niet verteld** op homepage of groepspagina; alleen de naam verwijst naar een kluis.
- **Menu:** in HTML (Lunch, Diner, Bites, Bier, Groepen). Bieren zijn per stijl gegroepeerd met de labels (TAP), (FLES) of (BLIK) en prijzen per maat ("20cl 4.00 | 25cl 4.40 | 50cl 8.60"). Geen allergenen, alleen (V).
- **Groepen:** een formulier met datum, type evenement, aantal gasten en wensen/apparatuur. Capaciteit en prijzen ontbreken.
- **Mobiel:** header-iconen voor bellen, mailen en kaart plus hamburger "MENU".

### Proeflokaal Arendsnest (Amsterdam)
Bron: https://www.arendsnest.nl/, /onze-menus/ (plus de bron van de Untappd-embed)
- **Homepage met concrete getallen:** "52 tapbieren", ongeveer 50 fles- en blikbieren, proeverijen op aanvraag in "De Gulpener Kamer". De openingstijden staan in de footer ("Zon t/m Do: 12:00 – 00:00"). Geen reserveerknop.
- **Taplijst:** via een Untappd for Business-embed. De HTML van die embed bevat tabs (Op Tap, Flessen & Blikken, Snacks, Other beverages) en "Updated on Nov 30, 8:15 PM CET". Bieren zijn genummerd ("1. Two Chefs Pils"), met stijl, ABV, soms IBU, brouwerij en plaats, een uitklapbare "More Info" en prijzen per maat ("30cl Draft € 5.15 / 50cl € 8.55").

### In de Wildeman (Amsterdam)
Bron: https://www.indewildeman.nl/, /bierkaart
- **Homepage-teaser:** "Huidige Taplijst (18 wisselende tapbieren)" met knop "Bekijk huidige Taplijst".
- **Bierkaart:** "wordt live bijgehouden via Untappd". In de bron staat alleen "Actuele bierkaart laden...", dus zonder JavaScript ziet de gast niets.
- **Proeverij en borrel:** blok "Met vrienden, familie of collega's" met "Informatie & Aanvragen"; FAQ met "Kan ik reserveren?"; sluitbare vacaturebanner bovenaan.

### Restaurant De Kas (Amsterdam)
Bron: https://restaurantdekas.com/, /nl/tuin, /nl/menu, /nl/reserveren, /nl/groepen-
- **Splashpagina:** de root toont alleen een tagline en een taalkeuze. Dat is een extra klik vóór de inhoud.
- **Menu:** HTML per aantal gangen ("Menu 5 gerechten: € 86") plus PDF's; heldere dieetzin en wat de keuken níet kan.
- **Reserveren:** tot 12 personen online, 13–20 in de Tuinzaal; "vanaf 7 personen… aanbetaling van 50,- per persoon", annuleren tot 10:00/15:00. Laadt Zenchef- én Formitable-scripts (actieve widget niet gezien).
- **Groepen eerlijk:** Tuinzaal "niet volledig geluiddicht", geen live muziek; buy-out tot 140 gasten.

### Café-Restaurant Amsterdam
Bron: https://cradam.nl/
- **One-pager:** operationele melding → Menukaarten → Reserveren → Historie → Contact.
- **Alle kaarten zijn PDF's (11 stuks):** avond, lunch, groep, wijn, "Schatkaart", bier, kinderen, vegan, allergenen, cocktails.
- **Reserveren:** eerst "Wilt u, voordat u reserveert, onderstaande tekst even zorgvuldig doorlezen?", dan "TELEFONISCH RESERVEREN" en "ONLINE RESERVEREN" (extern, Tebi).
- **Sterk:** keukentijden apart, OV en parkeren; historie feitelijk (pompgebouw uit 1900, dieselmotor staat nog in het restaurant).

### Oostwegel Collection (Zuid-Limburg)
Bron: https://www.oostwegelcollection.nl/, /private-dining-zuid-limburg, /arrangementen
- **Header:** knoppen "Vind een hotelkamer" en "Reserveer".
- **Private dining:** zalen met naam en capaciteit ("Torentje… maximaal acht personen", "Baron van Dopff 16 tot 20", "2 tot 60 personen"), plus mergelgrotten en "Een menu op maat". Knoppen "Vraag een offerte aan" (pop-upformulier) en "Ontdek de zalen"; zes FAQ-vragen.
- **Arrangementen:** filters op bestemming en categorie (Culinair, Groep…). De kaarten kwamen niet door ("Loading..."), dus prijzen heb ik niet gezien.

### ChurchKey (Washington DC)
Bron: https://www.churchkeydc.com/, /private-events
- **Draftlijst als PDF ("drafts + drinks"):** de metadata toont "CK Draft 11.29.26" (bijgewerkt twee dagen vóór de peildatum). De inhoud zelf kon ik niet uitlezen.
- **Openingstijden per dag:** "Monday | 4pm until 12am".
- **Vaste formats:** "KICK THE KEGS: $5 DRAFTS ON SUNDAY NIGHTS… 6:00 to 10". Bij Happy Hour spreekt de site zichzelf tegen: "Nightly" tegenover "Monday - Friday".
- **Private events:** ruimtes met capaciteit en tijden (Chef's Room "22 standing or 18 seated"); "REQUEST A PRIVATE EVENT" (Tripleseat) plus e-mail met vooringevuld onderwerp.

### The Euston Tap (Londen)
Bron: https://eustontap.com/, /beer-list
- **Taplijst in HTML:** Keg 01–10 en Cask 01–05, telkens tapnummer, ABV, brouwerij en bier. Compact en makkelijk te scannen.
- **Verouderd en kapot:** op 1 december staat er "Last updated 24th August at 15:04". En op de pagina staat zichtbare foutmeldingstekst van de Twitter-widget ("Sorry, there was a problem…").

*Monk's Café, Philadelphia (aanvullend; bron https://www.monkscafe.com/ en /on-tap):* de homepage opent met HOURS en "We Welcome our Guests on a Walk-In Basis". /on-tap toont "Updated: Monday, November 30, 2026", met per bier herkomstland, beschrijving en ABV.

## 3. Patronen die werken

1. **Reserveerknop altijd in de header, en herhaald na contentblokken.** Gezien bij Dishoom, Hawksmoor en Oostwegel. Op mobiel als aparte korte knop: "Book" bij Dishoom.
2. **Reserveerbeleid in gewone taal naast de knop:** walk-ins, online maximum, aanbetaling, annuleringsgrens. Dishoom, De Kas, Hawksmoor en CRadam.
3. **HTML-menukaart met categorieën, prijs direct bij het gerecht en dieetcodes met legenda, plus een route naar allergenen.** Dishoom en Hawksmoor; Haagsche Bierkluis heeft wel een HTML-kaart, maar zonder allergeneninfo.
4. **Taplijst als levende lijst** met tapnummer, brouwerij, stijl, ABV, prijs per maat en "bijgewerkt op". Arendsnest (Untappd) heeft dit compleet; Euston Tap (nummers) en Monk's (datum) elk een deel.
5. **Taplijst-teaser met een concreet getal op de homepage:** "18 wisselende tapbieren", "25 Beers On Tap", "52 tapbieren". In de Wildeman, Monk's en Arendsnest.
6. **Gebouwgeschiedenis als concrete details per ruimte**, niet als algemene tekst. The Ned (banking counters, het kantoor van de bankdirecteur), Post-Plaza (Plugzaal) en CRadam (dieselmotor).
7. **Arrangementpagina:** formule in de kop, wat inbegrepen is, prijs p.p. en een directe boeklink. Post-Plaza (High Wine/High Beer, High Tea) en Dishoom (Breakfast Feast).
8. **Zaalkaarten** met naam, capaciteit of m², geschikte gelegenheden en twee knoppen (bekijken/aanvragen). Hawksmoor, Post-Plaza, Dishoom, Oostwegel en ChurchKey.
9. **Eerlijk over beperkingen:** "niet volledig geluiddicht" (De Kas), niet rolstoeltoegankelijk (Hawksmoor), wat de keuken niet kan (De Kas).
10. **Vaste weekavond als eigen merk met dag, tijd en aanbod.** BYO Wine Mondays (Hawksmoor), Kick the Kegs (ChurchKey).
11. **FAQ over boeken, prijs, kinderen en dresscode.** Hawksmoor, Oostwegel en In de Wildeman.
12. **Snelle acties in de mobiele header:** bellen, mailen en route (Haagsche Bierkluis), een korte "Book"-knop (Dishoom).

## 4. Patronen om te vermijden

1. **Menukaarten alleen als PDF:** 11 PDF's bij CRadam; ook bij The Ned en de ChurchKey-draftlijst. Een PDF kun je niet filteren, en de ChurchKey-PDF kon ik niet eens uitlezen.
2. **Verouderde of kapotte live-elementen:** "Last updated 24th August" en een zichtbare Twitter-fout (Euston Tap), "Loading..."-kaarten (Oostwegel) en een taplijst die zonder JavaScript leeg blijft (In de Wildeman).
3. **Het unieke gebouw niet uitleggen.** De Haagsche Bierkluis zit in een bankgebouw en vertelt dat nergens.
4. **Drempels vóór de inhoud of de actie:** een splashpagina met taalkeuze (De Kas), "lees eerst deze tekst" vóór het reserveren (CRadam), vacaturebanners boven de hero (Haagsche Bierkluis, In de Wildeman).
5. **Arrangement- en zaalpagina's zonder praktische info:** geen dagen, minimum of dieetinfo bij de High Wine (Post-Plaza), geen capaciteit of prijs bij groepen (Haagsche Bierkluis), alleen m² bij de zalen (Post-Plaza).
6. **Inconsistenties en technische slordigheid:** "Nightly" tegenover "Mon–Fri" (ChurchKey), een link naar een beta-domein (Post-Plaza), meerdere boekingsscripts tegelijk geladen (De Kas).
7. **Veel pop-ups:** vier modals in de markup bij Hawksmoor. Hoe ze zich gedragen, heb ik niet gezien.

## 5. Vertaling naar Dé Wieëtsjaf

1. **Homepage.** Eerste scherm: één positioneringszin plus "Reserveer" en "Bekijk de taplijst". Daaronder een strook "Vandaag" (open tot …, keuken tot …, eerstvolgende Beermonday). Dan drie USP-kaarten (walk-in fridge, 19 tappunten, de kluis), menu, arrangementen, praktische info: 6 à 7 secties. Het gondelconcept is één wisselbaar seizoensblok.
2. **Reserveren.** "Reserveer" altijd in de header; op mobiel een onderbalk Bel / Route / Reserveer. Naast de widget 3 à 4 regels beleid (online maximum, walk-ins aan de bar, aanbetaling/annulering, groepen via formulier). Geen leestekst vóór de knop.
3. **Menukaart.** HTML met meescrollende categoriechips (Lunch, Diner, Bites, Dessert, Kids), prijzen rechts uitgelijnd in tabulaire cijfers, V/VG-codes met legenda en een vaste allergenenregel. PDF hooguit als extra download.
4. **Taplijst.** 19 regels, genummerd zoals de tappen aan de bar: brouwerij, stijl, ABV, prijs per maat, "bijgewerkt op". Bron Untappd for Business of eigen JSON, met statische terugval als het script faalt; verouderde lijst toont geen datum maar "vraag aan de bar". Homepage-teaser "19 tappen · bijgewerkt vandaag".
5. **/walk-in-fridge/.** Leg het concept uit in drie stappen (loop de koeling in, kies, laat inschenken of afrekenen) met de getallen (~200 bieren, 50 wijnen). Gebruik categorieën in plaats van een volledige lijst. Toon een foto van gasten ín de koeling. Knoppen: Reserveer en Taplijst.
6. **/de-kluis/.** Vertel het Rabobank-verhaal concreet, zoals The Ned en Post-Plaza: welke details zijn nog origineel? De zaalkaart geeft capaciteit in personen (opstelling), voorzieningen, dagdelen, "vanaf"-prijs en wat inbegrepen is, plus eerlijke beperkingen. Het formulier vraagt datum, dagdeel, aantal, type bijeenkomst en wensen.
7. **/high-wine/.** De formule in de kop (aantal gerechtjes en wijnen), de prijs p.p., dagen en tijden, het minimum aantal personen, dieetopties en een directe boekknop. Overweeg een bier-variant, zoals Post-Plaza dat doet; dat sluit aan op de 19 tappen.
8. **Beermonday.** De eerstvolgende editie staat groot bovenaan: datum, thema of brouwer, tijd, prijs en of je moet reserveren. Daaronder het archief van eerdere edities. Op de homepage een terugkerende kaart, zoals BYO Wine Mondays bij Hawksmoor.
9. **Praktische info.** Openingstijden per dag met de keukentijden apart, parkeren en OV, toegankelijkheid en betaalwijze. Overal dezelfde bron, zodat er geen tegenstrijdigheden ontstaan.
10. **Animatie en ruis.** Hooguit een subtiele reveal bij het scrollen. Geen splashpagina, geen pop-up bij binnenkomst en geen autoplay-geluid. Vacatures horen in de footer.
