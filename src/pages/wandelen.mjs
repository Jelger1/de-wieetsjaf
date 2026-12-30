import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { fotoLink } from '../templates/fotos.mjs';
import { keukenSamenvatting } from '../templates/componenten.mjs';
import { wandelroutes } from '../lib/wandelroute.mjs';
import { STANDAARD_VERTREK, terugOm, vertrektijden } from '../../js/lib/wandel-regels.js';

// Wandelroutes van Wandelgids Euregio die je bij Dé Wieëtsjaf begint en eindigt, van kort naar lang. Afstand, looptijd, kaart
// en stappen staan per route in data/wandelroutes/ (met toestemming van de maker, zie src/lib/wandelroute.mjs).
const TEKSTEN = {
  1820: 'Met 25 vragen voor onderweg, voor kinderen van de basisschool. Je loopt door het stadspark, langs Kasteel Erenstein en door het Hambos, en steekt een beek over via stapstenen.',
  1760: 'Je komt langs Schacht Nulland en het Discovery Museum, en loopt over bospaadjes door het Hambos.',
  1651: 'Je loopt door het stadspark, langs Kasteel Erenstein en stuwmeer Cranenweyer, en door het Hambos weer omhoog naar de Markt.',
  1723: 'De langste route. Je loopt door het Hambos en de Anstelvallei, langs Kasteel Erenstein, Hoeve Nieuw Ehrenstein en stuwmeer Cranenweyer.',
};
const VOLGORDE = [1820, 1760, 1651, 1723];
export const looptijd = (m) => `${Math.floor(m / 60)} uur${m % 60 ? ` en ${m % 60} minuten` : ''}`;
const WANDELGIDS = 'https://www.wandelgidseuregio.nl/';

/** De routes in volgorde, met de tekst en het adres van de eigen pagina */
export function routesNu() {
  const alle = new Map(wandelroutes().map((r) => [r.nummer, r]));
  return VOLGORDE.map((n) => ({ ...alle.get(n), tekst: TEKSTEN[n], href: `/wandelen/${alle.get(n).slug}/` }));
}

/** Verplicht bij de foto van Kasteel Erenstein (CC BY 4.0) */
export const FOTOCREDIT = '<a href="https://commons.wikimedia.org/wiki/File:Kasteel_erenstein_kerkrade.jpg" rel="noopener">Marco Delnoij / EOSfoto.nl</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.nl" rel="license noopener">CC BY 4.0</a>';

export default function wandelen(ctx) {
  const kruimel = [{ label: 'Over ons', href: '/over-ons/' }, { label: 'Wandelen', href: '/wandelen/' }];
  const routes = routesNu();
  const tijden = vertrektijden(ctx.tijden.keuken, Math.max(...routes.map((r) => r.minuten)));
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Wandelen in Kerkrade',
    lead: `Vier gratis wandelroutes van ${routes[0].km} tot ${routes.at(-1).km} km, langs Kasteel Erenstein, stuwmeer Cranenweyer en door het Hambos. Je begint en eindigt bij Dé Wieëtsjaf op de Markt. Volg de route op je telefoon of print hem.`,
    kruimel,
    klasse: 'paginakop--wandelen',
    beeld: 'kasteel-erenstein',
    beeldOveral: true, // ook op de telefoon in beeld, dus meteen laden
  })}

