// De regels van de bierkaart als html. De bouw maakt er de pagina mee (src/pages/bierkaart.mjs); de browser gebruikt precies
// hetzelfde als er sinds die bouw iets gewisseld is in Untappd (js/modules/bierkaart.js). Zo ziet een bier er altijd gelijk uit.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PUNT = '&nbsp;<span class="punt" aria-hidden="true"></span> '; // zelfde puntje als elders op de site (scripts/build.mjs)
const euro = (n) => n.toFixed(2).replace('.', ',');
const prijs = (b) => (b.prijzen || []).map((p) => `<span class="gerecht__variant">${p.label ? `<small>${esc(p.label)}</small> ` : ''}${euro(p.prijs)}</span>`).join('<span aria-hidden="true"> </span>');
const zoektekst = (b) => esc([b.naam, b.brouwerij, b.stijl, b.zoek, b.abv, ...(b.taps || []), b.nieuw && 'nieuwe', b.huis && 'ons eigen huisbier wieetsjaf'].filter(Boolean).join(' ').toLowerCase());
const naam = (b) => `${esc(b.naam)}${b.nieuw ? ' <span class="biermerk">Nieuw</span>' : ''}${b.huis ? ' <span class="biermerk biermerk--huis">Ons eigen bier</span>' : ''}`;

/** Een adres in de pagina voor een groep: 'Kriek & Fruitbier' → 'g-kriek-fruitbier' */
export const groepId = (titel) => `g-${titel.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
/** '2026-12-28' → '28 december' */
export const dagTekst = (iso) => new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00:00Z`));
export const aantalBieren = (n) => `${n} ${n === 1 ? 'bier' : 'bieren'}`;

/** etiketten: de bieren waarvan het etiket op onze eigen server staat. Een bier zonder etiket krijgt een leeg vakje. */
export function tapRijen(bieren, etiketten = new Set()) {
  return bieren.map((b) => `<li class="tapbier" data-zoek="${zoektekst(b)}">
    <span class="tapbier__nr"><span class="sr-only">Tap </span>${b.taps.map((t) => `<span>${esc(t)}</span>`).join('<span class="sr-only"> en </span>')}</span>
    <span class="tapbier__etiket">${etiketten.has(String(b.id)) ? `<img src="/assets/bier/${esc(b.id)}.jpg" alt="" width="100" height="100" loading="lazy" decoding="async">` : ''}</span>
    <div class="tapbier__tekst">
      <p class="tapbier__naam">${naam(b)}</p>
      ${b.brouwerij ? `<p class="tapbier__wie">${esc(b.brouwerij)}</p>` : ''}
      <p class="tapbier__wat">${[b.stijl, b.abv].filter(Boolean).map(esc).join(PUNT)}</p>
      ${b.prijzen?.length ? `<p class="tapbier__prijs">${prijs(b)}</p>` : ''}
    </div>
  </li>`).join('');
}

/** De fridge: per soort een kopje dat open en dicht kan. open: de kopjes die open staan (zonder: alleen het eerste). */
export function fridgeGroepen(groepen, open) {
  return groepen.map((g, i) => {
    const id = groepId(g.naam);
    const nieuw = g.bieren.filter((b) => b.nieuw).length;
    return `<details class="menugroep biergroep" id="${id}"${(open ? open.has(id) : i === 0) ? ' open' : ''}>
    <summary><h3 class="biergroep__naam">${esc(g.naam)}</h3><span class="biergroep__aantal">${aantalBieren(g.bieren.length)}${nieuw ? `, ${nieuw} nieuw` : ''}</span></summary>
    <div class="biergroep__binnen">
      ${g.uitleg ? `<p class="menugroep__intro">${esc(g.uitleg)}</p>` : ''}
      <ul class="gerechten">${g.bieren.map((b) => `<li class="gerecht" data-zoek="${zoektekst(b)}">
        <span class="gerecht__naam">${naam(b)}</span>
        <span class="gerecht__prijs">${prijs(b) || '<small>Vraag de prijs</small>'}</span>
        <span class="gerecht__oms">${[b.brouwerij, b.stijl, b.abv].filter(Boolean).map(esc).join(PUNT)}</span>
      </li>`).join('')}</ul>
    </div>
  </details>`;
  }).join('');
}
