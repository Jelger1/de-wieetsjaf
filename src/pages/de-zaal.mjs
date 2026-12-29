import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { aanvraagFormulier } from '../templates/aanvraag.mjs';
import { rondkijken } from '../templates/rondkijken.mjs';
import { fotoLink } from '../templates/fotos.mjs';
import { ruimteJsonLd } from '../templates/seo.mjs';

// De zaal: aparte ruimte met eigen bar, voor groepen, verenigingen en feesten.
// Bevestigd door de opdrachtgever (24-12-2026): eigen bar, scherm en wifi; muziek regelt de gast zelf; bereikbaar met een
// rolstoel; gebruik en tijden in overleg. Van de eigenaar (28-12-2026): zittend 45 en staand 75 personen, en de huur hangt af van
// het soort feest of vergadering. Op 29-12-2026: in de zaal (en De Kluis) kun je ook eten, met verschillende mogelijkheden, en een babyshower
// kan af en toe. De aantallen staan in data/site.json → zaal.
export default function deZaal(ctx) {
  const kruimel = [{ label: 'Groepen', href: '/groepen/' }, { label: 'De zaal', href: '/de-zaal/' }];
  const s = ctx.site;
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Zaal huren in Kerkrade',
    lead: `Zoek je een feestzaal, of een ruimte om te vergaderen of te repeteren? De zaal van Dé Wieëtsjaf ligt aan de Markt in Kerkrade, heeft een eigen bar en is er voor groepen tot ${s.zaal.maxStaand} personen.`,
    kruimel,
    extra: '<p class="knoppen"><a class="knop" href="#aanvragen">Vraag de zaal aan</a></p>',
  })}

<section class="sectie rondkijken-sectie" aria-labelledby="rondkijken-titel">
  <div class="container">
    <h2 id="rondkijken-titel">Kijk rond in de zaal</h2>
    ${rondkijken(ctx, 'zaal', { laden: 'eager', prioriteit: true, overgang: true })}
  </div>
</section>

<section class="sectie zaal-info" aria-labelledby="zaal-info-titel">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="zaal-info-titel">Dit is er in de zaal</h2>
      <dl class="feiten">
        <div><dt>Personen</dt><dd>Zittend tot ${s.zaal.maxZittend}, staand tot ${s.zaal.maxStaand}</dd></div>
        <div><dt>Huur</dt><dd>Hangt af van het soort feest of vergadering. Na je aanvraag hoor je wat het kost</dd></div>
        <div><dt>Aanwezig</dt><dd>Een eigen bar, een scherm en wifi</dd></div>
        <div><dt>Eten</dt><dd>Kan ook in de zaal, er zijn verschillende mogelijkheden. Zet je wensen in je aanvraag</dd></div>
        <div><dt>Waarvoor</dt><dd>Een verjaardag, babyshower of ander feest, een vergadering of bijeenkomst, een repetitie van je koor of vereniging. Iets anders in gedachten? Vraag het ons</dd></div>
        <div><dt>Muziek</dt><dd>Regel je zelf</dd></div>
        <div><dt>Tijden</dt><dd>In overleg</dd></div>
        <div><dt>Rolstoel</dt><dd>De zaal is bereikbaar met een rolstoel</dd></div>
      </dl>
    </div>
    ${fotoLink('zaal-tafel', { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 28rem, 92vw' })}
  </div>
</section>

<section class="sectie vlak kluis-aanvraag" id="aanvragen" aria-labelledby="aanvraag-titel" data-meetzone="zaal-aanvraag">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="aanvraag-titel">De zaal aanvragen</h2>
      <p class="lead">Je krijgt meteen een mail dat je aanvraag binnen is. Daarna nemen we contact met je op.</p>
      ${aanvraagFormulier(ctx, { soort: 'zaal', id: 'za', datumUitleg: 'Elke week of maand? Kies de eerste datum en zet de rest bij Wensen.', wensenVoorbeeld: 'Bijvoorbeeld: eten erbij, scherm nodig, elke dinsdagavond' })}
    </div>
    <aside class="kader kluis-aanvraag__bel">
      <p class="kader__kop">Liever even bellen?</p>
      <p>Tijdens openingstijden denken we graag mee: <a href="tel:${s.telefoon.e164}"><strong>${esc(s.telefoon.weergave)}</strong></a>.</p>
      <p style="margin-top:var(--s-3)">Met maximaal ${s.kluis.maxPersonen} personen kun je ook in <a href="/de-kluis/">De Kluis</a>, de oude bankkluis in de kelder.</p>
    </aside>
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/de-zaal/',
    titel: 'Zaal huren in Kerkrade: feest of vergadering',
    omschrijving: `Zaal huren aan de Markt in Kerkrade, met eigen bar, scherm en wifi. Zittend tot ${s.zaal.maxZittend} personen, staand tot ${s.zaal.maxStaand}. Voor een feest, vergadering of repetitie.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel), ruimteJsonLd(ctx, 'zaal')],
    bodyKlasse: 'pagina-zaal',
    modules: ['aanvraag', 'rondkijken'],
    reserveerAnker: { href: '#aanvragen', tekst: 'De zaal aanvragen', kort: 'Aanvragen' },
  });
}
