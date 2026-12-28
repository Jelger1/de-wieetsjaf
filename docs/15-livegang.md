# Livegang www.wieetsjaf.nl: stappenplan

*Opgesteld 16-12-2026, bijgewerkt 24-12-2026.*

**Stand 24-12-2026:**
- ✔ Toegang tot Versio is er (account overgedragen door Rai, met akkoord van Micha).
- ✔ DNS-lijst uit Versio vergeleken met de tabel hieronder: compleet. DNSSEC staat uit.
- ✔ **Stap 1 is klaar:** wieetsjaf.nl staat in het Cloudflare-account van JelgersDesign (Free, status ‘pending’) met alle 23 regels op DNS only. De nameservers van Cloudflare geven op alle 23 hetzelfde antwoord als die van Versio.
- ✔ **Akkoord van Micha (24-12-2026):** live mag vandaag, de privacyverklaring is goed, aanvragen voor De Kluis en groepen gaan naar info@ (staat al zo ingesteld).
- ✔ **LIVE sinds 24-12-2026, ± 14.56 uur** via de korte route hieronder (alleen www). Gecontroleerd: 27 pagina's op telefoon en computer, alle 655 doorverwijzingen, mail-records, reserveerknop, formulieren (niets verstuurd) en het inlogscherm van het beheer. `BEHEER_URL` staat op www.
- ✔ **Nieuwsbrief (24-12-2026):** `NIEUWSBRIEF_PAGINA_URL` staat op `https://www.wieetsjaf.nl/nieuwsbrief/`, functies opnieuw geplaatst. Afmelden en bevestigen getest met verzonnen codes. Links in al verstuurde mails gaan nu ook naar de echte site.
- Een enkele internetprovider kan op 24-12 tot ± 19.30 uur nog de oude site tonen.
- ✔ Micha uitgenodigd voor het beheer: uitlegmail verstuurd op 27-12-2026. Met de knop in die mail vraagt Micha zelf een link aan om een wachtwoord te kiezen (die link werkt een uur; daarna gewoon opnieuw aanvragen).
- Google Bedrijfsprofiel: doet de zaak zelf. Links op Instagram en Facebook kloppen al.
- **Les voor een volgende keer:** het certificaat bleef 4,5 uur op ‘pending’ staan, ook toen de DNS al goed was. Eén keer `cf pages projects domains edit www.wieetsjaf.nl --project-name wieetsjaf` gaf het binnen een halve minuut. Doe dat pas als alle nameservers het nieuwe A-antwoord geven, en niet herhaald achter elkaar.
- **Waarom omzetten bij Versio langer duurt (gemeten 24-12-2026):** de nameservers kregen de wijziging pas na ± 45 minuten, en onthouden daarna oude antwoorden per soort vraag, steeds met de volle bewaartijd (4 uur). Een oud antwoord kan zo tot 2 × de bewaartijd blijven rondgaan. Versio kan dat geheugen legen (‘DNS-cache wissen voor www.wieetsjaf.nl’). Het certificaat komt pas als Google overal het nieuwe antwoord krijgt.
- ⏳ Back-up van de oude site: nog niet compleet (184 van 27.570 bestanden, geen database).

## Korte route: alleen www omzetten (gekozen op 24-12-2026)

De nameservers, de mail en het kale domein wieetsjaf.nl blijven bij Versio. Alleen www gaat naar de nieuwe site. Het kale domein stuurt via de oude server door naar www.

1. ✔ `www.wieetsjaf.nl` is als custom domain aan het Pages-project `wieetsjaf` gekoppeld (`cf pages projects domains create wieetsjaf --name www.wieetsjaf.nl`). Dit moet vóór de DNS-wijziging gebeuren, anders krijgen bezoekers fout 522.
2. `LIVE: 'ja'` in `.github/workflows/github-pages.yml`, pushen en wachten tot GitHub Actions groen is.
3. In Versio, DNS beheer van wieetsjaf.nl, direct achter elkaar: verwijder **AAAA www**, verwijder **A www** en voeg toe: **CNAME**, naam `www`, waarde `wieetsjaf.pages.dev`, TTL **600**. Niet treuzelen tussen verwijderen en toevoegen: wie dan net kijkt, kan ‘bestaat niet’ langer onthouden (negatieve bewaartijd van de zone is 24 uur).
4. Cloudflare vraagt het certificaat aan zodra de CNAME zichtbaar is. Tot dan kan de site een foutmelding geven.
5. Controleren met `node scripts/livegang-controle.mjs --alles` en daarna stap 3.5 en stap 4 hieronder.

