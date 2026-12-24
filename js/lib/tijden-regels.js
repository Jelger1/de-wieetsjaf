// Regels voor de openingstijden uit het beheer. Gedeeld door de beheerpagina (browser), het ophalen bij het bouwen
// (scripts/inhoud-ophalen.mjs) en de tests. Geen DOM.
//
// Eén rij in de database (site_items, soort 'openingstijden', id 'openingstijden'):
//   { titel, zaak: {ma: ["12:00","23:00"] | null, …}, keuken: {…}, kaarten: { lunch: ["11:00","17:00"] | null, … },
//     afwijkend: [{ datum, eind?, label, zaak, keuken?, toelichting?, icoon?, link? }] }
// Op de site heeft elke afwijkende dag een eigen regel: een periode (datum t/m eind) wordt hier uitgeschreven.
import { WEEKVOLGORDE, DAGNAMEN, naarMinuten } from '../modules/tijden.js';
import { isDatum, isTijd } from './agenda-regels.js';

export const TIJDEN_ID = 'openingstijden';
export const KAARTEN_MET_TIJD = [['lunch', 'Lunch'], ['diner', 'Diner'], ['borrel', 'Borrel'], ['kids', 'Kids'], ['desserts', 'Desserts']];
export const ICONEN = [['', 'Geen'], ['kerstster', 'Kerstster'], ['maan', 'Maan'], ['muziek', 'Muziek'], ['cadeau', 'Cadeau'], ['glazen', 'Glazen']];
export const LIMIET_TIJDEN = { label: 40, toelichting: 60, dagen: 62, aantal: 40 };

const schoon = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const plusDagen = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

// ----------------------------------------------------------------------------------------------- feestdagen
function pasen(jaar) { // eerste paasdag (Gregoriaanse kalender)
  const a = jaar % 19; const b = Math.floor(jaar / 100); const c = jaar % 100;
  const d = Math.floor(b / 4); const e = b % 4; const f = Math.floor((b + 8) / 25); const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30; const i = Math.floor(c / 4); const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7; const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const maand = Math.floor((h + l - 7 * m + 114) / 31); const dag = ((h + l - 7 * m + 114) % 31) + 1;
  return `${jaar}-${String(maand).padStart(2, '0')}-${String(dag).padStart(2, '0')}`;
}
/** Feestdagen in een jaar: [{ datum, label, icoon }] */
export function feestdagenIn(jaar) {
  const p = pasen(jaar);
  const koningsdag = new Date(Date.UTC(jaar, 3, 27)).getUTCDay() === 0 ? `${jaar}-04-26` : `${jaar}-04-27`;
  return [
    [`${jaar}-01-01`, 'Nieuwjaarsdag', 'glazen'],
    [plusDagen(p, -49), 'Carnavalszondag', 'muziek'],
    [plusDagen(p, -48), 'Carnavalsmaandag', 'muziek'],
    [plusDagen(p, -47), 'Carnavalsdinsdag', 'muziek'],
    [p, '1e paasdag', ''],
    [plusDagen(p, 1), '2e paasdag', ''],
    [koningsdag, 'Koningsdag', ''],
    [plusDagen(p, 39), 'Hemelvaartsdag', ''],
    [plusDagen(p, 49), '1e pinksterdag', ''],
    [plusDagen(p, 50), '2e pinksterdag', ''],
    [`${jaar}-12-24`, 'Kerstavond', 'kerstster'],
    [`${jaar}-12-25`, '1e kerstdag', 'kerstster'],
    [`${jaar}-12-26`, '2e kerstdag', 'kerstster'],
    [`${jaar}-12-31`, 'Oudejaarsdag', 'maan'],
  ].map(([datum, label, icoon]) => ({ datum, label, icoon })).sort((a, b) => a.datum.localeCompare(b.datum));
}
/** De eerstvolgende feestdagen die nog niet zijn ingevuld (om met één klik toe te voegen) */
export function feestdagVoorstellen(vandaag, afwijkend = [], aantal = 6) {
  const jaar = Number(vandaag.slice(0, 4));
  const bezet = (iso) => afwijkend.some((a) => a.datum <= iso && (a.eind || a.datum) >= iso);
  return [...feestdagenIn(jaar), ...feestdagenIn(jaar + 1)].filter((f) => f.datum >= vandaag && !bezet(f.datum)).slice(0, aantal);
}

