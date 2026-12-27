// Kleine bouwstenen voor het beheer: veilig HTML maken, meldingen, bevestigen, uitleg-knopjes (?) en tijden.
import { staat } from './staat.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

let teller = 0;
export const uid = (p = 'id') => `${p}-${++teller}`;

/** Uitleg-knopje (?): klapt een korte uitleg open onder het label. Werkt met muis, toets en vinger. */
/**
 * Tekst zetten in iets waar je op kunt klikken (knop, schakelaar, uitklapregel): alleen als er echt iets verandert.
 * Klik je vanuit een tekstvak op Opslaan, dan komt eerst 'change'. Vervangen we op dat moment de tekst op de knop, dan
 * laat Safari de klik vallen.
 */
export const zetTekst = (el, tekst) => { if (el && el.textContent !== tekst) el.textContent = tekst; };

export function hulp(tekst, label = 'Uitleg') {
  const id = uid('hulp');
  return `<button type="button" class="hulp" aria-expanded="false" aria-controls="${id}" data-hulp><span aria-hidden="true">?</span><span class="sr-only">${esc(label)}</span></button><span class="hulp__tekst" id="${id}" hidden>${tekst}</span>`;
}
document.addEventListener('click', (e) => {
  const knop = e.target.closest('[data-hulp]');
  if (!knop) return;
  const tekst = document.getElementById(knop.getAttribute('aria-controls'));
  const open = knop.getAttribute('aria-expanded') !== 'true';
  // De uitleg komt onder de schakelaar of kop te staan, niet erin. Anders valt hij op een telefoon naast het beeld, krijgt
  // hij de letters van de kop, en zet een tik op de uitleg de schakelaar om.
  const ouder = knop.closest('label, legend, h1, h2, h3');
  if (ouder?.contains(tekst)) ouder.after(tekst);
  knop.setAttribute('aria-expanded', String(open));
  tekst.hidden = !open;
});

/** Melding onderin (verdwijnt vanzelf). actie: { tekst, doe } voor bijvoorbeeld 'Ongedaan maken'. */
export function melding(tekst, { soort = 'ok', actie, duur = 6000, mist = false } = {}) {
  ruimMist();
  let bak = $('#meldingen');
  if (!bak) { bak = document.createElement('div'); bak.id = 'meldingen'; bak.className = 'meldingen'; bak.setAttribute('aria-live', 'polite'); document.body.append(bak); }
  const el = document.createElement('div');
  el.className = `toast toast--${soort}`;
  if (mist) el.dataset.mist = '';
  el.innerHTML = `<span>${esc(tekst)}</span>${actie ? `<button type="button" class="toast__actie">${esc(actie.tekst)}</button>` : ''}<button type="button" class="toast__sluit" aria-label="Melding sluiten">×</button>`;
  const weg = () => { el.classList.add('is-weg'); setTimeout(() => el.remove(), 250); };
  el.querySelector('.toast__sluit').onclick = weg;
  if (actie) el.querySelector('.toast__actie').onclick = () => { weg(); actie.doe(); };
  bak.append(el);
  setTimeout(weg, actie ? Math.max(duur, 12000) : duur);
}

/** 'Nog niet opgeslagen (zie rood)' hoort bij één formulier: weg zodra je verdergaat of er iets nieuws te melden is */
export function ruimMist() { for (const el of $$('#meldingen [data-mist]')) el.remove(); }

/**
 * Venster tonen. Het komt vaak precies onder je vinger op: wie op Opslaan dubbel tikt, zou de vraag dan beantwoorden zonder
 * hem te lezen. Daarom doen de knoppen in het venster het pas na een halve tel (css/beheer.css).
 */
function toonVenster(d) {
  d.classList.add('is-net-open');
  setTimeout(() => d.classList.remove('is-net-open'), 500);
  d.showModal();
}

