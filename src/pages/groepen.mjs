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
    lead: 'Met collega’s, je vereniging of de hele familie? Kies waar je wilt zitten: in de zaak, in de zaal of in De Kluis.',
    kruimel,
  })}

<section class="sectie groep-plekken" aria-label="Waar kun je zitten met een groep?">
  <div class="container">
    ${groepsplekken(ctx)}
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
      <p id="bedrijven">Met je bedrijf? Een personeelsfeest, een zakelijke lunch of een borrel met het team kan ook.</p>
      <div class="knoppen"><a class="knop" href="#aanvragen">Vraag een plek aan</a></div>
    </div>
    ${fotoLink('gasten', { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 24rem, 90vw' })}
  </div>
</section>

<section class="sectie vlak kluis-aanvraag" id="aanvragen" aria-labelledby="aanvraag-titel" data-meetzone="groep-aanvraag">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="aanvraag-titel">Vraag een plek aan</h2>
      <p class="lead">Je krijgt meteen een mail dat je aanvraag binnen is. Daarna nemen we contact met je op.</p>
      ${aanvraagFormulier(ctx, { soort: 'groep', id: 'gr', wensenVoorbeeld: 'Bijvoorbeeld: twee kinderstoelen, één glutenvrij' })}
    </div>
    <aside class="kader kluis-aanvraag__bel">
      <p class="kader__kop">Liever even bellen?</p>
      <p>Tijdens openingstijden denken we graag mee: <a href="tel:${s.telefoon.e164}"><strong>${esc(s.telefoon.weergave)}</strong></a>.</p>
      <p style="margin-top:var(--s-3)"><a href="/de-zaal/#aanvragen">De zaal</a> of <a href="/de-kluis/#aanvragen">De Kluis</a> aanvragen? Dat doe je op de pagina van die ruimte.</p>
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
    titel: 'Groepen: samen eten, zaal of Kluis',
    omschrijving: 'Met een groep naar Dé Wieëtsjaf in Kerkrade: samen eten in de zaak vanaf 10 personen, een feest in de zaal of vergaderen in De Kluis, de oude bankkluis.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-groepen',
    modules: ['aanvraag'],
    reserveerAnker: { href: '#aanvragen', tekst: 'Een plek aanvragen', kort: 'Aanvragen' },
  });
}
