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

/** Geeft status: { open, tekst } voor 'zaak' of 'keuken'. */
export function status(data, soort = 'zaak', datum = new Date()) {
  const nu = nuInKerkrade(datum);
  const { tijden, label, toelichting } = tijdenVoor(data, soort, nu.iso, nu.dag);
  const erbij = soort === 'zaak' && toelichting ? toelichting : '';
  if (tijden && (!tijden[0] || !tijden[1])) return statusOpenGrens(nu, tijden, label, erbij);
  if (!tijden) return { open: false, vandaag: null, label, tekst: soort === 'zaak' ? 'Vandaag gesloten' : 'Keuken vandaag gesloten' };
  const open = naarMinuten(tijden[0]);
  let dicht = naarMinuten(tijden[1]);
  if (dicht <= open) dicht += 24 * 60; // over middernacht
  const isOpen = nu.minuten >= open && nu.minuten < dicht;
  const sluit = tijden[1] === '00:00' ? 'middernacht' : `${fmtTijd(tijden[1])} uur`;
  const met = erbij ? `, ${erbij}` : '';
  let tekst;
  if (isOpen) tekst = soort === 'zaak' ? `Nu open tot ${sluit}${met}` : `Keuken open tot ${fmtTijd(tijden[1])} uur`;
  else if (nu.minuten < open) tekst = soort === 'zaak' ? `Vandaag open vanaf ${fmtTijd(tijden[0])} uur${met}` : `Keuken vandaag vanaf ${fmtTijd(tijden[0])} uur`;
  else tekst = soort === 'zaak' ? 'Nu gesloten' : 'Keuken is gesloten';
  return { open: isOpen, vandaag: tijden, label, tekst };
}

// Afwijkende dag met een onbekende grens: zeg alleen wat zeker is. 'open' is null als we niet weten of de deur nu open is.
function statusOpenGrens(nu, tijden, label, erbij) {
  const [van, tot] = tijden;
  if (tot && nu.minuten >= naarMinuten(tot)) return { open: false, vandaag: tijden, label, tekst: 'Nu gesloten' };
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

/**
 * Afwijkende dagen die eraan komen (vandaag t/m 'dagen' vooruit), met opeenvolgende gelijke dagen samen
 * (1e & 2e kerstdag). Elk item: { start, eind, label, tijden, toelichting, icoon, link }.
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
    } else uit.push({ start: a.datum, eind: a.datum, labels: [a.label], tijden, toelichting: a.toelichting || '', icoon: a.icoon || '', link: a.link || null });
  }
  return uit.map(({ labels, ...r }) => ({ ...r, label: voegLabelsSamen(labels.filter(Boolean)) }));
}

// '1e kerstdag' + '2e kerstdag' = '1e & 2e kerstdag'
function voegLabelsSamen(labels) {
  const eind = labels.at(-1)?.split(' ').at(-1);
  if (labels.length < 2 || !labels.every((l) => l.includes(' ') && l.endsWith(` ${eind}`))) return labels.join(' & ');
  return `${labels.map((l) => l.slice(0, -eind.length - 1)).join(' & ')} ${eind}`;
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
 * opgave zou Google zelf invullen. Gesloten = 00:00 tot 00:00, zoals Google voorschrijft.
 */
export function schemaAfwijkend(data, vandaagIso) {
  return (data.afwijkend || [])
    .filter((a) => a.actief !== false && a.datum >= vandaagIso && (!a.zaak || (a.zaak[0] && a.zaak[1])))
    .map((a) => ({
      '@type': 'OpeningHoursSpecification',
      validFrom: a.datum,
      validThrough: a.datum,
      opens: a.zaak ? a.zaak[0] : '00:00',
      closes: a.zaak ? (a.zaak[1] === '00:00' ? '23:59' : a.zaak[1]) : '00:00',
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
