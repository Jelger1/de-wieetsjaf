import { esc, html, picture, fmtBedrag } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { aanvraagFormulier } from '../templates/aanvraag.mjs';
import { rondkijken } from '../templates/rondkijken.mjs';

const VERENIGINGEN = [
  'Kirchroatsjer Vasteloavends Verain (KVV 1936)', 'Koninklijk Kerkraads Mannenkoor St. Lambertus', 'Sjun Jek', 'De Jekke Sjuppe',
  'Slavisch Byzantijns Koor Sobornost', 'Katholieke Vrouwengilde', 'Zangkoor St. Caecilia', 'Schuttersbroederschap St. Sebastianus 1617 Kerkrade',
  'Elektronische Dartvereniging De Wieëtsjaf', 'Kirchroadsjer Dialectverain', 'De Unie Kerkrade', 'Damescomité St. Lambertus',
  'Miranda Carnavals Verain (MCV)', 'ViaViella Kinderopvang', 'FNV', 'Blauw Wiess', 'VVE Beheer Willems',
  'Diverse Verenigingen van Eigenaren', 'E.K.H. Goudwinde', 'CDAJ',
];

export default function groepen(ctx) {
  const kruimel = [{ label: 'Met een groep', href: '/groepen/' }];
  const s = ctx.site;
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Met een groep',
    lead: 'Met collega’s, je vereniging of de hele familie? Je kunt bij ons aanschuiven in de zaak, de zaal aanvragen of samen apart zitten in De Kluis, de oude bankkluis in de kelder.',
    kruimel,
    extra: '<nav aria-label="Op deze pagina"><ul class="springlijst"><li><a href="#groepen">In de zaak</a></li><li><a href="#zaal">De zaal</a></li><li><a href="#kluis">De Kluis</a></li><li><a href="#bedrijven">Bedrijven & kerst</a></li><li><a href="#verenigingen">Verenigingen</a></li><li><a href="#aanvragen">Aanvragen</a></li></ul></nav>',
  })}