**Terugdraaien:** verwijder de CNAME www en zet terug: A www `185.182.56.184` en AAAA www `2a0b:7280:200:0:428:98ff:fe00:d9f`. Dat werkt binnen ongeveer 10 minuten (de TTL van de CNAME). De oude TTL van 4 uur speelt daarbij geen rol; die zorgt alleen dat sommige bezoekers na het omzetten nog maximaal 4 uur de oude site zien.

**Later (vóór 24-01-2027): nameservers naar Cloudflare** (stap 2). Dan verloopt het certificaat van wieetsjaf.nl op de oude server, en dat kan zich waarschijnlijk niet verlengen nu www ergens anders heen wijst. In deze volgorde (stand van 28-12-2026):

1. Zet in de Cloudflare-zone www om naar CNAME `wieetsjaf.pages.dev`. Daar staan nu nog de oude A- en AAAA-regel in.
2. Zet de twee regels van Google erbij: TXT `wieetsjaf.nl` met de waarde die in Versio achter `google-site-verification=` staat, en CNAME `l2a5wqwr2bum` naar `gv-xhvnbylhraqgxn.dv.googlehosted.com`. Ze zijn na het overnemen in Versio gezet, dus Cloudflare kent ze nog niet.
3. Vergelijk alle regels nog één keer met Versio. Pas daarna vervang je bij Versio de drie nameservers door `blair.ns.cloudflare.com` en `glen.ns.cloudflare.com`.
4. Kijk de site, www, het kale domein en de mail na. Het hostingpakket bij Versio blijft nodig: daar draait de mail.

De mail van Cloudflare ‘wieetsjaf.nl is not benefiting from our network’ gaat hierover en is geen storing.

---

De overstap gaat in twee losse stappen:

1. Eerst gaat alleen het **adresboek van het domein (DNS)** naar Cloudflare, met precies dezelfde instellingen als nu. Bezoekers en mail merken daar niets van.
2. Pas daarna, op een rustig moment, gaat de **website** om naar de nieuwe site.

Zo komt de mail nooit in gevaar, en elke stap is binnen een paar minuten terug te draaien.

**Controle, op elk moment:** `node scripts/livegang-controle.mjs`. Het script alleen leest, verandert niets en verstuurt niets. Het laat zien:
- waar de nameservers staan;
- of alle mail- en nieuwsbriefrecords nog kloppen;
- welke site er op www.wieetsjaf.nl draait.

Na de livegang draai je het met `--alles`. Dan controleert het ook alle 655 doorverwijzingen van oude adressen.

---

## Huidige situatie (opgevraagd 16-12-2026)

- **Domein:** wieetsjaf.nl, geregistreerd sinds 2008.
  - Beheer via Versio (registrar Realtime Register).
  - De houder is afgeschermd: navragen bij Rai.
  - **Geen DNSSEC**, dus de nameservers kun je zonder extra stap omzetten.
- **Nameservers:** ns-j.dns.versio.nl, ns-k.dns.versio.eu en ns-r.dns.versio.be.
- **Server:** de oude website én de mail draaien op dezelfde Versio-server: `185.182.56.184` / `2a0b:7280:200:0:428:98ff:fe00:d9f`.
- **Oude site:** WordPress op Apache, met een Let's Encrypt-certificaat voor wieetsjaf.nl en www. Het adres wieetsjaf.nl stuurt al door naar https://www.wieetsjaf.nl/.
- **Certificaat van de mailserver:** die heeft een eigen certificaat (`*.axc.eu`), los van de website. Het omzetten van de website raakt de mail dus niet.