// -------------------------------------------------------------------------------------- opslaan en controleren
const bereik = (t) => (Array.isArray(t) ? [isTijd(t[0]) ? t[0] : null, isTijd(t[1]) ? t[1] : null] : null);

/** Van formulier naar de vorm in de database (vaste volgorde, zonder lege velden). Voorbije dagen vervallen. */
export function tijdenNaarOpslag(f, { vandaag = '' } = {}) {
  const week = (soort) => Object.fromEntries(WEEKVOLGORDE.map((d) => [d, bereik(f[soort]?.[d])]));
  return {
    titel: 'Openingstijden',
    zaak: week('zaak'),
    keuken: week('keuken'),
    kaarten: Object.fromEntries(KAARTEN_MET_TIJD.map(([id]) => [id, bereik(f.kaarten?.[id])])),
    afwijkend: (f.afwijkend || []).map((a) => ({
      datum: schoon(a.datum),
      ...(isDatum(a.eind) && a.eind > a.datum ? { eind: a.eind } : {}),
      label: schoon(a.label),
      zaak: bereik(a.zaak),
      ...(bereik(a.keuken)?.some(Boolean) ? { keuken: bereik(a.keuken) } : {}),
      ...(schoon(a.toelichting) ? { toelichting: schoon(a.toelichting) } : {}),
      ...(a.icoon && ICONEN.some(([k]) => k === a.icoon) ? { icoon: a.icoon } : {}),
      ...(a.link?.href && schoon(a.link.tekst) ? { link: { tekst: schoon(a.link.tekst), href: a.link.href } } : {}),
    })).filter((a) => !vandaag || (a.eind || a.datum) >= vandaag).sort((a, b) => a.datum.localeCompare(b.datum)),
  };
}

/** Sluittijd na middernacht mag (tot 06.00 uur); een sluittijd vóór de openingstijd op dezelfde dag niet. */
const omgedraaid = ([van, tot]) => naarMinuten(tot) <= naarMinuten(van) && naarMinuten(tot) > 6 * 60;

/** Controle van de opslagvorm. fouten: 'zaak-ma-tot', 'kaarten-lunch-tot', 'afwijkend-0-datum' … */
export function controleerTijden(d, { vandaag = '' } = {}) {
  const fouten = {};
  const waarschuwingen = [];
  for (const [soort, wat] of [['zaak', 'open'], ['keuken', 'keuken']]) {
    for (const dag of WEEKVOLGORDE) {
      const t = d[soort]?.[dag];
      if (!t) continue;
      const sleutel = `${soort}-${dag}-tot`;
      if (!t[0] || !t[1]) fouten[sleutel] = `Vul bij ${DAGNAMEN[dag].toLowerCase()} beide tijden in, of zet de dag uit.`;
      else if (t[0] === t[1] || omgedraaid(t)) fouten[sleutel] = 'De sluittijd ligt vóór de openingstijd. Middernacht schrijf je als 00:00.';
      else if (wat === 'keuken') {
        const z = d.zaak?.[dag];
        const eind = (x) => (naarMinuten(x[1]) <= naarMinuten(x[0]) ? naarMinuten(x[1]) + 1440 : naarMinuten(x[1]));
        if (!z) waarschuwingen.push(`Op ${DAGNAMEN[dag].toLowerCase()} is de keuken open, maar de zaak dicht.`);
        else if (z[0] && z[1] && (naarMinuten(t[0]) < naarMinuten(z[0]) || eind(t) > eind(z))) waarschuwingen.push(`Op ${DAGNAMEN[dag].toLowerCase()} is de keuken langer open dan de zaak.`);
      }
    }
  }
  if (WEEKVOLGORDE.every((dag) => !d.zaak?.[dag])) fouten['zaak-ma-tot'] = 'Alle dagen staan op gesloten. Even helemaal dicht? Voeg dan hierboven een periode toe.';
  for (const [id, naam] of KAARTEN_MET_TIJD) {
    const t = d.kaarten?.[id];
    if (!t) continue;
    if (!t[0] || !t[1]) fouten[`kaarten-${id}-tot`] = `Vul bij ${naam} beide tijden in, of laat ze allebei leeg.`;
    else if (t[0] === t[1] || omgedraaid(t)) fouten[`kaarten-${id}-tot`] = 'De eindtijd ligt vóór de begintijd.';
  }
  const lijst = d.afwijkend || [];
  if (lijst.length > LIMIET_TIJDEN.aantal) fouten.afwijkend = `Maximaal ${LIMIET_TIJDEN.aantal} dagen. Haal er een paar weg.`;
  lijst.forEach((a, i) => {
    const k = `afwijkend-${i}`;
    if (!isDatum(a.datum)) fouten[`${k}-datum`] = 'Kies een datum.';
    else if (a.eind && (Date.parse(a.eind) - Date.parse(a.datum)) / 864e5 > LIMIET_TIJDEN.dagen) fouten[`${k}-eind`] = `Een periode duurt maximaal ${LIMIET_TIJDEN.dagen} dagen.`;
    else {
      const j = lijst.findIndex((b, n) => n < i && isDatum(b.datum) && b.datum <= (a.eind || a.datum) && (b.eind || b.datum) >= a.datum);
      if (j >= 0) fouten[`${k}-datum`] = `Deze datum staat er al bij (${lijst[j].label || 'andere regel'}).`;
      else if (vandaag && (a.eind || a.datum) < vandaag) waarschuwingen.push(`${a.label || 'Een dag'} is al voorbij en verdwijnt uit de lijst.`);
    }
    if (!a.label) fouten[`${k}-label`] = 'Geef de dag een naam, bijvoorbeeld ‘Koningsdag’.';
    else if (a.label.length > LIMIET_TIJDEN.label) fouten[`${k}-label`] = `Maximaal ${LIMIET_TIJDEN.label} tekens.`;
    if ((a.toelichting || '').length > LIMIET_TIJDEN.toelichting) fouten[`${k}-toelichting`] = `Maximaal ${LIMIET_TIJDEN.toelichting} tekens (nu ${a.toelichting.length}).`;
    if (a.zaak?.[0] && a.zaak[1] && (a.zaak[0] === a.zaak[1] || omgedraaid(a.zaak))) fouten[`${k}-tot`] = 'De sluittijd ligt vóór de openingstijd. Middernacht schrijf je als 00:00.';
    if (a.keuken && (!a.keuken[0] || !a.keuken[1])) fouten[`${k}-keuken`] = 'Vul bij de keuken beide tijden in, of laat ze allebei leeg.';
  });
  return { fouten, waarschuwingen };
}

