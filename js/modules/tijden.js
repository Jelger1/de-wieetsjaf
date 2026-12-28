// Gedeelde logica voor openingstijden. Werkt in de browser én in Node (bouwstap).
// Geen afhankelijkheden. Alle tijden in lokale tijd Europe/Amsterdam.

export const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
export const DAGNAMEN = { ma: 'Maandag', di: 'Dinsdag', wo: 'Woensdag', do: 'Donderdag', vr: 'Vrijdag', za: 'Zaterdag', zo: 'Zondag' };
export const WEEKVOLGORDE = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

/** Huidige datum/tijd in Kerkrade, los van de tijdzone van de bezoeker. */
export function nuInKerkrade(datum = new Date()) {
  const delen = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
  }).formatToParts(datum).reduce((a, p) => ((a[p.type] = p.value), a), {});
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[delen.weekday];
  return {
    iso: `${delen.year}-${delen.month}-${delen.day}`,
    dag: DAGEN[wd],
    minuten: Number(delen.hour) * 60 + Number(delen.minute),
  };
}

export const fmtTijd = (t) => (t === '00:00' ? '00.00' : t.replace(':', '.'));

export const naarMinuten = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/**
 * Tijden voor een bepaalde dag, rekening houdend met afwijkende dagen (feestdagen). Daar mag een grens onbekend
 * zijn: [null, '13:00'] = tot 13.00 uur, ['17:00', null] = vanaf 17.00 uur, [null, null] = open zonder vaste tijden.
 */
export function tijdenVoor(data, soort, iso, dag) {
  const afw = (data.afwijkend || []).find((a) => a.actief !== false && a.datum === iso);
  if (afw) return { tijden: afw[soort] ?? null, label: afw.label || null, toelichting: afw.toelichting || null, afwijkend: true };
  return { tijden: data[soort]?.[dag] ?? null, label: null };
}

/** Geeft status: { open, tekst } voor 'zaak' of 'keuken'. Is de zaak dicht voor vandaag, dan ook 'straks': 'morgen open vanaf 11.00 uur'. */
export function status(data, soort = 'zaak', datum = new Date()) {
  const nu = nuInKerkrade(datum);
  const { tijden, label, toelichting } = tijdenVoor(data, soort, nu.iso, nu.dag);
  const erbij = soort === 'zaak' && toelichting ? toelichting : '';
  const straks = soort === 'zaak' ? weerOpen(data, nu.iso) : '';
  if (tijden && (!tijden[0] || !tijden[1])) return statusOpenGrens(nu, tijden, label, erbij, straks);
  if (!tijden) return { open: false, vandaag: null, label, straks, tekst: soort === 'zaak' ? metStraks('Vandaag gesloten', straks) : 'Keuken vandaag gesloten' };
  const open = naarMinuten(tijden[0]);
  let dicht = naarMinuten(tijden[1]);
  if (dicht <= open) dicht += 24 * 60; // over middernacht
  const isOpen = nu.minuten >= open && nu.minuten < dicht;
  const sluit = tijden[1] === '00:00' ? 'middernacht' : `${fmtTijd(tijden[1])} uur`;
  const met = erbij ? `, ${erbij}` : '';
  const voorbij = !isOpen && nu.minuten >= open;
  let tekst;
  if (isOpen) tekst = soort === 'zaak' ? `Nu open tot ${sluit}${met}` : `Keuken open tot ${fmtTijd(tijden[1])} uur`;
  else if (nu.minuten < open) tekst = soort === 'zaak' ? `Vandaag open van ${fmtTijd(tijden[0])}${sluit === 'middernacht' ? ' uur' : ''} tot ${sluit}${met}` : `Keuken vandaag vanaf ${fmtTijd(tijden[0])} uur`;
  else tekst = soort === 'zaak' ? metStraks('Nu gesloten', straks) : 'Keuken is gesloten';
  return { open: isOpen, vandaag: tijden, label, tekst, ...(voorbij ? { straks } : {}) };
}

const metStraks = (tekst, straks) => (straks ? `${tekst}, ${straks}` : tekst);

// Wie voor een dichte deur staat, wil weten wanneer die weer opengaat: 'morgen open vanaf 11.00 uur'
function weerOpen(data, iso) {
  for (let n = 1; n <= 7; n++) {
    const d = new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5);
    const dag = DAGEN[d.getUTCDay()];
    const { tijden, toelichting } = tijdenVoor(data, 'zaak', d.toISOString().slice(0, 10), dag);
    if (!tijden) continue;
    const [open, erbij] = fmtOpen(tijden[0] ? [tijden[0], null] : tijden, toelichting || '');
    return `${n === 1 ? 'morgen' : DAGNAMEN[dag].toLowerCase()} ${open.toLowerCase()}${erbij}`;
  }
  return '';
}

