import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { fotoLink } from '../templates/fotos.mjs';
import { keukenSamenvatting } from '../templates/componenten.mjs';
import { wandelroutes } from '../lib/wandelroute.mjs';
import { STANDAARD_VERTREK, terugOm, vertrektijden } from '../../js/lib/wandel-regels.js';

// Wandelroutes van Wandelgids Euregio die je bij Dé Wieëtsjaf kunt beginnen (30-12-2026, nagekeken in de routebeschrijvingen).
// De teksten, kaarten en routes zijn beschermd (auteursrecht en databankenrecht van de maker): hier dus alleen eigen woorden,
// afstand en tijd, en links naar zijn bestanden. Neem niets over zonder zijn toestemming.
// 'punt': het punt in de beschrijving waar je begint als je bij Dé Wieëtsjaf start. Zonder punt begint de route bij de deur.
// De beschrijving eindigt dan op de parkeerplaats waar hij ook begint ('parkeerplaats'): daar loop je verder met punt 1.
// 'minuten': de looptijd uit de beschrijving (2.25 uur = 2 uur en 25 minuten).
const ROUTES = [
  {
    nummer: 1820, slug: 'speurtocht', naam: 'Speurtocht voor kinderen', km: '4,9', minuten: 80,
    tekst: 'Met vragen voor onderweg, voor kinderen van de basisschool. Je loopt door het stadspark, langs Kasteel Erenstein en door het Hambos.',
    pdf: 'https://e.pcloud.link/publink/show?code=XZCtfiZNqS93X5iVHhuXIinjnMEB0yuQ417', kaart: '200002019-67c0667c08/1820',
  },
  {
    nummer: 1760, slug: 'mijnroute', naam: 'Mijnroute', km: '5', minuten: 75,
    tekst: 'Je komt langs Schacht Nulland en het Discovery Museum, en loopt over bospaadjes door het Hambos.',
    pdf: 'https://e.pcloud.link/publink/show?code=XZD3BiZt3b0at6mJqzQOYHgx5EIl58dlgJX', kaart: '200001959-2885228854/1760',
  },
  {
    nummer: 1651, slug: 'stuwmeer-en-hambos', naam: 'Stuwmeer en Hambos', km: '8,7', minuten: 120, punt: 5, parkeerplaats: 'bij Hoeve Nieuw Ehrenstein',
    tekst: 'Je loopt door het stadspark, langs Kasteel Erenstein en stuwmeer Cranenweyer, en door het Hambos weer omhoog naar de Markt.',
    pdf: 'https://e.pcloud.link/publink/show?code=XZGy2iZzuYzFUo9vnpvQKW15jAOO7gFMShk', kaart: '200001847-a30eaa30eb/1651',
  },
  {
    nummer: 1723, slug: 'anstelvallei', naam: 'Anstelvallei en Kasteel Erenstein', km: '10,3', minuten: 145, punt: 6, parkeerplaats: 'bij Kasteel Erenstein',
    tekst: 'De langste route. Je loopt door het Hambos en de Anstelvallei, langs Kasteel Erenstein, Hoeve Nieuw Ehrenstein en stuwmeer Cranenweyer.',
    pdf: 'https://e.pcloud.link/publink/show?code=XZPiBiZb5RuME7DucFqL1yloG070X08VoMV', kaart: '200001920-03caa03cac/1723',
  },
];
export const looptijd = (m) => `${Math.floor(m / 60)} uur${m % 60 ? ` en ${m % 60} minuten` : ''}`;
const LANGSTE = Math.max(...ROUTES.map((r) => r.minuten));
const KAARTEN = 'https://1f6650393b.clvaw-cdnwnd.com/ba8cc7f01bc7c757b29ecfd7029b5ac5/';
const WANDELGIDS = 'https://www.wandelgidseuregio.nl/';

/** De routes zoals de site ze toont. Een route met een eigen pagina begint altijd bij de deur en heeft de afstand van daaruit;
    dan is ‘begin bij punt 5’ niet meer nodig. 'href': de eigen pagina, of anders de plek in de lijst op /wandelen/. */
export function routesNu(ctx) {
  const eigen = new Map(wandelroutes(ctx).map((r) => [r.nummer, r]));
  return ROUTES.map((r) => {
    const e = eigen.get(r.nummer);
    return e ? { ...r, km: e.km, minuten: e.minuten, punt: 0, eigen: true, href: `/wandelen/${e.slug}/` } : { ...r, href: `/wandelen/#${r.slug}` };
  });
}

export default function wandelen(ctx) {
  const kruimel = [{ label: 'Over ons', href: '/over-ons/' }, { label: 'Wandelen', href: '/wandelen/' }];
  // Routes met een eigen pagina en pdf (nu alleen in een lokale proefbouw, tot de maker toestemming geeft)
  const routes = routesNu(ctx);
  const tijden = vertrektijden(ctx.tijden.keuken, LANGSTE);
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Wandelen in Kerkrade',
    lead: 'Vier gratis wandelroutes die je bij ons aan de Markt kunt beginnen. Aan het eind ben je weer terug bij Dé Wieëtsjaf.',
    kruimel,
  })}