| Naam | Type | Waarde | Waarvoor | Bij de overstap |
|---|---|---|---|---|
| wieetsjaf.nl | A | 185.182.56.184 | oude website | stap 3: wordt doorverwijzing naar www |
| wieetsjaf.nl | AAAA | 2a0b:7280:200:0:428:98ff:fe00:d9f | oude website | stap 3: idem |
| www | A | 185.182.56.184 | oude website | stap 3: wordt de nieuwe site |
| www | AAAA | 2a0b:7280:200:0:428:98ff:fe00:d9f | oude website | stap 3: idem |
| wieetsjaf.nl | MX | 10 mail.wieetsjaf.nl | mail ontvangen (info@) | **blijft** |
| wieetsjaf.nl | TXT | `v=spf1 a mx ip4:185.182.56.184 a:spf.spamexperts.axc.nl -all` | SPF | **blijft** |
| mail | A + AAAA | server (zie boven) | mailserver | **blijft** |
| smtp | A + AAAA | server | uitgaande mail | **blijft** |
| pop | A + AAAA | server | mail ophalen | **blijft** |
| ftp | A + AAAA | server | bestanden op de oude hosting | **blijft** |
| _dmarc | TXT | `v=DMARC1; p=none;` | DMARC | **blijft** |
| resend._domainkey | TXT | `p=MIGfMA0…` (volledig in `scripts/livegang-controle.mjs`) | handtekening nieuwsbrief en sitemails (Resend) | **blijft** |
| send | MX | 10 feedback-smtp.eu-west-1.amazonses.com | nieuwsbrief: bounces | **blijft** |
| send | TXT | `v=spf1 include:amazonses.com ~all` | nieuwsbrief: SPF | **blijft** |
| rsend | CNAME | send.forge.rmta.net | nieuwsbrief (Resend) | **blijft** |
| links | CNAME | links2.resend-dns.com | nieuwsbrief: klikmeting | **blijft** |

De lijst in Versio (24-12-2026) bevat daarnaast alleen `localhost` (A 127.0.0.1 en AAAA ::1) en `dmarc` zonder streepje ervoor (dubbel, doet niets). Ze zijn meegenomen naar Cloudflare. De mailserver heeft geen eigen DKIM-sleutel.

**Drie extra domeinen** in hetzelfde Versio-account: dewieetsjaf.nl, cafeinkerkrade.nl en cafedewieetsjaf.nl. Ze staan op de oude server en sturen elk adres, met pad, door (302) naar https://www.wieetsjaf.nl. Ze hebben eigen nameservers en een eigen certificaat. Bij de overstap hoeft daar niets te veranderen, zolang het hostingpakket blijft lopen. Controleer ze na stap 3.

---

## Stap 0. Voorbereiden (zodra de toegang tot Versio er is)

1. **Inloggen bij Versio.** Wijzig meteen het wachtwoord en zet tweestapsverificatie aan.
2. **DNS-records vastleggen.** Ga naar het DNS-beheer van wieetsjaf.nl en maak een export of screenshots van **alle** records. Vergelijk ze met de tabel hierboven. Records die extra zijn, komen erbij: in deze tabel en in `MOET_BLIJVEN` in `scripts/livegang-controle.mjs`.
3. **Mailadressen noteren.** Schrijf op welke mailboxen en doorstuuradressen er zijn (info@, nieuwsbrief@ …), zodat je ze na stap 2 kunt testen.
4. **Back-up van de oude site downloaden:** WordPress, en vooral `wp-content/uploads` met de originele foto's (punt 40).
5. **Moment kiezen voor stap 3:**
   - een rustige ochtend, niet tijdens de kerstdrukte;
   - niet op een dag dat er een nieuwsbrief uitgaat;
   - met akkoord van Micha.

## Stap 1. Domein toevoegen in Cloudflare (nog niets live) ✔ gedaan op 24-12-2026

www en wieetsjaf.nl hebben in Cloudflare een TTL van 5 minuten (bij Versio 4 uur), zodat omzetten en terugdraaien in stap 3 snel gaat.

1. Ga in het Cloudflare-account van JelgersDesign naar **Add a domain**. Vul `wieetsjaf.nl` in en kies het gratis abonnement (**Free**).
2. Cloudflare leest de bestaande records zelf in. **Vergelijk dat met de tabel** en vul aan wat ontbreekt. Vaak missen `resend._domainkey`, `_dmarc`, `send`, `rsend` en `links`.
3. **Zet alle records op ‘DNS only’ (grijze wolk)**, ook wieetsjaf.nl en www. Dan werken de oude site (met zijn eigen certificaat) en de mail precies zoals nu.
4. **Instellingen voor de zone:**
   - **Scrape Shield → Email Address Obfuscation: uit.** Anders zet Cloudflare een script in de pagina's dat onze beveiliging blokkeert, en raken de mailto-links in de war.
   - **Rocket Loader: uit** (staat standaard uit).
   - **Always Use HTTPS: aan.** Werkt pas zodra de site zelf via Cloudflare loopt (stap 3).
   - **Web Analytics:** niet automatisch laten invoegen.