<section class="sectie" id="groepen" aria-labelledby="groep-titel">
  <div class="container raster-7-5">
    <div class="proza stapel">
      <h2 id="groep-titel">In de zaak</h2>
      <p class="lead">Voor groepen vanaf 10 personen serveren we shared plates: gerechten midden op tafel, om samen van te eten. Onze medewerkers vertellen je graag wat er mogelijk is.</p>
      <ul>
        <li>Iedere tafel krijgt één rekening. Splitsen? Dan stuurt één persoon een Tikkie.</li>
        <li>Allergieën of dieetwensen? Geef ze vooraf door, dan houden we er rekening mee.</li>
        <li>Online reserveren kan tot en met ${s.reserveren.onlineMaxPersonen} personen. Met ${s.reserveren.onlineMaxPersonen + 1} personen of meer reserveer je telefonisch of via het <a href="#aanvragen">aanvraagformulier</a>, dan kijken we samen wat er kan.</li>
      </ul>
      <div class="knoppen"><a class="knop" href="tel:${s.telefoon.e164}">Bel ${esc(s.telefoon.weergave)}</a><a class="knop knop--rand" href="#aanvragen">Of vraag het online aan</a></div>
    </div>
    ${picture('gasten', { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 24rem, 90vw' })}
  </div>
</section>

<section class="sectie rondkijken-sectie" id="zaal" aria-labelledby="rondkijken-titel">
  <div class="container">
    <div class="raster-5-7 zaal">
      <div class="stapel">
        <h2 id="rondkijken-titel">De zaal</h2>
        <p class="lead">Van een repetitie met je koor tot een feest: in de zaal kan veel, altijd in overleg. Laat weten met hoeveel mensen jullie komen en wat jullie willen doen.</p>
        <div class="knoppen"><a class="knop" href="#aanvragen" data-kies-wens="We willen graag de zaal.">Vraag de zaal aan</a></div>
      </div>
      <dl class="feiten">
        <div><dt>Aanwezig</dt><dd>Een eigen bar, een scherm en wifi</dd></div>
        <div><dt>Muziek</dt><dd>Regel je zelf</dd></div>
        <div><dt>Tijden</dt><dd>In overleg</dd></div>
        <div><dt>Rolstoel</dt><dd>De zaal is bereikbaar met een rolstoel</dd></div>
      </dl>
    </div>
    ${rondkijken('zaal')}
  </div>
</section>

<section class="sectie--krap kluis-verwijzing donker" id="kluis" aria-labelledby="kluis-titel">
  <div class="container kluis-verwijzing__binnen">
    <div class="stapel">
      <h2 id="kluis-titel" class="kop-3">Liever apart? <span class="accent">De Kluis</span></h2>
      <p>In de oude bankkluis onder de zaak zit je met tot ${s.kluis.maxPersonen} personen samen aan tafel, met scherm, speakers, wifi en airco. Vanaf ${fmtBedrag(s.kluis.zaalhuurOnder)} aan eten en drinken betaal je geen zaalhuur. De Kluis is alleen via een trap bereikbaar; de zaak zelf is rolstoelvriendelijk.</p>
    </div>
    <a class="knop" href="/de-kluis/">Bekijk De Kluis</a>
  </div>
</section>

<section class="sectie bedrijven" id="bedrijven" aria-labelledby="bedrijf-titel">
  <div class="container">
    <div class="paneel bedrijven__paneel">
      <h2 class="paneel__titel" id="bedrijf-titel">Bedrijven & kerst</h2>
      <p class="lead">Een kerstborrel met het team, een personeelsfeest of een zakelijke lunch. Vertel ons met hoeveel mensen jullie komen en wat jullie zoeken, dan maken we een voorstel.</p>
      <p style="margin-top:var(--s-4)"><a class="tekstlink" href="#aanvragen" data-kies-doel="Bedrijfsfeest of kerstborrel">Vraag de mogelijkheden aan</a></p>
    </div>
  </div>
</section>

<section class="sectie" id="verenigingen" aria-labelledby="ver-titel">
  <div class="container raster-5-7">
    <div class="stapel">
      <h2 id="ver-titel">Stamcafé van Kerkrade</h2>
      <p class="lead">Veel Kerkraadse verenigingen hebben hun vaste plek bij ons. Na de repetitie, de vergadering of de optocht.</p>
      <p>Zoekt jouw vereniging een vaste plek? <a href="#aanvragen" data-kies-doel="Vereniging">Laat het ons weten</a>.</p>
    </div>
    <ul class="verenigingen">${VERENIGINGEN.map((v) => `<li>${esc(v)}</li>`)}</ul>
  </div>
</section>

<section class="sectie kluis-aanvraag" id="aanvragen" aria-labelledby="aanvraag-titel" data-meetzone="groep-aanvraag">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="aanvraag-titel">Groep aanvragen</h2>
      <p class="lead">Vul in wat je al weet. Je krijgt meteen een bevestiging per mail, en wij nemen contact met je op om het rond te maken.</p>
      ${aanvraagFormulier(ctx, { soort: 'groep', id: 'gr', wensenVoorbeeld: 'Bijvoorbeeld: verjaardag, 14 personen, twee kinderen, één glutenvrij' })}
    </div>
    <aside class="kader kluis-aanvraag__bel">
      <p class="kader__kop">Liever even bellen?</p>
      <p>Tijdens openingstijden denken we graag mee: <a href="tel:${s.telefoon.e164}"><strong>${esc(s.telefoon.weergave)}</strong></a>.</p>
      <p style="margin-top:var(--s-3)">Apart zitten met je groep? Kijk bij <a href="/de-kluis/">De Kluis</a>.</p>
    </aside>
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/groepen/',
    titel: 'Met een groep eten in Kerkrade',
    omschrijving: 'Met een groep bij Dé Wieëtsjaf in Kerkrade: shared plates vanaf 10 personen, kerstborrels en personeelsfeesten, of apart in De Kluis, de oude bankkluis.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-groepen',
    modules: ['aanvraag', 'rondkijken'],
  });
}