/** Vraag om bevestiging in een eigen venster. Geeft true/false. De gouden knop is wat je meestal wilt: `liever` 'ja' of 'nee'. */
export function bevestig({ titel, tekst, ja = 'Ja', nee = 'Annuleren', gevaar = false, liever = 'ja' }) {
  return new Promise((klaar) => {
    const d = document.createElement('dialog');
    d.className = 'venster venster--vraag';
    d.innerHTML = `<form method="dialog" class="venster__binnen">
      <h2 class="venster__titel">${esc(titel)}</h2>
      ${tekst ? `<p>${tekst}</p>` : ''}
      <div class="knoppen knoppen--eind">
        <button class="knop ${liever === 'nee' ? '' : 'knop--rand'}" value="nee">${esc(nee)}</button>
        <button class="knop ${gevaar ? 'knop--gevaar' : liever === 'nee' ? 'knop--rand' : ''}" value="ja">${esc(ja)}</button>
      </div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { klaar(d.returnValue === 'ja'); d.remove(); });
    toonVenster(d);
    d.querySelector(`[value="${liever}"]`).focus();
  });
}

/** Klopt er misschien iets niet? Dan eerst dit venster. Geeft true als er niets te melden is of als je toch wilt opslaan. */
export async function evenChecken(waarschuwingen) {
  if (!waarschuwingen.length) return true;
  return bevestig({ titel: 'Even checken', tekst: waarschuwingen.map((w) => esc(w)).join('<br><br>'), ja: 'Toch opslaan', nee: 'Nog aanpassen', liever: 'nee' });
}

/** Algemeen venster met eigen inhoud. Geeft het <dialog>-element terug (sluiten: d.close()). */
export function venster(inhoud, { klasse = '' } = {}) {
  const d = document.createElement('dialog');
  d.className = `venster ${klasse}`;
  d.innerHTML = inhoud;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  // Begin bij de kop. Anders springt de browser naar de eerste knop, en die staat bij een lang voorbeeld onderaan
  const kop = $('.venster__titel', d);
  if (kop) { kop.tabIndex = -1; kop.autofocus = true; }
  toonVenster(d);
  return d;
}

const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
export function datumKort(iso) {
  if (!iso) return '';
  const [j, m, d] = iso.slice(0, 10).split('-').map(Number);
  const wd = new Date(Date.UTC(j, m - 1, d)).getUTCDay();
  return { dag: d, maand: MAANDEN[m - 1], weekdag: DAGEN[wd], jaar: j };
}

/** '2 minuten geleden', 'gisteren 14.05', '3 dec' */
export function wanneer(iso) {
  if (!iso) return '';
  const t = new Date(iso);
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'zojuist';
  if (s < 3600) return `${Math.round(s / 60)} min. geleden`;
  const tijd = t.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).replace(':', '.');
  const dag = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Amsterdam' });
  const nu = new Date();
  if (dag(t) === dag(nu)) return `vandaag ${tijd}`;
  if (dag(t) === dag(new Date(nu - 864e5))) return `gisteren ${tijd}`;
  return t.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', timeZone: 'Europe/Amsterdam' });
}

export const vandaagIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Amsterdam' });

/** Knop tijdelijk bezig zetten */
export async function bezig(knop, tekst, werk) {
  const oud = knop.innerHTML;
  knop.disabled = true;
  knop.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${esc(tekst)}`;
  const loopt = werk();
  staat.opslag = loopt;
  try { return await loopt; } finally {
    if (staat.opslag === loopt) staat.opslag = null;
    knop.disabled = false; knop.innerHTML = oud;
  }
}

/** Foutmeldingen bij velden zetten. fouten: { veldnaam: tekst }. Geeft het bovenste rode vak terug; erheen springen: naarRood(). */
export function toonFouten(form, fouten) {
  for (const el of $$('[data-fout-voor]', form)) { el.textContent = ''; el.hidden = true; }
  for (const el of $$('[aria-invalid]', form)) el.removeAttribute('aria-invalid');
  for (const [veld, tekst] of Object.entries(fouten)) {
    const plek = $(`[data-fout-voor="${veld}"]`, form);
    if (plek) {
      plek.textContent = tekst;
      plek.hidden = false;
      for (let el = plek.closest('details'); el; el = el.parentElement.closest('details')) el.open = true; // in een dichtgeklapt blok zie je het niet
    }
    form.querySelector(`[name="${veld}"]`)?.setAttribute('aria-invalid', 'true');
  }
  return $('[aria-invalid]', form);
}

/**
 * Niet opgeslagen: het bovenste rood in beeld, met de cursor in dat vak. De rode zin zelf telt en niet het vak: een tekstvak
 * groeit mee en kan hoger zijn dan een telefoonscherm, en van een dag die uit staat is het vak verborgen.
 */
export function naarRood(form) {
  const teZien = (el) => el.getClientRects().length > 0;
  const zin = $$('[data-fout-voor]:not([hidden])', form).find(teZien);
  zin?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  if (zin) $$(`[name="${zin.dataset.foutVoor}"]`, form).find(teZien)?.focus({ preventScroll: true });
}

// Bij een paar staat de fout onder het laatste vak, terwijl je hem soms bij het eerste oplost (of met de schakelaar ervoor)
const HOORT_BIJ = [[/-(van|aan)$/, '-tot'], [/-kvan$/, '-keuken'], [/-datum$/, '-eind'], [/^datum$/, 'einddatum'], [/^zaak-.+-aan$/, 'zaak'], [/^uitgelicht$/, 'foto'], [/^optie-.+-aan$/, 'opties']];

/** Ingevuld, gekozen of weggehaald: het rood bij dat vak mag weg. Bij Opslaan wordt alles opnieuw nagekeken. */
function ruimRood(t) {
  // Een regel in een lijstje (reserveerknop, prijs, gang) heeft zelf geen naam: daar staat de fouttekst onder het lijstje
  const lijstje = t.closest('.regel')?.parentElement;
  const namen = t.form && t.name ? [t.name, ...HOORT_BIJ.filter(([deel]) => deel.test(t.name)).map(([deel, naar]) => t.name.replace(deel, naar))] : [];
  const plekken = lijstje ? [lijstje.nextElementSibling] : namen.map((naam) => $(`[data-fout-voor="${naam}"]`, t.form));
  const rood = plekken.filter((plek) => plek?.matches('[data-fout-voor]') && !plek.hidden);
  if (!rood.length) return;
  for (const plek of rood) plek.hidden = true;
  for (const naam of namen) for (const el of $$(`[name="${naam}"]`, t.form)) el.removeAttribute('aria-invalid');
  ruimMist();
}
document.addEventListener('input', (e) => ruimRood(e.target));
document.addEventListener('click', (e) => { const weg = e.target.closest('[data-weg]'); if (weg) ruimRood(weg); }, true); // vóórdat de regel zelf weg is
