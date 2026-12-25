// Agenda in de browser:
// 1. verbergt evenementen waarvan de datum voorbij is (de bouw gebeurt niet elke dag);
// 2. rekent de eerstvolgende Beermonday opnieuw uit in de tijdzone van Kerkrade, met de uitzonderingen
//    en extra data uit data/agenda.json, en werkt datum, brouwerij en volgorde bij.
import { nuInKerkrade, terugkerendeData, naarMinuten } from './tijden.js';

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const MAANDEN_KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

function delen(iso) {
  const [j, m, d] = iso.split('-').map(Number);
  const wd = DAGEN[new Date(Date.UTC(j, m - 1, d)).getUTCDay()];
  return { j, d, maand: MAANDEN[m - 1], maandKort: MAANDEN_KORT[m - 1], wd };
}

function zet(el, sleutel, tekst) {
  el.querySelectorAll(`[data-bm="${sleutel}"]`).forEach((x) => { x.textContent = tekst; });
}

function vul(el, t, iso) {
  const p = delen(iso);
  const brouwerij = t.brouwerijPerDatum?.[iso] || '';
  el.dataset.start = iso;
  el.dataset.eind = iso;
  zet(el, 'dag', String(p.d));
  zet(el, 'maand', p.maandKort);
  zet(el, 'maandlang', p.maand);
  zet(el, 'weekdag', p.wd);
  zet(el, 'datum', `${p.wd} ${p.d} ${p.maand}`);
  zet(el, 'datumtekst', `${p.wd} ${p.d} ${p.maand} ${p.j}, `); // alleen voor schermlezers; de tijd staat er los achter
  zet(el, 'brouwerij', brouwerij ? `: ${brouwerij}` : '');
  zet(el, 'brouwerijnaam', brouwerij || 'Brouwerij volgt');
}

export function initAgenda(config = {}) {
  const { iso: vandaag, minuten } = nuInKerkrade();
  const terugkerend = new Map((config.terugkerend || []).map((t) => [t.id, t]));

  // Eerstvolgende editie van terugkerende evenementen (rijen en losse blokken)
  document.querySelectorAll('[data-terugkerend]').forEach((el) => {
    const t = terugkerend.get(el.dataset.terugkerend);
    if (!t || !el.dataset.eind || el.dataset.eind >= vandaag) return;
    const [volgende] = terugkerendeData(t, vandaag, 1);
    if (volgende) vul(el, t, volgende);
  });
  // Lijst met komende data (Beermonday-pagina): opnieuw opbouwen vanaf vandaag
  document.querySelectorAll('[data-terugkerend-lijst]').forEach((ul) => {
    const t = terugkerend.get(ul.dataset.terugkerendLijst);
    const eerste = ul.querySelector('li')?.dataset.datum;
    if (!t || !eerste) return;
    const n = ul.children.length;
    const data = terugkerendeData(t, vandaag, n + 1).slice(1); // de eerste staat al in het grote blok
    // Klopt de lijst nog? Ook als de eerste datum in de lijst nog niet voorbij is, kan het grote blok al
    // zijn doorgeschoven (de editie van de bouwdatum is geweest). Dan schuift de lijst één editie mee.
    if (data[0] === eerste) return;
    [...ul.children].forEach((li, i) => {
      const iso = data[i];
      if (!iso) { li.hidden = true; return; }
      li.dataset.datum = iso;
      const p = delen(iso);
      const datumEl = li.querySelector('[data-bm="datum"]');
      if (datumEl) datumEl.textContent = `${p.wd} ${p.d} ${p.maand} ${p.j}`;
      const br = li.querySelector('[data-bm="brouwerijnaam"]');
      if (br) br.textContent = t.brouwerijPerDatum?.[iso] || '';
    });
  });

  // Voorbije evenementen verbergen
  document.querySelectorAll('[data-eind]').forEach((el) => {
    if (el.dataset.eind < vandaag) el.hidden = true;
    // Een feestdag die eerder sluit (kerstavond tot 13.00 uur) gaat na sluitingstijd meteen weg
    else if (el.dataset.tot && el.dataset.eind === vandaag && el.dataset.tot > '06:00' && naarMinuten(el.dataset.tot) <= minuten) el.hidden = true;
  });
  // Volgorde herstellen (de bijgewerkte Beermonday kan nu later vallen dan een ander evenement)
  document.querySelectorAll('[data-agenda]').forEach((lijst) => {
    const items = [...lijst.children];
    if (items.every((li) => li.dataset.start)) {
      items.sort((a, b) => a.dataset.start.localeCompare(b.dataset.start)).forEach((li) => lijst.appendChild(li));
    }
    const max = Number(lijst.dataset.max || 0);
    if (max) [...lijst.children].filter((li) => !li.hidden).slice(max).forEach((li) => { li.hidden = true; });
    const zichtbaar = [...lijst.children].some((li) => !li.hidden);
    const leeg = lijst.parentElement.querySelector('[data-agenda-leeg]');
    if (leeg) leeg.hidden = zichtbaar;
  });
}
