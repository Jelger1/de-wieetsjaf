import { esc, html, picture, fmtBedrag } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { keukenSamenvatting } from '../templates/componenten.mjs';

// De Kluis: zakelijke propositie (vergaderen, proeverij, groepsuitje, besloten feest).
// Feiten (aantal personen, zaalhuur, techniek, prijzen voor een vergadering) staan in data/site.json → kluis,
// bevestigd door de eigenaar op 15-12-2026, net als bestellen via QR.
// Er zijn nog geen foto's van De Kluis (docs/12-fotografie-shotlist.md); daarom tonen we hier alleen wat er geserveerd wordt.
// Aanvragen: het formulier stelt een e-mail op in het mailprogramma van de bezoeker (geen opslag op de site).
// Zonder JavaScript staan er een gewone mail- en bellink.
export const KLUIS_SOORTEN = ['Vergadering of overleg', 'Proeverij (bier of wijn)', 'Groepsuitje', 'Besloten feest', 'Iets anders'];

export default function deKluis(ctx) {
  const kruimel = [{ label: 'De Kluis', href: '/de-kluis/' }];
  const s = ctx.site;
  const k = s.kluis;
  const mail = `mailto:${s.email}?subject=${encodeURIComponent('Aanvraag De Kluis')}`;
  const inhoud = html`
${paginakop(ctx, {
    titel: 'De Kluis',
    lead: 'Vergaderen, proeven of samen eten in de oude bankkluis van de Rabobank, onder Dé Wieëtsjaf aan de Markt in Kerkrade.',
    kruimel,
    extra: '<p class="knoppen"><a class="knop" href="#aanvragen" data-meet="kluis_interesse">Vraag De Kluis aan</a></p>',
  })}

<section class="sectie kluis donker" aria-labelledby="kluis-titel">
  <div class="container kluis__raster">
    <div class="kluis__typo" aria-hidden="true"><span>De</span><span>Kluis</span></div>
    <div class="stapel">
      <h2 id="kluis-titel">Een echte <span class="accent streep">bankkluis</span></h2>
      <p class="lead">Dé Wieëtsjaf zit in het voormalige Rabobank-gebouw aan de Markt. De bank is vertrokken, de kluis in de kelder is gebleven. Daar zit je met je gezelschap aan één lange tafel, beneden en apart van de zaak.</p>
      <dl class="feiten">
        <div><dt>Gezelschap</dt><dd>Tot ${k.maxPersonen} personen aan één lange tafel, flexibel in te delen</dd></div>
        <div><dt>Zaalhuur</dt><dd>${fmtBedrag(k.zaalhuur)} als je samen minder dan ${fmtBedrag(k.zaalhuurOnder)} aan eten en drinken besteedt. Daarboven betaal je alleen wat je eet en drinkt</dd></div>
        <div><dt>Techniek</dt><dd>${esc(k.techniek)}</dd></div>
        <div><dt>Vergaderen</dt><dd>Koffie met vlaai ${fmtBedrag(k.vergaderen.koffieVlaai)} p.p., een lunchplank ${fmtBedrag(k.vergaderen.lunchplank)} p.p.</dd></div>
        <div><dt>Bestellen</dt><dd>Eten en drinken bestel je via een QR-code aan tafel</dd></div>
        <div><dt>Keuken</dt><dd>${keukenSamenvatting(ctx.tijden).replace(/^Keuken d/, 'D')}</dd></div>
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
        <p>Bier of wijn proeven met je groep, beneden aan de lange tafel.</p>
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
      <p class="lead">Vul in wat je al weet. Je aanvraag gaat als e-mail naar ${esc(s.email)}; we nemen contact met je op om het rond te maken.</p>
      <form class="aanvraag alleen-js" data-kluisaanvraag data-email="${esc(s.email)}" novalidate>
        <div class="aanvraag__raster">
          <div class="veld"><label for="kl-naam">Naam</label><input class="invoer" id="kl-naam" name="naam" autocomplete="name" required></div>
          <div class="veld"><label for="kl-tel">Telefoon <span class="optioneel">(optioneel)</span></label><input class="invoer" id="kl-tel" name="telefoon" type="tel" autocomplete="tel"></div>
          <div class="veld"><label for="kl-datum">Datum</label><input class="invoer" id="kl-datum" name="datum" type="date" required></div>
          <div class="veld"><label for="kl-tijd">Hoe laat ongeveer? <span class="optioneel">(optioneel)</span></label><input class="invoer" id="kl-tijd" name="tijd" type="time" step="900"></div>
          <div class="veld"><label for="kl-aantal">Aantal personen</label><input class="invoer" id="kl-aantal" name="aantal" type="number" inputmode="numeric" min="1" max="60" required></div>
          <div class="veld"><label for="kl-soort">Waarvoor?</label><select class="invoer" id="kl-soort" name="soort">${KLUIS_SOORTEN.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
        </div>
        <div class="veld"><label for="kl-wensen">Wensen <span class="optioneel">(optioneel)</span></label><textarea class="invoer" id="kl-wensen" name="wensen" rows="4" placeholder="Bijvoorbeeld: lunch voor 12 personen, scherm nodig, één vegetariër"></textarea></div>
        <p class="aanvraag__fout" role="alert" data-kluisfout hidden></p>
        <div class="knoppen"><button class="knop" type="submit">Aanvraag opstellen</button></div>
        <p class="klein">Na de knop opent je mailprogramma met de aanvraag ingevuld. Je verstuurt hem zelf. Opent er niets? Mail dan naar <a href="${esc(mail)}">${esc(s.email)}</a> of bel <a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a>.</p>
      </form>
      <noscript><p><a class="knop" href="${esc(mail)}">Mail je aanvraag</a></p><p class="klein">Vermeld de datum, het aantal personen en waarvoor je De Kluis wilt gebruiken.</p></noscript>
    </div>
    <aside class="kader kluis-aanvraag__bel">
      <p class="kader__kop">Liever even bellen?</p>
      <p>Tijdens openingstijden denken we graag mee: <a href="tel:${s.telefoon.e164}"><strong>${esc(s.telefoon.weergave)}</strong></a>.</p>
      <p style="margin-top:var(--s-3)">Met een groep in de zaak zelf, zonder De Kluis? <a href="/groepen/">Dat kan ook</a>.</p>
    </aside>
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/de-kluis/',
    titel: 'De Kluis: vergaderen in een bankkluis in Kerkrade',
    omschrijving: `Vergaderen, proeven of een besloten feest in de oude Rabobank-kluis onder Dé Wieëtsjaf in Kerkrade. Tot ${k.maxPersonen} personen, met scherm, wifi en airco.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-kluis',
    modules: ['kluisaanvraag'],
  });
}
