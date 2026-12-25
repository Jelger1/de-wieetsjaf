import { esc, html, picture } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { nieuwsbriefBlok, nieuwsbriefAan } from '../templates/nieuwsbrief.mjs';
import { fotoLink, fotosKijker } from '../templates/fotos.mjs';

export default function overOns(ctx) {
  const kruimel = [{ label: 'Over ons', href: '/over-ons/' }];
  const s = ctx.site;
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Over Dé Wieëtsjaf',
    lead: `Sinds ${s.sinds} een vaste plek aan de Markt in Kerkrade. Inmiddels in het oude Rabobank-pand, zeven dagen per week open voor lunch, diner, borrel en feest.`,
    kruimel,
  })}

<section class="sectie verhaal">
  <div class="container verhaal__raster">
    <div class="proza stapel">
      <p class="lead">Je komt bij ons lunchen, dineren of een biertje drinken, en veel Kerkraadse verenigingen hebben hier hun vaste plek. Tegenwoordig zitten we in het voormalige Rabobank-gebouw. De kluis van de bank ligt nog in de kelder: daar vergaderen en eten nu <a href="/de-kluis/">groepen</a>.</p>
      <p>Midden in de zaak staat de <a href="/walk-in-fridge/">walk-in fridge</a>, een koelcel met ${esc(s.aanbod.bieren)} bieren en ${esc(s.aanbod.wijnen)} wijnen. Je loopt er zelf naar binnen om je fles uit te kiezen. Aan de bar zitten ${s.aanbod.tappunten} tappunten.</p>
      <p>Op de kaart staan klassiekers als het Limburgs zuurvlees naar lokaal recept en de Wieëtsjaf burger van Heuvel Angus, naast gerechten die met het seizoen meegaan. Ons brood komt van huisbakkerij Curfs.</p>
      <p>We zijn echte bier- en wijnfanaten. Daarom hebben we met Brouwerij Rolduc onze eigen Sanctus-bieren laten brouwen, en schenken we twee eigen wijnen: de Cuvée Dé Wieëtsjaf.</p>
    </div>
    <div class="verhaal__beelden">
      ${picture('interieur-neon', { klasse: 'foto foto--32', sizes: '(min-width: 64rem) 30rem, 100vw' })}
      ${picture('team-dienblad', { klasse: 'foto foto--45 foto--scheur verhaal__klein', sizes: '(min-width: 64rem) 13rem, 45vw' })}
    </div>
  </div>
</section>

<section class="sectie--krap impressie" aria-labelledby="imp-titel">
  <div class="container">
    <h2 id="imp-titel" class="kop-3">Een kijkje binnen</h2>
    <ul class="impressie__raster" data-fotos>
      <li>${fotoLink('interieur-zaal', { klasse: 'foto foto--43', sizes: '(min-width: 64rem) 24rem, 50vw' })}</li>
      <li>${fotoLink('team-wijnwand', { klasse: 'foto foto--23', sizes: '(min-width: 64rem) 16rem, 50vw' })}</li>
      <li>${fotoLink('interieur-muur', { klasse: 'foto foto--43', sizes: '(min-width: 64rem) 24rem, 50vw' })}</li>
      <li>${fotoLink('lunchplank', { klasse: 'foto foto--23', sizes: '(min-width: 64rem) 16rem, 50vw' })}</li>
      <li>${fotoLink('interieur-tap', { klasse: 'foto foto--43', sizes: '(min-width: 64rem) 24rem, 50vw' })}</li>
      <li>${fotoLink('cocktails', { klasse: 'foto foto--23', sizes: '(min-width: 64rem) 16rem, 50vw' })}</li>
    </ul>
    ${fotosKijker()}
    <p style="margin-top:var(--s-4)">Zelf rondkijken? Dat kan in <a href="/walk-in-fridge/#rondkijken">de walk-in fridge</a>, <a href="/de-zaal/">de zaal</a> en <a href="/de-kluis/">De Kluis</a>.</p>
  </div>
</section>

<section class="sectie wandelen" id="wandelen" aria-labelledby="wandel-titel">
  <div class="container raster-7-5">
    <div class="proza stapel">
      <h2 id="wandel-titel">Wandelaars en fietsers</h2>
      <p class="lead">Veel wandelroutes door Zuid-Limburg komen langs Kerkrade. Begin je tocht met koffie en vlaai, of sluit hem af met een koud speciaalbier of een warme maaltijd op ons terras.</p>
      <p>Op <a href="https://wandelgidszuidlimburg.com/?s=wieetsjaf&amp;submit=Go" rel="noopener">Wandelgids Zuid-Limburg</a> vind je honderden routes door het Zuid-Limburgse landschap.</p>
      <div class="kader">
        <p class="kader__kop">Voordeel voor wandelaars</p>
        <p>Via Smart Market vind je aanbiedingen voor wandelaars bij Dé Wieëtsjaf.</p>
        <p style="margin-top:var(--s-3)"><a class="knop knop--rand" href="https://www.smart-market.nl/search?q=wieetsjaf&amp;options%5Bprefix%5D=last" rel="noopener">Bekijk de aanbiedingen</a></p>
      </div>
    </div>
    ${picture('koffie-gebak', { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 22rem, 90vw' })}
  </div>
</section>

${nieuwsbriefBlok(ctx, { id: 'nb', donker: true })}

${s.vacature?.open ? `<section class="sectie">
  <div class="container stapel">
    <h2 class="kop-3">Werken bij Dé Wieëtsjaf</h2>
    <p>Enthousiast over speciaalbier en gastvrijheid? <a href="/werken-bij/">Bekijk de vacature</a>.</p>
  </div>
</section>` : ''}`;

  return pagina(ctx, {
    pad: '/over-ons/',
    titel: 'Over ons: sinds 2008 aan de Markt in Kerkrade',
    omschrijving: `Sinds 2008 aan de Markt in Kerkrade, nu in het oude Rabobank-gebouw: restaurant, café, De Kluis en een walk-in fridge met ${s.aanbod.bieren} bieren.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-over',
    modules: ['fotos', ...(nieuwsbriefAan(ctx) ? ['nieuwsbrief-aanmelden'] : [])],
  });
}
