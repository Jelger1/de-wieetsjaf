// Bierkaart: haalt de actuele kaart op via onze eigen server-proxy (/api/bierkaart, die Untappd aanroept)
// en vervangt daarmee de lijst die bij het bouwen in de pagina is gezet. Zoeken en filteren werken op de lijst.
// Veiligheid: externe tekst gaat uitsluitend via textContent naar de pagina, nooit via innerHTML.
import { leesConfig } from '../config.js';
import { vulMetPunten } from '../lib/punt.js';
import { terugSluit } from '../lib/groei.js';

const cfg = leesConfig().bierkaart || {};
const lijstEl = document.querySelector('[data-bierkaart]');
const previewEl = document.querySelector('[data-bierpreview]');

const el = (tag, klasse, tekst) => {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (tekst != null) e.textContent = tekst;
  return e;
};
const fmtAbv = (n) => (n == null ? '' : `${String(n).replace('.', ',')}%`);
const fmtPrijs = (p) => (p == null ? '' : `€ ${Number(p).toFixed(2).replace('.', ',')}`);
const fmtMoment = (iso) => new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** Ruwe stijlgroepen voor de filters, afgeleid van de Untappd-stijlnaam. */
const STIJLGROEPEN = [
  ['IPA & pale ale', /ipa|pale ale|apa|neipa/i],
  ['Blond, tripel & quadrupel', /blond|tripel|quadrupel|dubbel|golden|strong ale|abbey|trappist|saison/i],
  ['Donker & stout', /stout|porter|bock|brown|dark|schwarz|barley ?wine|scotch/i],
  ['Zuur & fruit', /sour|gose|lambic|geuze|gueuze|kriek|fruit|wild ale|berliner/i],
  ['Wit & weizen', /wit|wheat|weizen|weiss|blanche/i],
  ['Pils & lager', /pils|lager|helles|k(ö|o)lsch|pilsner/i],
  ['Alcoholvrij', /non-alcoholic|alcoholvrij|alcohol-free|0\.0/i],
];
const stijlGroep = (b) => {
  if (b.type === 'non_alcoholic' || b.abv === 0) return 'Alcoholvrij';
  const hit = STIJLGROEPEN.find(([, re]) => re.test(b.stijl || ''));
  return hit ? hit[0] : 'Overig';
};

function bierRegel(b) {
  const li = el('li', 'bier');
  li.dataset.zoek = [b.naam, b.brouwerij, b.stijl].join(' ').toLowerCase();
  li.dataset.groep = stijlGroep(b);
  const tap = el('span', b.tap ? 'bier__tap' : 'bier__tap bier__tap--leeg', b.tap || '');
  if (b.tap) tap.setAttribute('aria-label', `Tap ${b.tap}`); else tap.setAttribute('aria-hidden', 'true');
  const tekst = el('div', 'bier__tekst');
  const naam = el('p', 'bier__naam', b.naam);
  if (b.nieuw) { naam.append(' '); naam.append(el('span', 'bier__nieuw', 'Nieuw')); }
  tekst.append(naam);
  const herkomst = [b.brouwerij, b.plaats].filter(Boolean).join(', ');
  if (herkomst) tekst.append(el('p', 'bier__brouwerij', herkomst));
  const meta = [b.stijl, fmtAbv(b.abv), b.ibu != null ? `${b.ibu} IBU` : '', b.nitro ? 'nitro' : ''].filter(Boolean);
  if (meta.length) { const p = el('p', 'bier__meta'); vulMetPunten(p, meta); tekst.append(p); }
  li.append(tap, tekst);
  const cont = (b.containers || []).map((c) => [c.naam, fmtPrijs(c.prijs)].filter(Boolean).join(' ')).filter(Boolean);
  if (cont.length) { const p = el('p', 'bier__prijs'); vulMetPunten(p, cont); li.append(p); }
  return li;
}