// Afwijkende dag met een onbekende grens: zeg alleen wat zeker is. 'open' is null als we niet weten of de deur nu open is.
function statusOpenGrens(nu, tijden, label, erbij, straks) {
  const [van, tot] = tijden;
  if (tot && nu.minuten >= naarMinuten(tot)) return { open: false, vandaag: tijden, label, straks, tekst: metStraks('Nu gesloten', straks) };
  const wanneer = van ? ` vanaf ${fmtTijd(van)} uur` : tot ? ` tot ${fmtTijd(tot)} uur` : '';
  return { open: null, vandaag: tijden, label, tekst: `Vandaag open${wanneer}${erbij ? `${wanneer ? ',' : ''} ${erbij}` : ''}` };
}

export const fmtBereik = (t) => {
  if (!t) return 'Gesloten';
  const [van, tot] = t;
  if (van && tot) return `${fmtTijd(van)} – ${fmtTijd(tot)} uur`;
  if (van) return `Vanaf ${fmtTijd(van)} uur`;
  return tot ? `Tot ${fmtTijd(tot)} uur` : 'Open';
};

/** Voluit, voor de lijst met feestdagen: elke regel begint met Open of Gesloten. ['Open tot 13.00 uur', ', alleen voor cadeaubonnen'] */
export function fmtOpen(t, toelichting = '') {
  if (!t) return ['Gesloten', toelichting ? `, ${toelichting}` : ''];
  const [van, tot] = t;
  const uur = van && tot ? ` van ${fmtTijd(van)} tot ${fmtTijd(tot)} uur` : van ? ` vanaf ${fmtTijd(van)} uur` : tot ? ` tot ${fmtTijd(tot)} uur` : '';
  return [`Open${uur}`, toelichting ? `${uur ? ',' : ''} ${toelichting}` : ''];
}

/**
 * Afwijkende dagen die eraan komen (vandaag t/m 'dagen' vooruit), met opeenvolgende gelijke dagen samen
 * (1e & 2e kerstdag). Elk item: { start, eind, label, tijden, toelichting }.
 */
export function komendeAfwijkingen(data, vandaagIso, dagen = 30) {
  const plus = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  const lijst = (data.afwijkend || [])
    .filter((a) => a.actief !== false && a.datum >= vandaagIso && a.datum <= plus(vandaagIso, dagen))
    .sort((a, b) => a.datum.localeCompare(b.datum));
  const uit = [];
  for (const a of lijst) {
    const v = uit.at(-1);
    const tijden = a.zaak ?? null;
    if (v && plus(v.eind, 1) === a.datum && JSON.stringify([v.tijden, v.toelichting]) === JSON.stringify([tijden, a.toelichting || ''])) {
      v.eind = a.datum;
      v.labels.push(a.label);
    } else uit.push({ start: a.datum, eind: a.datum, labels: [a.label], tijden, toelichting: a.toelichting || '' });
  }
  return uit.map(({ labels, ...r }) => ({ ...r, label: voegLabelsSamen(labels.filter(Boolean)) }));
}

// '1e kerstdag' + '2e kerstdag' = '1e & 2e kerstdag'
function voegLabelsSamen(labels) {
  labels = [...new Set(labels)]; // een periode heeft elke dag dezelfde naam
  const eind = labels.at(-1)?.split(' ').at(-1);
  if (labels.length > 1 && labels.every((l) => /^carnavals/i.test(l))) return 'Carnaval'; // de datums staan ernaast
  if (labels.length < 2 || !labels.every((l) => l.includes(' ') && l.endsWith(` ${eind}`))) return labels.join(' & ');
  return `${labels.map((l) => l.slice(0, -eind.length - 1)).join(' & ')} ${eind}`;
}

/** Kop boven de afwijkende dagen: feestdagen, of een gewone kop als er ook iets anders tussen staat (vakantie, besloten feest) */
const FEESTDAG = /nieuwjaar|carnaval|paas|pasen|koningsdag|hemelvaart|pinkster|kerst|oudejaar|oud en nieuw|sinterklaas|moederdag|vaderdag/i;
export const kopAfwijkend = (dagen) => (dagen.every((d) => FEESTDAG.test(d.label || '')) ? 'Openingstijden met de feestdagen' : 'Andere openingstijden');