<section class="sectie" aria-labelledby="routes-titel">
  <div class="container">
    <h2 id="routes-titel">Kies je route</h2>
    <div class="routes__vertrek" data-vertrek-keuze hidden>
      <div class="veld"><label for="vertrek">Hoe laat vertrek je?</label>
        <select class="invoer" id="vertrek">${tijden.map((t) => `<option value="${t}"${t === STANDAARD_VERTREK ? ' selected' : ''}>${t.replace(':', '.')}&nbsp;uur</option>`)}</select></div>
      <p class="routes__keuken">${keukenSamenvatting(ctx.tijden)}</p>
      <p class="sr-only" role="status"></p>
    </div>
    <ul class="routes">
      ${routes.map((r) => `<li class="route" id="${r.slug}">
        <div class="route__tekst">
          <h3>${esc(r.naam)}</h3>
          <p class="route__maat"><strong>${r.km} km</strong>, ongeveer ${looptijd(r.minuten)}</p>
          <p class="route__terug">Vertrek om <span data-vertrek>${STANDAARD_VERTREK.replace(':', '.')}</span>&nbsp;uur, <strong>terug rond <span data-terug="${r.minuten}">${terugOm(STANDAARD_VERTREK, r.minuten)}</span>&nbsp;uur</strong></p>
          <p>${esc(r.tekst)}</p>
        </div>
        <p class="knoppen route__links">
          <a class="knop" href="${r.href}">Bekijk de route<span class="sr-only"> ${esc(r.naam)}</span></a>
          <a class="knop knop--rand" href="/assets/wandelen/${r.slug}.pdf" download="Wandelroute ${esc(r.naam)} - Dé Wieëtsjaf.pdf">Printen (pdf)<span class="sr-only">, ${esc(r.naam)}</span></a>
        </p>
      </li>`)}
    </ul>
  </div>
</section>

<section class="sectie" aria-labelledby="weten-titel">
  <div class="container"><div class="proza stapel">
    <h2 id="weten-titel">Goed om te weten</h2>
    <p><strong>Paden:</strong> je loopt over straten, bospaden en trappen, en het gaat op en neer. Stevige schoenen zijn handig.</p>
    <p><strong>Kinderwagen of rolstoel:</strong> daarvoor zijn deze routes niet geschikt, omdat er in alle vier trappen zitten.</p>
    <p><strong>Auto en trein:</strong> parkeren kan op het Kerkplein, 2&nbsp;minuten lopen. Station Kerkrade Centrum is ongeveer 9&nbsp;minuten lopen. <a href="/contact/">Meer over parkeren en de bus</a></p>
    <p><strong>Gps:</strong> de routes zijn gemaakt door <a href="${WANDELGIDS}" rel="noopener">Wandelgids Euregio</a>. Daar vind je ze ook voor je gps, onder nummer ${VOLGORDE.slice(0, -1).join(', ')} en ${VOLGORDE.at(-1)}.</p>
  </div></div>
</section>

<section class="sectie vlak" aria-labelledby="pauze-titel">
  <div class="container raster-7-5">
    <div class="proza stapel">
      <h2 id="pauze-titel">Voor en na je wandeling</h2>
      <p class="lead">Begin met koffie en vlaai, of sluit af met een lunch, een warme maaltijd of een koud speciaalbier.</p>
      <p>Bekijk de <a href="/menukaart/">menukaart</a> en onze <a href="/contact/#openingstijden">openingstijden</a>. Kom je met een groep? Dan is <a href="/reserveren/">reserveren</a> handig.</p>
      <div class="kader">
        <p class="kader__kop">Voordeel voor wandelaars</p>
        <p>Via Smart Market vind je aanbiedingen voor wandelaars bij Dé Wieëtsjaf.</p>
        <p style="margin-top:var(--s-3)"><a class="knop knop--rand" href="https://www.smart-market.nl/search?q=wieetsjaf&amp;options%5Bprefix%5D=last" rel="noopener">Bekijk de aanbiedingen</a></p>
      </div>
    </div>
    ${fotoLink('lunchplank', { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 22rem, 90vw' })}
  </div>
  <p class="container klein routes__foto">Foto bovenaan: Kasteel Erenstein, ${FOTOCREDIT}</p>
</section>`;

  return pagina(ctx, {
    pad: '/wandelen/',
    titel: 'Wandelen in Kerkrade: 4 gratis wandelroutes',
    omschrijving: `Vier gratis wandelroutes in Kerkrade, van ${routes[0].km} tot ${routes.at(-1).km} km: op je telefoon te volgen of om te printen. Met een speurtocht voor kinderen.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-wandelen',
    modules: ['wandelen'],
  });
}