function render(doel, data, { max = Infinity } = {}) {
  const frag = document.createDocumentFragment();
  if (data.testdata) frag.append(el('p', 'melding melding--testdata', 'TESTDATA – fictieve bieren en prijzen, alleen lokaal'));
  let teller = 0;
  for (const s of data.secties || []) {
    const items = s.items.slice(0, Math.max(0, max - teller));
    teller += items.length;
    if (!items.length) continue;
    const sec = el('section', 'biersectie');
    sec.dataset.sectie = s.naam;
    sec.append(el('h3', 'biersectie__kop', s.naam));
    const ul = el('ul', 'bieren');
    items.forEach((b) => ul.append(bierRegel(b)));
    sec.append(ul);
    frag.append(sec);
  }
  if (data.binnenkort && max === Infinity) {
    const sec = el('section', 'biersectie biersectie--binnenkort');
    sec.append(el('h3', 'biersectie__kop', 'Binnenkort op de tap'));
    const ul = el('ul', 'bieren');
    data.binnenkort.items.forEach((b) => ul.append(bierRegel(b)));
    sec.append(ul);
    frag.append(sec);
  }
  const p = el('p', 'bierbijgewerkt klein');
  p.dataset.bijgewerkt = '';
  p.append('Laatst bijgewerkt via Untappd: ');
  const t = el('time', null, fmtMoment(data.opgehaald));
  t.dateTime = data.opgehaald;
  p.append(t);
  frag.append(p);
  doel.replaceChildren(frag);
}

function zetStatus(tekst, ok) {
  const s = document.querySelector('[data-bierstatus-tekst]');
  if (!s) return;
  s.textContent = tekst;
  s.dataset.open = String(ok);
  s.hidden = false;
}

function initGereedschap() {
  const gereedschap = document.querySelector('[data-biergereedschap]');
  if (!gereedschap || !lijstEl) return;
  const zoek = gereedschap.querySelector('[data-bierzoek]');
  const filters = gereedschap.querySelector('[data-bierfilters]');
  const teller = gereedschap.querySelector('[data-bierteller]');
  const regels = () => [...lijstEl.querySelectorAll('.bier')];
  if (!regels().length) return;
  // Filters op basis van wat er werkelijk op de kaart staat
  regels().forEach((li) => { if (!li.dataset.groep) li.dataset.groep = 'Overig'; });
  const secties = [...lijstEl.querySelectorAll('.biersectie')].map((s) => s.dataset.sectie).filter(Boolean);
  const groepen = [...new Set(regels().map((li) => li.dataset.groep))].sort((a, b) => (a === 'Overig') - (b === 'Overig') || a.localeCompare(b));
  filters.querySelectorAll('.filter').forEach((f) => f.remove());
  const maakFilter = (waarde, soort) => {
    const label = el('label', 'filter');
    const input = el('input');
    input.type = 'checkbox'; input.value = waarde; input.dataset.soort = soort;
    label.append(input, el('span', null, waarde));
    filters.append(label);
  };
  if (secties.length > 1) secties.forEach((s) => maakFilter(s, 'sectie'));
  if (groepen.length > 1) groepen.forEach((g) => maakFilter(g, 'groep'));
  filters.hidden = filters.querySelectorAll('.filter').length === 0;

  const pasToe = () => {
    const q = zoek.value.trim().toLowerCase();
    const aan = [...filters.querySelectorAll('input:checked')];
    const sec = aan.filter((i) => i.dataset.soort === 'sectie').map((i) => i.value);
    const grp = aan.filter((i) => i.dataset.soort === 'groep').map((i) => i.value);
    let zichtbaar = 0;
    regels().forEach((li) => {
      const sectie = li.closest('.biersectie')?.dataset.sectie;
      const ok = (!q || li.dataset.zoek.includes(q)) && (!sec.length || sec.includes(sectie)) && (!grp.length || grp.includes(li.dataset.groep));
      li.hidden = !ok;
      if (ok) zichtbaar += 1;
    });
    lijstEl.querySelectorAll('.biersectie').forEach((s) => { s.hidden = ![...s.querySelectorAll('.bier')].some((li) => !li.hidden); });
    teller.textContent = zichtbaar === regels().length ? `${zichtbaar} bieren` : `${zichtbaar} van ${regels().length} bieren`;
  };
  zoek.addEventListener('input', pasToe);
  filters.addEventListener('change', pasToe);
  gereedschap.hidden = false;
  pasToe();
}