const opsomming = (d) => (d.length < 2 ? d.join('') : `${d.slice(0, -1).join(', ')} en ${d.at(-1)}`);
/** 'Keuken dagelijks tot 20.00 uur' · 'Keuken tot 20.00 uur, op maandag gesloten' */
export function keukenSamenvatting(data) {
  const open = WEEKVOLGORDE.filter((d) => data.keuken[d]);
  const dicht = WEEKVOLGORDE.filter((d) => !data.keuken[d]);
  const sluit = new Set(open.map((d) => data.keuken[d][1]));
  if (sluit.size !== 1 || dicht.length > 3) return 'Keukentijden verschillen per dag';
  const tot = `tot ${fmtTijd([...sluit][0])} uur`;
  return dicht.length ? `Keuken ${tot}, op ${opsomming(dicht.map((d) => DAGNAMEN[d].toLowerCase()))} gesloten` : `Keuken dagelijks ${tot}`;
}
/** 'op maandag vanaf 12.00 uur' als de keuken op één dag later opent dan op de andere dagen; anders leeg */
export function keukenLatereDag(data) {
  const open = WEEKVOLGORDE.filter((d) => data.keuken[d]);
  const tel = {};
  for (const d of open) tel[data.keuken[d][0]] = (tel[data.keuken[d][0]] || 0) + 1;
  const [meest, aantal] = Object.entries(tel).sort((a, b) => b[1] - a[1])[0] || [];
  const anders = open.filter((d) => data.keuken[d][0] !== meest);
  if (anders.length !== 1 || aantal < 2) return '';
  return `op ${DAGNAMEN[anders[0]].toLowerCase()} vanaf ${fmtTijd(data.keuken[anders[0]][0])} uur`;
}

/** schema.org OpeningHoursSpecification */
export function schemaOpeningHours(data) {
  const map = { ma: 'Monday', di: 'Tuesday', wo: 'Wednesday', do: 'Thursday', vr: 'Friday', za: 'Saturday', zo: 'Sunday' };
  return WEEKVOLGORDE.filter((d) => data.zaak[d]).map((d) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: `https://schema.org/${map[d]}`,
    opens: data.zaak[d][0],
    closes: data.zaak[d][1] === '00:00' ? '23:59' : data.zaak[d][1],
  }));
}

/**
 * schema.org-uitzonderingen. Alleen dagen waarvan open én dicht bekend zijn (of de hele dag gesloten): een halve
 * opgave zou Google zelf invullen. Alleen een andere openingstijd ('vanaf 17.00 uur')? Dan geldt de gewone sluitingstijd
 * van die weekdag. Gesloten = 00:00 tot 00:00, zoals Google voorschrijft.
 */
export function schemaAfwijkend(data, vandaagIso) {
  const dicht = (a) => a.zaak[1] || (a.zaak[0] && data.zaak[DAGEN[new Date(`${a.datum}T12:00:00Z`).getUTCDay()]]?.[1]);
  return (data.afwijkend || [])
    .filter((a) => a.actief !== false && a.datum >= vandaagIso && (!a.zaak || (a.zaak[0] && dicht(a))))
    .map((a) => ({
      '@type': 'OpeningHoursSpecification',
      validFrom: a.datum,
      validThrough: a.datum,
      opens: a.zaak ? a.zaak[0] : '00:00',
      closes: a.zaak ? (dicht(a) === '00:00' ? '23:59' : dicht(a)) : '00:00',
    }));
}

/** Eerste maandag van een maand, als ISO-datum. */
export function eersteMaandag(jaar, maand /* 1-12 */) {
  const d = new Date(Date.UTC(jaar, maand - 1, 1));
  const offset = (8 - d.getUTCDay()) % 7; // 1 = maandag
  d.setUTCDate(1 + offset);
  return d.toISOString().slice(0, 10);
}

/** Volgende n eerste maandagen vanaf vandaag (inclusief vandaag). */
export function volgendeEersteMaandagen(vandaagIso, n = 3, uitzonderingen = []) {
  let [j, m] = vandaagIso.split('-').map(Number);
  const uit = [];
  for (let i = 0; uit.length < n && i < 24; i++) {
    const iso = eersteMaandag(j, m);
    if (iso >= vandaagIso && !uitzonderingen.includes(iso)) uit.push(iso);
    m += 1; if (m > 12) { m = 1; j += 1; }
  }
  return uit;
}

/**
 * Data van een terugkerend evenement (Beermonday): eerste maandagen, min 'uitzonderingen',
 * plus handmatig toegevoegde 'extraData' (bijv. verplaatst naar tweede paasdag). Leeg als actief === false.
 */
export function terugkerendeData(t, vandaagIso, n = 3) {
  if (!t || t.actief === false) return [];
  const uit = t.uitzonderingen || [];
  const extra = (t.extraData || []).filter((d) => d >= vandaagIso && !uit.includes(d));
  return [...new Set([...volgendeEersteMaandagen(vandaagIso, n + extra.length, uit), ...extra])].sort().slice(0, n);
}
