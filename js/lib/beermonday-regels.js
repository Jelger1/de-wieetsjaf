// Regels voor Beermonday uit het beheer. Gedeeld door de beheerpagina (browser), het ophalen bij het bouwen
// (scripts/inhoud-ophalen.mjs) en de tests. Geen DOM.
//
// Eén rij in de database (site_items, soort 'beermonday', id 'beermonday'):
//   { titel, actief, tijd: '20:00', kort, omschrijving, edities: [{ datum, brouwerij?, vervalt? | naar? }] }
// 'datum' is altijd de eerste maandag van de maand; 'naar' is de nieuwe dag als een editie verplaatst is.
// De video's en de regel (eerste maandag) blijven in data/agenda.json.
import { eersteMaandag } from '../modules/tijden.js';
import { isDatum, isTijd } from './agenda-regels.js';

export const BEERMONDAY_ID = 'beermonday';
export const LIMIET_BM = { brouwerij: 60, kort: 200, omschrijving: 700 };

const schoon = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const lang = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

/** De eerstvolgende eerste maandagen, met wat er al over is ingevuld. Een verplaatste editie blijft staan tot de nieuwe dag voorbij is. */
export function komendeEdities(edities = [], vandaag, aantal = 6) {
  const op = new Map(edities.map((e) => [e.datum, e]));
  const uit = edities.filter((e) => e.datum < vandaag && e.naar && e.naar >= vandaag);
  let [j, m] = vandaag.split('-').map(Number);
  for (let n = 0; n < aantal;) {
    const datum = eersteMaandag(j, m);
    if (datum >= vandaag) { uit.push(op.get(datum) || { datum }); n++; }
    m += 1; if (m > 12) { m = 1; j += 1; }
  }
  return uit;
}

/** Van formulier naar de vorm in de database. Voorbije edities en edities zonder bijzonderheden vervallen. */
export function beermondayNaarOpslag(f, { vandaag = '' } = {}) {
  return {
    titel: 'Beermonday',
    actief: f.actief !== false,
    tijd: isTijd(f.tijd) ? f.tijd : '',
    kort: schoon(f.kort),
    omschrijving: lang(f.omschrijving),
    edities: (f.edities || []).map((e) => ({
      datum: schoon(e.datum),
      ...(schoon(e.brouwerij) && !e.vervalt ? { brouwerij: schoon(e.brouwerij) } : {}),
      ...(e.vervalt ? { vervalt: true } : isDatum(e.naar) && e.naar !== e.datum ? { naar: e.naar } : {}),
    })).filter((e) => isDatum(e.datum) && Object.keys(e).length > 1 && (!vandaag || e.datum >= vandaag || (e.naar && e.naar >= vandaag)))
      .sort((a, b) => a.datum.localeCompare(b.datum)),
  };
}

const eerste = (iso) => { const [j, m] = iso.split('-').map(Number); return eersteMaandag(j, m) === iso; };

/** Controle van het formulier. fouten: 'tijd', 'kort', 'naar-2027-01-04' … */
export function controleerBeermonday(f, { vandaag = '' } = {}) {
  const fouten = {};
  const waarschuwingen = [];
  if (!isTijd(f.tijd)) fouten.tijd = 'Vul de begintijd in, bijvoorbeeld 20:00.';
  for (const [veld, max, leeg] of [['kort', LIMIET_BM.kort, 'Schrijf in één of twee zinnen wat Beermonday is.'], ['omschrijving', LIMIET_BM.omschrijving, 'Vertel wat bezoekers kunnen verwachten.']]) {
    const n = schoon(f[veld]).length;
    if (!n) fouten[veld] = leeg;
    else if (n > max) fouten[veld] = `Maak dit korter (nu ${n}, maximaal ${max} tekens).`;
  }
  const bezet = new Map();
  for (const e of f.edities || []) {
    if (schoon(e.brouwerij).length > LIMIET_BM.brouwerij) fouten[`brouwerij-${e.datum}`] = `Maximaal ${LIMIET_BM.brouwerij} tekens.`;
    if (!e.verplaatst || e.vervalt) continue;
    if (!isDatum(e.naar)) fouten[`naar-${e.datum}`] = 'Kies de nieuwe datum.';
    else if (e.naar === e.datum) fouten[`naar-${e.datum}`] = 'Dit is dezelfde dag. Kies een andere datum, of kies ‘Gaat door’.';
    else if (bezet.has(e.naar) || eerste(e.naar)) fouten[`naar-${e.datum}`] = 'Op deze dag is er al een Beermonday.';
    else {
      bezet.set(e.naar, true);
      if (Math.abs(Date.parse(e.naar) - Date.parse(e.datum)) / 864e5 > 21) waarschuwingen.push('Een nieuwe datum ligt meer dan drie weken van de gewone Beermonday af. Klopt dat?');
      else if (vandaag && e.naar < vandaag) waarschuwingen.push('Een nieuwe datum is al voorbij.');
    }
  }
  if (isTijd(f.tijd)) {
    const andere = [...`${f.kort || ''} ${f.omschrijving || ''}`.matchAll(/\b(\d{1,2})[.:](\d{2})\s*uur/g)].map((m) => `${m[1].padStart(2, '0')}:${m[2]}`).filter((t) => t !== f.tijd);
    if (andere.length) waarschuwingen.push(`In de tekst staat nog ${andere[0].replace(':', '.')} uur, maar de begintijd is ${f.tijd.replace(':', '.')} uur.`);
  }
  return { fouten, waarschuwingen };
}