/** Periodes (datum t/m eind) uitschrijven in losse dagen */
export const dagenLos = (afwijkend) => afwijkend.flatMap(({ eind, ...a }) => {
  const uit = [];
  for (let iso = a.datum; iso <= (eind || a.datum) && uit.length <= LIMIET_TIJDEN.dagen; iso = plusDagen(iso, 1)) uit.push({ ...a, datum: iso });
  return uit;
});

/** Voor de site: null als de gegevens niet kloppen. Periodes worden losse dagen. */
export function tijdenNaarSite(data) {
  if (!data || typeof data !== 'object' || !data.zaak || !data.keuken) return null;
  const d = tijdenNaarOpslag(data);
  if (Object.keys(controleerTijden(d).fouten).length) return null;
  return { zaak: d.zaak, keuken: d.keuken, kaarten: d.kaarten, afwijkend: dagenLos(d.afwijkend) };
}

/** Wat is er veranderd? Kort, voor 'Laatste wijzigingen'. */
export function verschilTijden(oud, nieuw) {
  if (!oud || !nieuw) return '';
  const a = tijdenNaarOpslag(oud); const b = tijdenNaarOpslag(nieuw);
  const anders = (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]);
  const uit = [];
  const dagen = WEEKVOLGORDE.filter((d) => JSON.stringify([a.zaak[d], a.keuken[d]]) !== JSON.stringify([b.zaak[d], b.keuken[d]]));
  if (dagen.length) uit.push(dagen.length > 3 ? 'vaste tijden' : dagen.map((d) => DAGNAMEN[d].toLowerCase()).join(', '));
  if (anders('afwijkend')) {
    const s = (x) => JSON.stringify(x);
    const namen = [...b.afwijkend.filter((x) => !a.afwijkend.some((y) => s(y) === s(x))), ...a.afwijkend.filter((x) => !b.afwijkend.some((y) => y.datum === x.datum))].map((x) => x.label);
    uit.push(namen.length && namen.length <= 3 ? [...new Set(namen)].join(', ') : 'feestdagen');
  }
  if (anders('kaarten')) uit.push('tijden op de menukaart');
  return uit.join(' · ');
}
