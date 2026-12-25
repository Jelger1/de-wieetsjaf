import { esc, html, picture, fmtBedrag } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { keukenSamenvatting } from '../templates/componenten.mjs';
import { aanvraagFormulier } from '../templates/aanvraag.mjs';
import { rondkijken } from '../templates/rondkijken.mjs';

// De Kluis: zakelijke propositie (vergaderen, proeverij, groepsuitje, besloten feest).
// Feiten (aantal personen, zaalhuur, techniek, prijzen voor een vergadering) staan in data/site.json → kluis,
// bevestigd door de eigenaar op 15-12-2026, net als bestellen via QR.
// De ruimte zelf zie je in de 360°-foto's van Filmerij (data/rondkijken.json). Foto's met gasten zijn er nog niet (docs/12-fotografie-shotlist.md).
// Aanvragen: het formulier verstuurt via de Supabase-functie 'aanvraag' (Resend): een mail naar de zaak en een bevestiging naar de gast.
// Lukt dat niet, dan staat de aanvraag klaar om te kopiëren of te mailen. Zonder JavaScript: een mail- en bellink.

export default function deKluis(ctx) {
  const kruimel = [{ label: 'Groepen', href: '/groepen/' }, { label: 'De Kluis', href: '/de-kluis/' }];
  const s = ctx.site;
  const k = s.kluis;
  const inhoud = html`
${paginakop(ctx, {
    titel: 'De Kluis',
    lead: 'Vergaderen, proeven of samen eten in de oude bankkluis van de Rabobank, onder Dé Wieëtsjaf aan de Markt in Kerkrade.',
    kruimel,
    extra: '<p class="knoppen"><a class="knop" href="#aanvragen" data-meet="kluis_interesse">Vraag De Kluis aan</a></p>',
  })}

<section class="sectie rondkijken-sectie" aria-labelledby="rondkijken-titel">
  <div class="container">
    <h2 id="rondkijken-titel">Kijk rond in De Kluis</h2>
    ${rondkijken('kluis', { laden: 'eager', prioriteit: true })}
  </div>
</section>

<section class="sectie kluis donker" aria-labelledby="kluis-titel">
  <div class="container kluis__raster">
    <div class="kluis__typo" aria-hidden="true"><span>De</span><span>Kluis</span></div>
    <div class="stapel">
      <h2 id="kluis-titel">Een echte <span class="accent streep">bankkluis</span></h2>
      <p class="lead">Dé Wieëtsjaf zit in het voormalige Rabobank-gebouw aan de Markt. De bank is vertrokken, de kluis in de kelder is gebleven. Daar zit je met je gezelschap samen aan tafel, beneden en apart van de zaak.</p>
      <dl class="feiten">
        <div><dt>Gezelschap</dt><dd>Tot ${k.maxPersonen} personen</dd></div>
        <div><dt>Opstelling</dt><dd>De tafels staan standaard in een U. Liever anders? Dan zetten we ze neer zoals jij wilt</dd></div>
        <div><dt>Zaalhuur</dt><dd>${fmtBedrag(k.zaalhuur)} als je samen minder dan ${fmtBedrag(k.zaalhuurOnder)} aan eten en drinken besteedt. Daarboven betaal je alleen wat je eet en drinkt</dd></div>
        <div><dt>Techniek</dt><dd>${esc(k.techniek)}</dd></div>
        <div><dt>Vergaderen</dt><dd>Koffie met vlaai ${fmtBedrag(k.vergaderen.koffieVlaai)} p.p., een lunchplank ${fmtBedrag(k.vergaderen.lunchplank)} p.p.</dd></div>
        <div><dt>Bestellen</dt><dd>Eten en drinken bestel je via een QR-code aan tafel</dd></div>
        <div><dt>Keuken</dt><dd>${keukenSamenvatting(ctx.tijden).replace(/^Keuken (.)/, (_, c) => c.toUpperCase())}</dd></div>
        <div><dt>Bereikbaarheid</dt><dd>${esc(s.bereikbaarheid.tekstKluis)} De zaak zelf is wel rolstoelvriendelijk.</dd></div>
        <div><dt>Adres</dt><dd>${esc(s.adres.straat)}, ${esc(s.adres.postcode)} ${esc(s.adres.plaats)}</dd></div>
      </dl>
    </div>
  </div>
</section>

<section class="sectie kluis-gebruik" aria-labelledby="gebruik-titel">
  <div class="container">
    <h2 id="gebruik-titel">Waar groepen De Kluis voor boeken</h2>
    <div class="kluis-gebruik__raster">
      <div class="kluis-gebruik__lijst">
        <h3 class="kop-4">Vergaderen</h3>
        <p>Een overleg, teamdag of bestuursvergadering. Met koffie en vlaai (${fmtBedrag(k.vergaderen.koffieVlaai)} p.p.), een lunchplank tussendoor (${fmtBedrag(k.vergaderen.lunchplank)} p.p.) en je presentatie op het grote scherm.</p>
        <h3 class="kop-4">Proeverij</h3>
        <p>Bier of wijn proeven met je groep, beneden aan tafel.</p>
        <h3 class="kop-4">Groepsuitje</h3>
        <p>Eerst samen iets doen, daarna aan tafel. Bijvoorbeeld na een wandeling door Kerkrade.</p>
        <h3 class="kop-4">Besloten feest</h3>
        <p>Een verjaardag, jubileum of afscheid, in een ruimte waar vroeger het geld van de bank lag.</p>
      </div>
      <div class="kluis-gebruik__beelden">
        <figure>${picture('koffie-gebak', { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 16rem, 45vw' })}<figcaption class="bijschrift">Koffie en gebak</figcaption></figure>
        <figure>${picture('lunchplank', { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 16rem, 45vw' })}<figcaption class="bijschrift">Lunchplank</figcaption></figure>
      </div>
    </div>
  </div>
</section>

<section class="sectie kluis-aanvraag" id="aanvragen" aria-labelledby="aanvraag-titel" data-meetzone="kluis-aanvraag">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="aanvraag-titel">De Kluis aanvragen</h2>
      <p class="lead">Vul in wat je al weet. Je krijgt meteen een bevestiging per mail, en wij nemen contact met je op om het rond te maken.</p>
      ${aanvraagFormulier(ctx, { soort: 'kluis', id: 'kl', wensenVoorbeeld: 'Bijvoorbeeld: lunch voor 12 personen, scherm nodig, één vegetariër' })}
    </div>
    <aside class="kader kluis-aanvraag__bel">
      <p class="kader__kop">Liever even bellen?</p>
      <p>Tijdens openingstijden denken we graag mee: <a href="tel:${s.telefoon.e164}"><strong>${esc(s.telefoon.weergave)}</strong></a>.</p>
      <p style="margin-top:var(--s-3)">Meer ruimte nodig, of een plek zonder trap? Kijk bij <a href="/de-zaal/">de zaal</a>, of eet samen <a href="/groepen/#in-de-zaak">in de zaak</a>.</p>
    </aside>
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/de-kluis/',
    titel: 'De Kluis: vergaderen in een oude bankkluis',
    omschrijving: `Vergaderen, proeven of een besloten feest in de oude Rabobank-kluis onder Dé Wieëtsjaf in Kerkrade. Tot ${k.maxPersonen} personen, met scherm, wifi en airco.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-kluis',
    modules: ['aanvraag', 'rondkijken'],
  });
}
