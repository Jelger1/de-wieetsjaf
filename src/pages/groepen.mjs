import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { aanvraagFormulier } from '../templates/aanvraag.mjs';
import { groepsplekken } from '../templates/componenten.mjs';
import { fotoLink } from '../templates/fotos.mjs';

const VERENIGINGEN = [
  'Kirchröatsjer Vasteloavends Verain (KVV 1936)', 'Koninklijk Kerkraads Mannenkoor St. Lambertus', 'Sjun Jek', 'De Jekke Sjuppe',
  'Slavisch Byzantijns Koor Sobornost', 'Katholiek Vrouwengilde', 'Zangkoor St. Caecilia', 'Schuttersbroederschap St. Sebastianus 1617 Kerkrade',
  'Elektronische Dartvereniging De Wieëtsjaf', 'Dialekverain Kirchröadsjer Plat', 'De Unie Kerkrade', 'Damescomité St. Lambertus',
  'Miranda Carnavals Verain (MCV)', 'ViaViela Kinderopvang', 'FNV', 'Blauw Wiess', 'VVE Beheer Willems',
  'E.K.H. Goudwinde', 'CDJA', 'Verschillende verenigingen van eigenaren',
];

export default function groepen(ctx) {
  const kruimel = [{ label: 'Groepen', href: '/groepen/' }];
  const s = ctx.site;
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Groepen',
    lead: 'Samen eten, vergaderen of een feest geven in Kerkrade? Kies waar je wilt zitten: in de zaak, in de zaal of in De Kluis.',
    kruimel,
  })}

<section class="sectie groep-plekken" aria-label="Waar kun je zitten met een groep?">
  <div class="container">
    ${groepsplekken(ctx)}
  </div>
</section>

<section class="sectie groep-keuze" aria-labelledby="keuze-titel">
  <div class="container stapel">
    <h2 id="keuze-titel">Welke plek past bij jullie?</h2>
    <dl class="feiten">
      <div><dt>Etentje of zakelijke lunch</dt><dd>In de zaak. Liever een eigen ruimte? In de zaal en De Kluis kun je ook eten</dd></div>
      <div><dt>Verjaardag, babyshower of ander feest</dt><dd>De zaal, staand tot ${s.zaal.maxStaand} personen. Zijn jullie met maximaal ${s.kluis.maxPersonen}? Dan kan het ook in De Kluis</dd></div>
      <div id="bedrijven"><dt>Personeelsfeest of borrel</dt><dd>In de zaak, of in een eigen ruimte: de zaal of De Kluis</dd></div>
      <div><dt>Vergadering of training</dt><dd>De Kluis, tot ${s.kluis.maxPersonen} personen, met scherm en speakers. Zijn jullie met meer? Dan de zaal, zittend tot ${s.zaal.maxZittend}</dd></div>
      <div><dt>Bier- of wijnproeverij</dt><dd>De Kluis</dd></div>
      <div><dt>Repetitie van je koor of vereniging</dt><dd>De zaal</dd></div>
    </dl>
  </div>
</section>

<section class="sectie groep-zaak" id="in-de-zaak" aria-labelledby="groep-titel">
  <div class="container raster-7-5">
    <div class="proza stapel">
      <h2 id="groep-titel">Met een groep eten in de zaak</h2>
      <p class="lead">Voor groepen vanaf 10 personen serveren we shared plates: gerechten midden op tafel, om samen van te eten. Onze medewerkers vertellen je graag wat er mogelijk is.</p>
      <ul>
        <li>Iedere tafel krijgt één rekening. Splitsen? Dan stuurt één persoon een Tikkie.</li>
        <li>Allergieën of dieetwensen? Geef ze vooraf door, dan houden we er rekening mee.</li>
        <li>Online reserveren kan tot en met ${s.reserveren.onlineMaxPersonen} personen. Zijn jullie met ${s.reserveren.onlineMaxPersonen + 1} of meer? Bel ons, of vraag een plek aan met het formulier hieronder.</li>
      </ul>
      <div class="knoppen"><a class="knop" href="#aanvragen">Vraag een plek aan</a></div>
    </div>
    ${fotoLink('gasten', { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 24rem, 90vw' })}
  </div>
</section>

<section class="sectie vlak kluis-aanvraag" id="aanvragen" aria-labelledby="aanvraag-titel" data-meetzone="groep-aanvraag">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="aanvraag-titel">Vraag een plek in de zaak aan</h2>
      <p class="lead">Je krijgt meteen een mail dat je aanvraag binnen is. Daarna nemen we contact met je op.</p>
      <p>Liever een eigen ruimte? <a href="/de-zaal/#aanvragen">Vraag de zaal aan</a> of <a href="/de-kluis/#aanvragen">vraag De Kluis aan</a>.</p>
      ${aanvraagFormulier(ctx, { soort: 'groep', id: 'gr', wensenVoorbeeld: 'Bijvoorbeeld: twee kinderstoelen, één glutenvrij' })}
    </div>
    <aside class="kader kluis-aanvraag__bel">
      <p class="kader__kop">Liever even bellen?</p>
      <p>Tijdens openingstijden denken we graag mee: <a href="tel:${s.telefoon.e164}"><strong>${esc(s.telefoon.weergave)}</strong></a>.</p>
    </aside>
  </div>
</section>

<section class="sectie" id="verenigingen" aria-labelledby="ver-titel">
  <div class="container raster-5-7 raster--boven">
    <div class="stapel">
      <h2 id="ver-titel">Stamcafé van Kerkrade</h2>
      <p class="lead">Veel Kerkraadse verenigingen hebben hun vaste plek bij ons. Na de repetitie, de vergadering of de optocht.</p>
      <p>Zoekt jouw vereniging een vaste tafel? <a href="#aanvragen">Laat het ons weten</a>. Liever een ruimte om te repeteren of te vergaderen? <a href="/de-zaal/#aanvragen">Vraag de zaal aan</a>.</p>
    </div>
    <ul class="verenigingen">${VERENIGINGEN.map((v) => `<li>${esc(v)}</li>`)}</ul>
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/groepen/',
    titel: 'Groepen in Kerkrade: eten, feest, vergaderen',
    omschrijving: 'Met een groep naar Dé Wieëtsjaf in Kerkrade: samen eten vanaf 10 personen, een feest in de zaal of vergaderen in De Kluis. Vergelijk de drie plekken.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-groepen',
    modules: ['aanvraag'],
    reserveerAnker: { href: '#aanvragen', tekst: 'Een plek aanvragen', kort: 'Aanvragen' },
  });
}