let embedKlaar = false;
function toonEmbedKeuze() {
  const embed = document.querySelector('[data-bierembed]');
  if (!embed || embedKlaar || cfg.modus === 'api') return;
  embedKlaar = true;
  embed.hidden = false;
  const knop = embed.querySelector('[data-bierembed-laad]');
  const houder = embed.querySelector('[data-bierembed-houder]');
  // Officiële Untappd for Business iframe-embed (zelfde code als op de oude website). Untappd heeft een paar tellen nodig;
  // tot dan staat er onder het (nog lege) kader dat de kaart geladen wordt.
  const vul = (plek) => {
    const iframe = document.createElement('iframe');
    iframe.src = cfg.embed.iframeUrl;
    iframe.title = 'Actuele bierkaart van Dé Wieëtsjaf op Untappd';
    iframe.className = 'bierembed__iframe';
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    const bezig = el('p', 'bierembed__laadt', 'De bierkaart wordt geladen…');
    bezig.setAttribute('role', 'status');
    iframe.addEventListener('load', () => { bezig.remove(); iframe.classList.add('is-geladen'); }, { once: true });
    plek.replaceChildren(bezig, iframe);
    return iframe;
  };

  // Op een telefoon schermvullend, net als de grote foto's: in een kader op de pagina schuif je steeds de verkeerde van de
  // twee. Sluiten kan met het kruisje, de terugknop of Escape. De lijst blijft geladen, dus nog eens openen gaat meteen.
  const sjabloon = document.getElementById('bierscherm-sjabloon');
  const smal = matchMedia('(max-width: 47.99rem)');
  let scherm = null;
  const toonScherm = () => {
    if (!scherm) {
      scherm = sjabloon.content.firstElementChild.cloneNode(true);
      scherm.querySelector('[data-actie="sluiten"]').addEventListener('click', () => scherm.close());
      scherm.addEventListener('close', () => { document.documentElement.classList.remove('bier-open'); knop.focus({ preventScroll: true }); });
      document.body.append(scherm);
      vul(scherm.querySelector('[data-deel="houder"]'));
    }
    document.documentElement.classList.add('bier-open');
    scherm.showModal();
    terugSluit(scherm, () => scherm.close());
  };

  knop?.addEventListener('click', function open() {
    if (smal.matches && sjabloon && window.HTMLDialogElement?.prototype.showModal) { toonScherm(); return; }
    knop.removeEventListener('click', open);
    const iframe = vul(houder);
    const kader = knop.closest('.kader');
    kader.hidden = true;
    // Houdt een blokker of storing Untappd tegen, dan blijft het vlak leeg. De link naar de lijst blijft daarom staan.
    const link = kader.querySelector('a');
    if (link) { const p = el('p', 'klein', 'Laadt de kaart niet? '); p.append(link.cloneNode(true), '.'); houder.before(p); }
    iframe.focus();
  });
}

async function laad() {
  if (!lijstEl && !previewEl) return;
  // Lokale testmodus: de bouwstap zet testdata klaar (nooit in productie)
  const testUrl = document.documentElement.dataset.testdata ? '/api/bierkaart.testdata.json' : null;
  // Modus 'embed' (bijv. de GitHub Pages-preview, zonder server): geen API-verzoek, direct de Untappd-keuze
  if (cfg.modus === 'embed' && !testUrl) { if (lijstEl) toonEmbedKeuze(); return; }
  // Staat er nog geen lijst, dan staat het kader van Untappd er al: de knop daarin werkt meteen, ook tijdens het ophalen
  if (lijstEl && !testUrl && !lijstEl.querySelector('.bier')) toonEmbedKeuze();
  let data = null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(testUrl || cfg.apiPad || '/api/bierkaart', { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    clearTimeout(t);
    if (res.ok && (res.headers.get('content-type') || '').includes('json')) data = await res.json();
  } catch { /* netwerk of time-out: val terug op wat er al staat */ }

  const heeftLijst = data && (data.status === 'ok' || data.status === 'verouderd') && Array.isArray(data.secties) && data.secties.length;
  if (heeftLijst) {
    if (data.testdata) document.documentElement.dataset.testdata = 'true';
    if (lijstEl) { render(lijstEl, data); document.querySelector('[data-bierembed]')?.remove(); }
    if (previewEl) render(previewEl, data, { max: 6 });
    const uren = (Date.now() - Date.parse(data.opgehaald)) / 36e5;
    if (data.status === 'verouderd' || uren > (cfg.verouderdNaUren || 24)) {
      zetStatus(`Mogelijk niet actueel: laatst bijgewerkt op ${fmtMoment(data.opgehaald)}`, false);
    } else {
      zetStatus('Actueel via Untappd', true);
    }
    initGereedschap();
    return;
  }
  // Geen data via de API. Staat er al een (opgeslagen) lijst? Dan tonen we die met een waarschuwing.
  const statisch = lijstEl?.querySelector('.bier');
  if (statisch) {
    zetStatus('De actuele kaart kon niet worden opgehaald. Hieronder de laatst opgeslagen versie.', false);
    initGereedschap();
  } else if (data?.status === 'fout') {
    zetStatus('De bierkaart is tijdelijk niet beschikbaar.', false);
  }
  if (lijstEl) toonEmbedKeuze();
}

laad();
