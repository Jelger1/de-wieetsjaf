// Regels voor de menukaart en de drankenkaart uit het beheer. Gedeeld door de beheerpagina (browser), het ophalen bij het bouwen
// (scripts/inhoud-ophalen.mjs), de site (prijsnotatie) en de tests. Geen afhankelijkheden, geen DOM.
//
// Eén rij per groep in de database (site_items, soort 'menukaart', id = id van de groep in data/menukaart.json of
// data/drankenkaart.json; een drankje werkt precies als een gerecht):
//   { titel, intro?, noot?, prijzen? (alleen het lunchplankje), items: [gerecht] }
//   gerecht: { naam, omschrijving?, prijs | prijzen: [{label, prijs}] | toeslag, veg?: 'V'|'V*', favoriet?, streek?, tip?, verborgen? }
// De indeling (welke groep op welke kaart, en hoe die eruitziet) blijft in die twee bestanden.

export const LIMIET_MENU = { naam: 60, omschrijving: 260, tip: 90, label: 20, titel: 40, intro: 240, noot: 240, prijs: 500, items: 40 };

const schoon = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const isPrijs = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= LIMIET_MENU.prijs;

/** Prijs zoals op de kaart: 15 → '15,-' en 16.5 → '16,50' */
export function fmtPrijs(n) {
  if (n == null || Number.isNaN(n)) return '';
  if (Number.isInteger(n)) return `${n},-`;
  return n.toFixed(2).replace('.', ',');
}
/** Voor in een invulveld: 15 → '15,00' */
export const prijsVeld = (n) => (n == null ? '' : n.toFixed(2).replace('.', ','));
/** '16,50' · '€ 16.5' · '15,-' → getal. Leeg → null. Onleesbaar → NaN. */
export function leesPrijs(tekst) {
  const t = schoon(tekst).replace(/^€\s*/, '').replace(/,-+$/, '');
  if (!t) return null;
  return /^\d{1,3}([.,]\d{1,2})?$/.test(t) ? Number(t.replace(',', '.')) : NaN;
}

/** Tekst boven het lunchplankje: volgt altijd de prijzen */
export function introPlankje(prijzen) {
  const [a, b] = prijzen || [];
  if (!a) return '';
  const hoofdletter = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const bedrag = (n) => (Number.isFinite(n) ? n.toFixed(2).replace('.', ',') : '…');
  return `Kies ${a.label} voor ${bedrag(a.prijs)}.${b ? ` ${hoofdletter(b.label)} ${bedrag(b.prijs)}.` : ''}`;
}

/** Eén gerecht in vaste vorm: alleen bekende velden, zonder lege waarden */
export function gerechtNaarOpslag(g) {
  const prijzen = (Array.isArray(g.prijzen) ? g.prijzen : []).filter((p) => schoon(p.label) || p.prijs != null).map((p) => ({ label: schoon(p.label), prijs: p.prijs }));
  return {
    naam: schoon(g.naam),
    ...(schoon(g.omschrijving) ? { omschrijving: schoon(g.omschrijving) } : {}),
    ...(prijzen.length ? { prijzen } : g.prijs != null ? { prijs: g.prijs } : {}),
    ...(g.toeslag != null && g.toeslag !== 0 ? { toeslag: g.toeslag } : {}),
    ...(['V', 'V*'].includes(g.veg) ? { veg: g.veg } : {}),
    ...(g.favoriet ? { favoriet: true } : {}),
    ...(g.streek ? { streek: true } : {}),
    ...(schoon(g.tip) ? { tip: schoon(g.tip) } : {}),
    ...(Array.isArray(g.allergenen) ? { allergenen: g.allergenen } : {}),
    ...(g.verborgen ? { verborgen: true } : {}),
  };
}

/** Een groep in vaste vorm */
export function groepNaarOpslag(g) {
  const prijzen = (Array.isArray(g.prijzen) ? g.prijzen : []).map((p) => ({ label: schoon(p.label), prijs: p.prijs }));
  const intro = prijzen.length ? introPlankje(prijzen) : schoon(g.intro);
  return {
    titel: schoon(g.titel),
    ...(intro ? { intro } : {}),
    ...(prijzen.length ? { prijzen } : {}),
    ...(schoon(g.noot) ? { noot: schoon(g.noot) } : {}),
    items: (g.items || []).map(gerechtNaarOpslag),
  };
}

