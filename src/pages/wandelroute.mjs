import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { wandelroutes, vet, vragenVan } from '../lib/wandelroute.mjs';
import { afstandTekst } from '../../js/lib/route-volgen.js';

const looptijd = (m) => `${Math.floor(m / 60)} uur${m % 60 ? ` en ${m % 60} minuten` : ''}`;

/** Pijltjes langs de route, elke 65 meter, zodat je ziet welke kant je op loopt. Met de hele route in beeld blijven er zo'n 25 over. */
function pijlen(r) {
  const uit = []; const p = r.kaart.route;
  for (let m = 45, i = 0; m < r.meters.at(-1) - 60; m += 65) {
    while (r.meters[i + 1] < m) i++;
    const t = (m - r.meters[i]) / (r.meters[i + 1] - r.meters[i]); const dx = p[i + 1][0] - p[i][0]; const dy = p[i + 1][1] - p[i][1];
    uit.push([p[i][0] + dx * t, p[i][1] + dy * t, Math.round(Math.atan2(dy, dx) * 180 / Math.PI), Math.round(m)]);
  }
  return uit;
}

export async function paginas(ctx) {
  return wandelroutes(ctx).map((r) => {
    const { w, h, route } = r.kaart; const pad = `/wandelen/${r.slug}/`; const lijn = `M${route.map((p) => p.join(' ')).join('L')}`;
    const plek = ([x, y]) => `left:${(x / w * 100).toFixed(2)}%;top:${(y / h * 100).toFixed(2)}%`;
    const kruimel = [{ label: 'Wandelen', href: '/wandelen/' }, { label: r.naam, href: pad }];
    const { bijStap } = vragenVan(r.stappen); const ijl = Math.max(3, Math.round(r.meters.at(-1) / 65 / 25));
    const gegevens = { w, h, x0: r.kaart.x0, y0: r.kaart.y0, kx: r.kaart.kx, ky: r.kaart.ky, route, stappen: r.stappen.map((s) => s.i) };
    const inhoud = html`
${paginakop(ctx, {
      titel: esc(r.naam),
      lead: `<strong>${r.km} km</strong>, ongeveer ${looptijd(r.minuten)}. ${esc(r.intro)}`,
      kruimel,
      extra: `<p class="knoppen"><a class="knop" href="#route">Bekijk de route</a><a class="knop knop--rand" href="/assets/wandelen/${r.slug}.pdf" download="Wandelroute ${esc(r.naam)} - Dé Wieëtsjaf.pdf">Download om te printen</a></p>`,
    })}

<section class="sectie routevolg" id="route" aria-labelledby="route-titel">
  <div class="container routevolg__raster">
    <h2 class="sr-only" id="route-titel">De route, stap voor stap</h2>
    <div class="routekaart" data-routekaart>
      <div class="routekaart__raam" style="--verhouding:${w} / ${h}">
        <div class="routekaart__vel" style="--w:${w};--h:${h}">
          <picture><source type="image/avif" srcset="/assets/wandelen/${r.slug}.avif"><img src="/assets/wandelen/${r.slug}.webp" width="${w}" height="${h}" alt="Kaart van de wandelroute ${esc(r.naam)}" draggable="false"></picture>
          <svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="routelijn routelijn--rand" d="${lijn}"/><path class="routelijn" d="${lijn}"/><path class="routelijn routelijn--nu" d=""/></svg>
          ${pijlen(r).map(([x, y, g, na], i) => `<span class="routepijl${i % ijl ? ' routepijl--extra' : ''}" data-na="${na}" style="${plek([x, y])};--g:${g}deg" aria-hidden="true"></span>`)}
          ${r.stappen.slice(1).map((s, i) => `<span class="routepunt" data-punt="${i + 1}" style="${plek(route[s.i])}" aria-hidden="true">${i + 2}</span>`)}
          <span class="routepunt routepunt--start" data-punt="0" style="${plek(route[0])}" aria-hidden="true">Start</span>
          <span class="routeik" data-ik hidden aria-hidden="true"></span>
        </div>
      </div>
      <div class="routekaart__zoom alleen-js">
        <button type="button" data-zoom="1" aria-label="Inzoomen">+</button>
        <button type="button" data-zoom="-1" aria-label="Uitzoomen">−</button>
      </div>
      <div class="routekaart__balk alleen-js">
        <button type="button" class="knop" data-volg aria-pressed="false">Waar ben ik?</button>
        <button type="button" class="knop knop--rand" data-heel>Hele route</button>
      </div>
      ${ctx.proef ? '<button type="button" class="routekaart__proef" data-proefloop>Proefwandeling</button>' : ''}
      <p class="routekaart__stand" role="status" hidden></p>
    </div>
    <ol class="routestappen">
      ${r.stappen.map((s, i) => `<li class="routestap" data-stap="${i}" id="stap-${i + 1}">
        <p class="routestap__na">${i ? `Na ${afstandTekst(s.na)}` : 'Start'}</p>
        <p class="routestap__doe">${vet(s.t)}</p>
        ${s.w ? `<details class="routestap__weetje"><summary>${esc(s.kop)}</summary><p>${esc(s.w)}</p></details>` : ''}
        ${(s.v || []).map(([vraag, antwoord], j) => `<div class="routestap__vraag"><p><strong>Vraag ${bijStap[i][j]}:</strong> ${esc(vraag)}</p><details><summary>Bekijk het antwoord<span class="sr-only"> op vraag ${bijStap[i][j]}</span></summary><p>${esc(antwoord)}</p></details></div>`)}
      </li>`)}
    </ol>
  </div>
  <script type="application/json" data-routegegevens>${JSON.stringify(gegevens)}</script>
</section>

<section class="sectie" aria-labelledby="papier-titel">
  <div class="container proza stapel">
    <h2 id="papier-titel">Liever op papier?</h2>
    <p class="lead">${esc(r.papier)}</p>
    <p class="knoppen"><a class="knop" href="/assets/wandelen/${r.slug}.pdf" download="Wandelroute ${esc(r.naam)} - Dé Wieëtsjaf.pdf">Download om te printen</a></p>
    <p class="klein">Route van <a href="https://www.wandelgidseuregio.nl/" rel="noopener">Wandelgids Euregio</a> (nummer ${r.nummer}). Kaart: © <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap-bijdragers</a>. Je locatie blijft op je telefoon. Wandelen is op eigen risico.</p>
  </div>
</section>`;
    return {
      pad, geenSitemap: true, redirectDoel: true,
      html: pagina(ctx, {
        pad, titel: `${r.naam}: wandelroute van ${r.km} km in Kerkrade`,
        omschrijving: `Wandelroute van ${r.km} km door Kerkrade, met kaart en stappen op je telefoon of als pdf om te printen. Begint en eindigt aan de Markt bij Dé Wieëtsjaf.`,
        inhoud, noindex: true, jsonld: [kruimelJsonLd(ctx, kruimel)], bodyKlasse: 'pagina-wandelroute', modules: ['wandelroute'],
      }),
    };
  });
}