5. Cloudflare geeft twee nameservers (`…ns.cloudflare.com`). Noteer ze. De status ‘Pending Nameserver Update’ is normaal.

Er verandert nog niets.

## Stap 2. Nameservers omzetten (mail en website blijven draaien)

1. Zet in Versio de nameservers van wieetsjaf.nl op de twee namen van Cloudflare.
   - **Laat de DNS-zone bij Versio staan en maak hem niet leeg: dat is je terugweg.**
   - Het hostingpakket **niet** opzeggen: de mail draait erop.
2. SIDN verwerkt dit meestal binnen een uur. Na 24 tot 48 uur is het overal zichtbaar. Cloudflare mailt zodra de zone ‘Active’ is.
3. **Controle:** draai `node scripts/livegang-controle.mjs`. Bij beide resolvers moeten de nameservers op Cloudflare staan, en elke mail- en nieuwsbriefregel moet een ✔ hebben.
4. **Mail testen:**
   - Stuur een mail van Gmail naar info@ en antwoord terug.
   - Vraag in het beheer ‘Wachtwoord vergeten’ aan voor je eigen account. Die mail gaat via Resend vanaf beheer@wieetsjaf.nl.
   - Draai in de map `nieuwsbrief` het script `node scripts/controleer.mjs`. Dat controleert of het domein in Resend in orde is.
5. **Wacht minstens een dag** voordat je aan stap 3 begint.

**Terugdraaien:** zet in Versio de oude nameservers terug: ns-j.dns.versio.nl, ns-k.dns.versio.eu en ns-r.dns.versio.be.

## Stap 3. Website omzetten (de eigenlijke livegang, ± 30 minuten)

1. **Echte bouw aanzetten.** Zet in `.github/workflows/github-pages.yml` de regel `LIVE: 'nee'` op `'ja'` en push.
   - De taak ‘cloudflare’ bouwt de site dan indexeerbaar, met www.wieetsjaf.nl als adres.
   - Wacht tot GitHub Actions groen is.
   - De kopie op wieetsjaf.pages.dev blijft buiten Google: in de echte bouw zet `_headers` daar zelf noindex op. Getest op 16-12-2026.
2. **www koppelen.**
   - Ga in Cloudflare naar Workers & Pages → **wieetsjaf** → **Custom domains** → **Set up a custom domain**, en vul `www.wieetsjaf.nl` in.
   - Cloudflare vervangt de A- en AAAA-regel van www door een CNAME naar wieetsjaf.pages.dev. Ga daarmee akkoord.
   - Het certificaat staat er binnen een paar minuten.
3. **wieetsjaf.nl koppelen en doorsturen.**
   - Voeg ook `wieetsjaf.nl` toe als custom domain. Cloudflare vervangt dan de A- en AAAA-regel.
   - Maak daarna bij Rules → **Redirect Rules** een regel met de template ‘Redirect from root to WWW’: 301, pad en ?-deel blijven behouden.
   - Het SPF-record blijft goed. Het bevat naast `a` ook `mx` en het IP-adres van de mailserver, dus de mailserver mag blijven mailen.
4. **Controleren.**
   - Draai `node scripts/livegang-controle.mjs --alles`. Alles moet ✔ zijn.
   - Loop daarna op je telefoon de site na:
     - de home;
     - Reserveren: het Guestplan-venster opent (geen echte reservering maken);
     - de bierkaart;
     - het formulier van De Kluis;
     - aanmelden voor de nieuwsbrief met je eigen adres;
     - inloggen op /beheer/.
5. **Beheer, formulieren en nieuwsbrief op het echte adres zetten.**
   - **Beheer:** zet in `.env` `BEHEER_URL=https://www.wieetsjaf.nl/beheer/` en draai `node scripts/beheer/installeer.mjs`. Dan kloppen de links in de uitnodigings- en wachtwoordmails.
   - **Nieuwsbrief:** zet in `nieuwsbrief/.env` `NIEUWSBRIEF_PAGINA_URL=https://www.wieetsjaf.nl/nieuwsbrief/` en draai in die map `node scripts/functies-plaatsen.mjs`.
     - **Laat de GitHub-preview online staan.** De afmeldlinks in nieuwsbrieven die al verstuurd zijn, wijzen daarnaartoe.
   - **Aanvragen:** gaan sinds 24-12-2026 naar info@wieetsjaf.nl.