/** Controle van een gerecht of drankje (opslagvorm). plankje = het lunchplankje: geen eigen prijs, hooguit een toeslag. */
export function controleerGerecht(g, { plankje = false, een = 'gerecht', labels = ['klein', 'normaal'] } = {}) {
  const fouten = {};
  const waarschuwingen = [];
  const max = (veld, n) => { if ((g[veld] || '').length > n) fouten[veld] = `Maak dit korter (nu ${g[veld].length}, maximaal ${n} tekens).`; };
  if (!g.naam) fouten.naam = `Vul de naam van het ${een} in.`;
  max('naam', LIMIET_MENU.naam);
  max('omschrijving', LIMIET_MENU.omschrijving);
  max('tip', LIMIET_MENU.tip);
  const fout = 'Schrijf de prijs als 16,50.';
  if (g.prijs != null && !isPrijs(g.prijs)) fouten.prijs = fout;
  if (g.toeslag != null && !isPrijs(g.toeslag)) fouten.toeslag = 'Schrijf de toeslag als 0,50, of laat het leeg.';
  if (g.prijzen) {
    if (g.prijzen.some((p) => !isPrijs(p.prijs))) fouten.prijzen = 'Vul bij elke prijs een bedrag in, zoals 16,50.';
    else if (g.prijzen.some((p) => !p.label)) fouten.prijzen = `Zet bij elke prijs waar hij voor is, zoals ‘${labels[0]}’ of ‘${labels[1]}’.`;
    else if (g.prijzen.some((p) => p.label.length > LIMIET_MENU.label)) fouten.prijzen = `Houd de naam van een prijs kort (maximaal ${LIMIET_MENU.label} tekens).`;
  }
  if (!plankje && g.prijs == null && !g.prijzen && !fouten.prijs) waarschuwingen.push(`Er staat geen prijs bij. Bezoekers zien het ${een} dan zonder prijs.`);
  return { fouten, waarschuwingen };
}

/** Controle van de tekst en prijzen van een groep */
export function controleerGroep(g) {
  const fouten = {};
  if (!g.titel) fouten.titel = 'Vul een titel in.';
  else if (g.titel.length > LIMIET_MENU.titel) fouten.titel = `Maximaal ${LIMIET_MENU.titel} tekens.`;
  if ((g.intro || '').length > LIMIET_MENU.intro) fouten.intro = `Maximaal ${LIMIET_MENU.intro} tekens.`;
  if ((g.noot || '').length > LIMIET_MENU.noot) fouten.noot = `Maximaal ${LIMIET_MENU.noot} tekens.`;
  (g.prijzen || []).forEach((p, i) => { if (!isPrijs(p.prijs)) fouten[`prijzen-${i}`] = 'Schrijf de prijs als 16,50.'; });
  if (g.items.length > LIMIET_MENU.items) fouten.items = `Er passen maximaal ${LIMIET_MENU.items} regels in een groep.`;
  return { fouten };
}

/** Voor de site: zonder gerechten die tijdelijk van de kaart zijn. null als de gegevens niet kloppen. */
export function groepNaarSite(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.items)) return null;
  const g = groepNaarOpslag(data);
  if (Object.keys(controleerGroep(g).fouten).length) return null;
  if (g.items.some((i) => Object.keys(controleerGerecht(i).fouten).length)) return null;
  return { ...g, items: g.items.filter((i) => !i.verborgen) };
}

/** 'De Wieëtsjaf burger' (lunch) en 'Wieëtsjaf burger' (diner) zijn hetzelfde gerecht */
const kaal = (naam) => schoon(naam).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^(de|het|een) /, '');
export const zelfdeGerecht = (a, b) => kaal(a) === kaal(b);
export const zelfdePrijs = (a, b) => JSON.stringify([a.prijs ?? null, a.prijzen ?? null]) === JSON.stringify([b.prijs ?? null, b.prijzen ?? null]);

export const prijsTekst = (g) => (g.prijzen?.length ? g.prijzen.map((p) => `${p.label} ${fmtPrijs(p.prijs)}`).join(' · ')
  : g.toeslag ? `toeslag +${fmtPrijs(g.toeslag)}` : fmtPrijs(g.prijs));

/** Wat is er veranderd? Kort, voor 'Laatste wijzigingen'. */
export function verschilMenu(oud, nieuw) {
  if (!oud || !nieuw) return '';
  const a = groepNaarOpslag(oud); const b = groepNaarOpslag(nieuw);
  const uit = [];
  const inA = (n) => a.items.find((x) => x.naam === n); const inB = (n) => b.items.find((x) => x.naam === n);
  const erbij = b.items.filter((x) => !inA(x.naam)); const weg = a.items.filter((x) => !inB(x.naam));
  if (erbij.length === 1 && weg.length === 1 && a.items.length === b.items.length) uit.push(`${weg[0].naam} → ${erbij[0].naam}`);
  else {
    uit.push(...erbij.map((x) => `nieuw: ${x.naam}`), ...weg.map((x) => `weg: ${x.naam}`));
  }
  for (const y of b.items) {
    const x = inA(y.naam);
    if (!x || JSON.stringify(x) === JSON.stringify(y)) continue;
    if (Boolean(x.verborgen) !== Boolean(y.verborgen)) uit.push(`${y.naam}: ${y.verborgen ? 'van de kaart' : 'weer op de kaart'}`);
    else if (!zelfdePrijs(x, y) || x.toeslag !== y.toeslag) uit.push(`${y.naam}: ${prijsTekst(x) || 'geen prijs'} → ${prijsTekst(y) || 'geen prijs'}`);
    else uit.push(y.naam);
  }
  if (!uit.length && JSON.stringify(a.items) !== JSON.stringify(b.items)) uit.push('volgorde');
  if (JSON.stringify([a.titel, a.intro, a.noot, a.prijzen]) !== JSON.stringify([b.titel, b.intro, b.noot, b.prijzen])) uit.push('tekst bij de groep');
  return uit.length > 3 ? `${uit.slice(0, 3).join(' · ')} en meer` : uit.join(' · ');
}