<section class="sectie" aria-labelledby="routes-titel">
  <div class="container">
    <h2 id="routes-titel">Kies je route</h2>
    <div class="routes__vertrek" data-vertrek-keuze hidden>
      <div class="veld"><label for="vertrek">Hoe laat vertrek je?</label>
        <select class="invoer" id="vertrek">${tijden.map((t) => `<option value="${t}"${t === STANDAARD_VERTREK ? ' selected' : ''}>${t.replace(':', '.')}&nbsp;uur</option>`)}</select></div>
      <p class="sr-only" role="status"></p>
    </div>
    <p class="routes__keuken">Bij elke route zie je hoe laat je ongeveer terug bent. ${keukenSamenvatting(ctx.tijden)}.</p>
    <ul class="routes">
      ${routes.map((r) => `<li class="route" id="${r.slug}">
        <div class="route__tekst">
          <h3>${esc(r.naam)}</h3>
          <p class="route__maat"><strong>${r.km} km</strong>, ongeveer ${looptijd(r.minuten)}</p>
          <p class="route__terug">Vertrek om <span data-vertrek>${STANDAARD_VERTREK.replace(':', '.')}</span>&nbsp;uur, <strong>terug rond <span data-terug="${r.minuten}">${terugOm(STANDAARD_VERTREK, r.minuten)}</span>&nbsp;uur</strong></p>
          <p>${esc(r.tekst)}</p>
          <p>${r.punt ? `Begin bij punt ${r.punt} van de beschrijving: daar sta je bij ons op de Markt. De beschrijving eindigt op de parkeerplaats ${esc(r.parkeerplaats)}. Loop daar verder met punt 1, dan kom je weer bij ons uit.` : 'De route begint bij ons voor de deur.'}</p>
        </div>
        <p class="knoppen route__links">
          ${r.eigen ? `<a class="knop" href="${r.href}">Bekijk de route<span class="sr-only"> ${esc(r.naam)}</span></a>
          <a class="knop knop--rand" href="/assets/wandelen/${r.slug}.pdf" download="Wandelroute ${esc(r.naam)} - Dé Wieëtsjaf.pdf">Download om te printen</a>` : `<a class="knop" href="${r.pdf}" rel="noopener">Beschrijving<span class="sr-only"> van ${esc(r.naam)} (pdf)</span></a>
          <a class="knop knop--rand" href="${KAARTEN}${r.kaart}.html" rel="noopener">Kaart<span class="sr-only"> van ${esc(r.naam)}</span></a>`}
        </p>
      </li>`)}
    </ul>
    <p class="routes__bron">In alle routes zitten heuvels of trappen. Ze zijn gemaakt door <a href="${WANDELGIDS}" rel="noopener">Wandelgids Euregio</a>. Daar vind je ze ook voor je gps, onder nummer ${ROUTES.slice(0, -1).map((r) => r.nummer).join(', ')} en ${ROUTES.at(-1).nummer}.</p>
  </div>
</section>

<section class="sectie vlak" aria-labelledby="pauze-titel">
  <div class="container raster-7-5">
    <div class="proza stapel">
      <h2 id="pauze-titel">Voor en na je wandeling</h2>
      <p class="lead">Begin met koffie en vlaai, of sluit af met een lunch, een warme maaltijd of een koud speciaalbier.</p>
      <p>Kijk vooraf even naar onze <a href="/contact/#openingstijden">openingstijden</a> en <a href="/contact/">waar je kunt parkeren</a>. Kom je met een groep? Dan is <a href="/reserveren/">reserveren</a> handig.</p>
      <div class="kader">
        <p class="kader__kop">Voordeel voor wandelaars</p>
        <p>Via Smart Market vind je aanbiedingen voor wandelaars bij Dé Wieëtsjaf.</p>
        <p style="margin-top:var(--s-3)"><a class="knop knop--rand" href="https://www.smart-market.nl/search?q=wieetsjaf&amp;options%5Bprefix%5D=last" rel="noopener">Bekijk de aanbiedingen</a></p>
      </div>
    </div>
    ${fotoLink('lunchplank', { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 22rem, 90vw' })}
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/wandelen/',
    titel: 'Wandelen in Kerkrade: 4 gratis wandelroutes',
    omschrijving: `Vier gratis wandelroutes in Kerkrade, van ${routes[0].km} tot ${routes.at(-1).km} km, die je op de Markt bij Dé Wieëtsjaf kunt beginnen. Met beschrijving, kaart en een speurtocht.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-wandelen',
    modules: ['wandelen'],
  });
}