**Terugdraaien:**
- Verwijder in Cloudflare de twee custom domains.
- Zet www en wieetsjaf.nl terug op de A- en AAAA-regels van de server, met DNS only.
- Zet de Redirect Rule uit.
- Zet `LIVE` weer op `'nee'`.

De oude site staat onaangeroerd bij Versio en is binnen een paar minuten terug.

## Stap 4. Dezelfde dag

- ✔ **Google Search Console (24-12-2026):** Domeinproperty `wieetsjaf.nl` geverifieerd en `https://www.wieetsjaf.nl/sitemap.xml` ingestuurd, in het Google-account van JelgersDesign. **Laat deze twee DNS-regels staan, ook bij de verhuizing van de nameservers** (ze moeten dan nog in de Cloudflare-zone gezet worden): TXT `wieetsjaf.nl` = `google-site-verification=…` en CNAME `l2a5wqwr2bum` → `gv-xhvnbylhraqgxn.dv.googlehosted.com`. Reserve: een HTML-tag kan in `data/integraties.json` → `zoekmachines.googleVerificatie`. De oude adressen `/sitemap_index.xml` en `/wp-sitemap.xml` sturen door.
- **Google Bedrijfsprofiel:** de links voor website, menu (`/menukaart/`) en reserveren bijwerken.
- **Lopende Meta-advertenties (gondel) en de links in de bio's op Instagram en Facebook:** klik ze allemaal aan. Ze moeten op de juiste pagina uitkomen, niet op een 404 of de home.
- **Meta Pixel:** staat al aan sinds 17-12-2026 (ook op wieetsjaf.pages.dev). Haal nu in `data/integraties.json` `wieetsjaf.pages.dev` uit `metaPixel.domeinen` en push; zet in Events Manager bij *Verkeersmachtigingen* alleen nog wieetsjaf.nl. Controleer daarna op je telefoon of de cookiemelding verschijnt, en met *Gebeurtenissen testen* in Meta Events Manager of PageView binnenkomt. Meer in docs/09, ‘Meta Pixel’.
- **Guestplan en Untappd:** doen ze het niet op het nieuwe domein (op pages.dev werkten ze wel), vraag dan bij hen of het domein toegevoegd moet worden.

## Stap 5. Daarna

- **Eerste week:** kijk in Search Console bij ‘Pagina's’ of er 404's zijn. Vul `data/redirects.json` aan en laat de bouw opnieuw draaien.
- **Na 4 tot 6 weken:** bekijk het 404-rapport nog een keer.
- **Oude WordPress:** laat die minstens 3 maanden staan, als terugweg en voor de foto's. **Het hostingpakket blijft zolang de mail erop draait.** Mail naar een andere aanbieder verhuizen is een apart project.
- **Certificaat van de oude site:** het Let's Encrypt-certificaat op de Versio-hosting kan zich niet meer verlengen, want het domein wijst daar niet meer naartoe. Een melding van Versio daarover kun je negeren.
- **Later, als het rustig is:**
  - DMARC strenger maken (`p=quarantine`) nadat je de rapporten hebt bekeken;
  - `a` uit het SPF-record halen;
  - Wieetsjaf B.V. als houder van het domein (punt 40).

## Technische aantekeningen

- **Doorverwijzingen.** Cloudflare Pages telt elke regel die in `_redirects` ná een regel met `*` of `:naam` staat als dynamische regel. Daarvan zijn er maar 100 toegestaan, en wat daarboven zit negeert Cloudflare zonder melding. Tot 16-12-2026 werkten daardoor 229 oude adressen zonder slash aan het eind niet. Ook ging bijvoorbeeld `/category/beermonday` naar /agenda/ in plaats van /agenda/beermonday/. De bouw zet de vaste regels nu eerst. Getest: 655 van de 655 kloppen.
- **Testplaatsingen.** Een testversie op een eigen pages.dev-adres maak je met `npx wrangler pages deploy … --branch <naam>`. Verwijder die daarna weer met `cf pages projects deployments delete`.
