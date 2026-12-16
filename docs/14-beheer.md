# 14 · Beheer: zelf de agenda bijhouden

Op **/beheer/** zet het team van Dé Wieëtsjaf zelf evenementen op de website. Er is geen technische kennis nodig. Deel 1 is voor het team, deel 2 is voor wie de website onderhoudt.

- Preview: https://jelger1.github.io/de-wieetsjaf/beheer/
- Na de livegang: https://www.wieetsjaf.nl/beheer/

---

## Deel 1 · Voor het team

### Inloggen
1. Je krijgt een mail van **‘Dé Wieëtsjaf website’** met een knop. Klik erop en kies een wachtwoord (minstens 10 tekens). De knop werkt een uur.
2. Daarna log je in op /beheer/ met je e-mailadres en wachtwoord. Op je eigen telefoon of laptop blijf je ingelogd.
3. De eerste keer krijg je een korte rondleiding van vier stappen.

**Wachtwoord vergeten?** Klik bij het inloggen op *Wachtwoord vergeten of nog geen wachtwoord?*. Je krijgt dan een nieuwe mail.

### Een evenement toevoegen
1. Klik op **Nieuw evenement**.
2. Vul in: titel, korte tekst (één of twee zinnen) en de datum. De rest mag leeg blijven.
3. Ernaast (op je telefoon: met de knop **Voorbeeld**) zie je meteen hoe het eruitziet.
4. Kies een foto uit onze eigen foto’s, of upload er zelf een.
5. Klik op **Opslaan en op de site zetten**. Binnen ongeveer 10 minuten staat het op de site. Bovenin zie je zolang *onderweg naar de site*.

Nog niet klaar? Zet onderaan **Op de site** uit. Dan is het een **concept**: alleen het team ziet het.

### Handig om te weten
- Een rondje met een **?** geeft uitleg. Klik erop.
- **Voorbije evenementen** verdwijnen vanzelf van de site. Je hoeft ze niet weg te halen.
- **Hetzelfde evenement nog een keer?** Klik in de agenda op **Kopiëren** en kies een nieuwe datum.
- **Uitverkocht?** Open het evenement, zet *Uitverkocht* aan en sla op. De reserveerknop verdwijnt dan.
- **Per ongeluk iets verwijderd of veranderd?** Op het **Overzicht** staan de laatste wijzigingen. Klik op *Terugzetten*.
- **Werkt iemand anders tegelijk aan hetzelfde evenement?** Dan krijg je bij het opslaan een vraag. Er raakt niets ongemerkt kwijt.
- **Beermonday** staat er vanzelf in en zie je niet in de lijst. Moet een editie vervallen of verschuiven? Vraag het de beheerder van de website.

### Collega’s toevoegen (alleen eigenaren)
Ga naar **Team**, vul naam en e-mailadres in en kies:
- **Redacteur**: beheert de agenda.
- **Eigenaar**: beheert de agenda én het team.

Iemand weg? Klik bij die persoon op **Toegang intrekken**. Wat diegene in de agenda heeft gezet, blijft staan.

---

## Deel 2 · Voor de onderhouder

### Hoe het werkt
| Onderdeel | Waar |
|---|---|
| Beheerpagina (losse app, geen framework) | `src/pages/beheer.mjs`, `js/beheer/*.js`, `css/beheer.css` |
| Gedeelde regels (datumtekst, controle, opslagvorm) | `js/lib/agenda-regels.js` (ook gebruikt door de bouw en de tests) |
| Database, rechten (RLS), logboek, fotomap | `supabase/beheer/001-beheer.sql` (Supabase-project van de nieuwsbrief) |
| Mails en teambeheer (uitnodigen, wachtwoord vergeten, rol, toegang, publiceren) | Edge Function `beheer`: `supabase/functions/beheer/index.ts` |
| Installeren of bijwerken | `node scripts/beheer/installeer.mjs` (`--controle` = alleen status) |
| Rookproef van de rechten tegen de echte database | `node scripts/beheer/controle.mjs` (tijdelijke testaccounts, ruimt alles op) |
| Agenda ophalen voor de bouw | `node scripts/inhoud-ophalen.mjs`, daarna `node scripts/build.mjs --inhoud` |

**Veiligheid.** In de pagina staat alleen de publieke sleutel (`sb_publishable_…`). Wat iemand mag, bepaalt de database: bezoekers lezen alleen wat op de site staat (zonder teamnotities en namen); alleen mensen in `beheerders` mogen schrijven; alleen eigenaren kunnen via de functie mensen uitnodigen of verwijderen; er is altijd minstens één eigenaar. Registreren kan niet (alleen op uitnodiging). Links in mails worden pas ingewisseld na een klik op de pagina, zodat virusscanners ze niet verbruiken. ‘Wachtwoord vergeten’ geeft altijd hetzelfde antwoord en is begrensd (3 per uur per adres, 40 per uur in totaal). Iemand verwijderen = rij weg én account geblokkeerd.

**Publiceren.** De site blijft statisch. De workflow `.github/workflows/github-pages.yml` kijkt elke 10 minuten of de inhoud in het beheer verschilt van `inhoud-status.json` op de site, en bouwt alleen dan opnieuw. Lukt het ophalen niet, dan stopt de bouw en blijft de vorige versie staan. Geüploade foto’s worden bij de bouw naar de eigen server gehaald (bezoekers laden niets van Supabase).
- **Sneller dan 10 minuten** (optioneel): maak een *fine-grained* GitHub-token met alleen *Actions: read and write* op deze repository, zet het in `.env` als `BEHEER_GITHUB_TOKEN` en draai `node scripts/beheer/installeer.mjs`. Na opslaan start de bouw dan meteen (± 2 minuten).
- **Cloudflare Pages (livegang)**: maak een *Deploy hook* en zet die als `CLOUDFLARE_DEPLOY_HOOK` in `.env`, draai het installatiescript opnieuw. Zet in Cloudflare als bouwcommando `node scripts/inhoud-ophalen.mjs && node scripts/build.mjs --productie --inhoud`. Voor de 10-minutencontrole kan de bestaande GitHub-workflow de hook aanroepen in plaats van naar Pages te publiceren.
- GitHub zet geplande workflows uit na 60 dagen zonder activiteit in de repository. Dan onder *Actions* één keer op *Enable workflow* klikken.

**Lokaal.** `npm run dev` bouwt met `data/agenda.json` (geen internet nodig). Met de echte agenda: `node scripts/inhoud-ophalen.mjs --als-het-kan && node scripts/build.mjs --inhoud`. Het beheer werkt lokaal op http://localhost:4321/beheer/ tegen de echte database: let op wat je opslaat.

**Eerste eigenaren.** Uitnodigen via Team kan alleen als je al eigenaar bent. De eerste eigenaren maak je daarom met `node scripts/beheer/eigenaar-toevoegen.mjs --naam "Voornaam" adres@voorbeeld.nl` (eerst met `--droog` om te zien wat er gebeurt). Het script maakt het account, geeft de rol eigenaar en stuurt dezelfde uitnodigingsmail als het beheer. Ook handig als alle eigenaren hun toegang kwijt zijn.

**Livegang op www.wieetsjaf.nl.** Zet `BEHEER_URL=https://www.wieetsjaf.nl/beheer/` in `.env` en draai `node scripts/beheer/installeer.mjs`. Dat zet de link in de mails en de toegestane adressen goed.

**Tests.** `tests/e2e/beheer.spec.mjs` test inloggen, de link uit de mail, de rondleiding, toevoegen, conflicten, verwijderen met ongedaan maken, team en toegankelijkheid. Supabase wordt daar nagebootst (`tests/e2e/beheer-nep.mjs`). De regels zelf: `tests/unit/agenda-regels.test.mjs`.

**Later uit te breiden** (zelfde opzet, nieuwe `soort` in `site_items`): openingstijden en feestdagen, Beermonday (uitzonderingen, brouwerij per datum), uitgelichte gerechten en drankjes.