/** Dezelfde velden als in data/agenda.json → terugkerend (zonder controle, ook voor het voorbeeld in het beheer) */
export function siteVorm(data) {
  const d = beermondayNaarOpslag(data);
  return {
    actief: d.actief, tijd: d.tijd, kort: d.kort, omschrijving: d.omschrijving,
    uitzonderingen: d.edities.filter((e) => e.vervalt || e.naar).map((e) => e.datum),
    extraData: d.edities.filter((e) => e.naar).map((e) => e.naar),
    brouwerijPerDatum: Object.fromEntries(d.edities.filter((e) => e.brouwerij).map((e) => [e.naar || e.datum, e.brouwerij])),
  };
}

/** Voor de site: null als het niet klopt */
export function beermondayNaarSite(data) {
  if (!data || typeof data !== 'object') return null;
  const d = beermondayNaarOpslag(data);
  const { fouten } = controleerBeermonday({ ...d, edities: d.edities.map((e) => ({ ...e, verplaatst: Boolean(e.naar) })) });
  return Object.keys(fouten).length ? null : siteVorm(d);
}

/** Andersom, voor het eenmalig overzetten: van data/agenda.json naar de vorm in de database */
export function beermondayUitBestand(t) {
  const extra = [...(t.extraData || [])].sort();
  const edities = new Map();
  for (const datum of [...(t.uitzonderingen || [])].sort()) {
    const i = extra.findIndex((x) => Math.abs(Date.parse(x) - Date.parse(datum)) / 864e5 <= 21);
    edities.set(datum, i >= 0 ? { datum, naar: extra.splice(i, 1)[0] } : { datum, vervalt: true });
  }
  for (const [op, brouwerij] of Object.entries(t.brouwerijPerDatum || {})) {
    const verplaatst = [...edities.values()].find((e) => e.naar === op);
    if (verplaatst) verplaatst.brouwerij = brouwerij;
    else edities.set(op, { datum: op, brouwerij });
  }
  return beermondayNaarOpslag({ ...t, edities: [...edities.values()] });
}

const dag = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][m - 1]}`; };
/** Wat er veranderd is, voor het logboek */
export function verschilBeermonday(oud, nieuw) {
  if (!oud || !nieuw) return '';
  const a = beermondayNaarOpslag(oud); const b = beermondayNaarOpslag(nieuw);
  const uit = [];
  if (a.actief !== b.actief) uit.push(b.actief ? 'weer op de site' : 'van de site gehaald');
  if (a.tijd !== b.tijd) uit.push(`begintijd ${a.tijd.replace(':', '.')} → ${b.tijd.replace(':', '.')}`);
  for (const e of b.edities) {
    const x = a.edities.find((y) => y.datum === e.datum);
    if (JSON.stringify(x) === JSON.stringify(e)) continue;
    uit.push(e.vervalt ? `${dag(e.datum)} vervalt` : e.naar && x?.naar !== e.naar ? `${dag(e.datum)} → ${dag(e.naar)}` : `${dag(e.naar || e.datum)}: ${e.brouwerij || 'geen brouwerij'}`);
  }
  for (const x of a.edities) if (!b.edities.some((e) => e.datum === x.datum)) uit.push(`${dag(x.datum)}: weer gewoon`);
  if (a.kort !== b.kort || a.omschrijving !== b.omschrijving) uit.push('tekst');
  return uit.length > 3 ? `${uit.slice(0, 3).join(' · ')} en meer` : uit.join(' · ');
}
