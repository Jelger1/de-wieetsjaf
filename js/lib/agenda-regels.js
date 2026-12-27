// Regels voor agenda-items uit het beheer. Gedeeld door de beheerpagina (browser), het ophalen bij het bouwen
// (scripts/inhoud-ophalen.mjs) en de tests. Geen afhankelijkheden, geen DOM.
//
// Vorm in de database (site_items.data) = vorm in data/agenda.json → evenementen. Het formulier kent ook
// _notitie (alleen voor het team): die gaat naar een aparte kolom (site_items.notitie) die bezoekers niet kunnen lezen,
// zie splitsNotitie(). Velden die met '_' beginnen, komen nooit op de site.

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
export const LIMIET = { titel: 80, ondertitel: 80, kort: 200, kortAdvies: 160, omschrijving: 2000, prijs: 60, notitie: 1000, alt: 160 };

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const TIJD = /^([01]\d|2[0-3]):[0-5]\d$/;
export const GUESTPLAN_CODE = /^[A-Za-z0-9]{5,12}$/;

export const isDatum = (s) => {
  if (!DATUM.test(s || '')) return false;
  const [j, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(j, m - 1, d));
  return dt.getUTCFullYear() === j && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};
export const isTijd = (s) => TIJD.test(s || '');
const delen = (iso) => {
  const [j, m, d] = iso.slice(0, 10).split('-').map(Number);
  return { j, m, d, wd: new Date(Date.UTC(j, m - 1, d)).getUTCDay() };
};
const hoofdletter = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const tijdTekst = (t) => t.replace(':', '.');

/** Eén datum voluit: 'zaterdag 6 maart 2027' */
export function datumVoluit(iso) {
  const p = delen(iso);
  return `${DAGEN[p.wd]} ${p.d} ${MAANDEN[p.m - 1]} ${p.j}`;
}

/** Datumregel zoals op de site, uit datum, tijd en einddatum.
 *  'Zaterdag 6 maart 2027, aanvang 20.00 uur' · 'Zaterdag 28 & zondag 29 november 2026' · 'Donderdag 26 t/m zaterdag 28 november 2026'
 *  Kies je tussen losse dagen (per dag een eigen reserveerknop, zoals bij een High Wine), dan is de begintijd die van de
 *  eerste dag. Hij staat er dan niet bij: anders lijkt het alsof de andere dag op dezelfde tijd begint. */
export function maakDatumTekst({ datum, tijd, einddatum, diensten }) {
  if (!isDatum(datum)) return '';
  const a = delen(datum);
  const meerDagen = isDatum(einddatum) && einddatum > datum;
  let tekst;
  if (meerDagen) {
    const b = delen(einddatum);
    const dagen = Math.round((Date.UTC(b.j, b.m - 1, b.d) - Date.UTC(a.j, a.m - 1, a.d)) / 864e5);
    const tussen = dagen === 1 ? '&' : 't/m';
    if (a.j !== b.j) tekst = `${DAGEN[a.wd]} ${a.d} ${MAANDEN[a.m - 1]} ${a.j} ${tussen} ${DAGEN[b.wd]} ${b.d} ${MAANDEN[b.m - 1]} ${b.j}`;
    else if (a.m !== b.m) tekst = `${DAGEN[a.wd]} ${a.d} ${MAANDEN[a.m - 1]} ${tussen} ${DAGEN[b.wd]} ${b.d} ${MAANDEN[b.m - 1]} ${b.j}`;
    else tekst = `${DAGEN[a.wd]} ${a.d} ${tussen} ${DAGEN[b.wd]} ${b.d} ${MAANDEN[b.m - 1]} ${b.j}`;
  } else tekst = datumVoluit(datum);
  if (isTijd(tijd) && !(meerDagen && diensten?.length > 1)) tekst += `, aanvang ${tijdTekst(tijd)} uur`;
  return hoofdletter(tekst);
}

/** Bedrag uit een prijstekst: '€ 49,50 p.p.' → 49.5; 'Gratis' → 0; niets gevonden → null */
export function prijsWaardeUit(tekst) {
  const t = String(tekst || '').trim();
  if (!t) return null;
  if (/^gratis\b/i.test(t)) return 0;
  // 'Vanaf € 79,50' of 'tussen € 20 en € 30' is geen vaste prijs: dan geen prijs voor Google
  if (/\b(vanaf|v\.a\.|tot|tussen)\b/i.test(t) || (t.match(/\d+(?:[.,]\d{1,2})?/g) || []).filter((x) => !/^\d$/.test(x)).length > 1) return null;
  const m = t.match(/(\d{1,4})(?:[.,](\d{1,2}))?/);
  if (!m) return null;
  return Number(`${m[1]}.${(m[2] || '0').padEnd(2, '0')}`);
}

/** Paginanaam (wordt het webadres /agenda/<id>/). Ligt na het aanmaken vast. */
export function maakId(titel, datum, bestaand = []) {
  const basis = String(titel || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' en ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'evenement';
  const jaar = isDatum(datum) ? datum.slice(0, 4) : '';
  let id = jaar && !basis.endsWith(jaar) ? `${basis}-${jaar}` : basis;
  if (id.length < 3) id = `evenement-${id}`;
  const set = new Set(bestaand);
  if (!set.has(id)) return id;
  for (let i = 2; ; i++) if (!set.has(`${id}-${i}`)) return `${id}-${i}`;
}

/** Eén dag of tijd is vol, een andere niet: 'Reserveer zaterdagavond' wordt 'Zaterdagavond: uitverkocht' */
export function dagUitverkocht({ kort, label } = {}) {
  const naam = String(kort || String(label || '').replace(/^reserveer\s+/i, '') || label || '').trim();
  return naam ? `${naam.charAt(0).toUpperCase()}${naam.slice(1)}: uitverkocht` : 'Uitverkocht';
}

/** Leeg formulier voor een nieuw evenement */
export function nieuwItem() {
  return {
    titel: '', ondertitel: '', datum: '', tijd: '', einddatum: '', kort: '', omschrijving: '', prijs: '',
    reserveren: { verplicht: true, via: 'guestplan', guestplanService: '' },
    uitverkocht: false, afbeelding: '', reeks: '', link: '', feiten: [], _notitie: '',
  };
}

/** Van site-vorm (start/eind) naar formuliervorm (datum/tijd/einddatum) */
export function naarFormulier(data) {
  const d = structuredClone(data || {});
  const start = String(d.start || '');
  d.datum = d.datum || start.slice(0, 10);
  d.tijd = d.tijd || (start.length > 10 ? start.slice(11, 16) : '');
  const eind = d.eindOnbekend ? '' : String(d.eind || '');
  d.einddatum = d.einddatum || (eind.slice(0, 10) > d.datum ? eind.slice(0, 10) : '');
  d.eindtijd = d.eindtijd || (eind.length > 10 ? eind.slice(11, 16) : '');
  d.reserveren = { verplicht: true, via: 'guestplan', guestplanService: '', ...(d.reserveren || {}) };
  d.feiten = Array.isArray(d.feiten) ? d.feiten : [];
  // Zelf geschreven datumregel bewaren als die afwijkt van de automatische
  if (d.datumTekst && d.datumTekst === maakDatumTekst({ ...d, diensten: d.reserveren.diensten })) delete d.datumTekst;
  return d;
}

/** Van formulier naar de vorm in de database en op de site */
export function naarOpslag(f) {
  const schoon = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const lang = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  const datum = schoon(f.datum);
  const tijd = isTijd(f.tijd) ? f.tijd : '';
  const einddatum = isDatum(f.einddatum) && f.einddatum > datum ? f.einddatum : '';
  // De eindtijd hoort bij de laatste dag. Staat 'Duurt meer dan één dag' uit, dan telt hij alleen als hij na de begintijd ligt.
  const eindtijd = isTijd(f.eindtijd) && (einddatum || f.eindtijd > tijd) ? f.eindtijd : '';
  const diensten = (Array.isArray(f.reserveren?.diensten) ? f.reserveren.diensten : []).filter((d) => GUESTPLAN_CODE.test(d.service || ''))
    .map((d) => ({ label: schoon(d.label) || 'Reserveer', ...(schoon(d.kort) ? { kort: schoon(d.kort) } : {}), service: d.service, ...(d.uitverkocht ? { uitverkocht: true } : {}) }));
  const uit = {
    titel: schoon(f.titel),
    ...(schoon(f.ondertitel) ? { ondertitel: schoon(f.ondertitel) } : {}),
    start: tijd ? `${datum}T${tijd}` : datum,
    ...(einddatum || eindtijd ? { eind: `${einddatum || datum}${eindtijd ? `T${eindtijd}` : ''}` } : {}),
    tijd: tijd || null,
    datumTekst: schoon(f.datumTekst) || maakDatumTekst({ datum, tijd, einddatum, diensten }),
    kort: schoon(f.kort),
    omschrijving: lang(f.omschrijving) || schoon(f.kort),
    ...(schoon(f.prijs) ? { prijs: schoon(f.prijs) } : {}),
    reserveren: {
      verplicht: f.reserveren?.verplicht !== false,
      via: 'guestplan',
      ...(GUESTPLAN_CODE.test(schoon(f.reserveren?.guestplanService)) ? { guestplanService: schoon(f.reserveren.guestplanService) } : {}),
      ...(diensten.length ? { diensten } : {}),
    },
    ...(f.uitverkocht ? { uitverkocht: true } : {}),
    ...(schoon(f.afbeelding) ? { afbeelding: schoon(f.afbeelding) } : {}),
    ...(f.afbeeldingInfo && schoon(f.afbeelding).startsWith('upload:') ? { afbeeldingInfo: f.afbeeldingInfo } : {}),
    ...(f.reeks === 'high-wine' ? { reeks: 'high-wine' } : {}),
    ...(schoon(f.link) ? { link: schoon(f.link) } : {}),
    ...(Array.isArray(f.feiten) && f.feiten.some(([k, v]) => schoon(k) && schoon(v)) ? { feiten: f.feiten.filter(([k, v]) => schoon(k) && schoon(v)).map(([k, v]) => [schoon(k), schoon(v)]) } : {}),
    bevestigd: true,
    ...(lang(f._notitie) ? { _notitie: lang(f._notitie) } : {}),
  };
  const pw = prijsWaardeUit(uit.prijs);
  if (pw != null) uit.prijsWaarde = pw;
  if (uit.prijsWaarde === 0) uit.gratis = true;
  return uit;
}

/** Splitst de teamnotitie af: { data (openbaar zodra op de site), notitie (alleen team) } */
export function splitsNotitie(opslag) {
  const data = Object.fromEntries(Object.entries(opslag).filter(([k]) => !k.startsWith('_')));
  return { data, notitie: opslag._notitie || null };
}

// ------------------------------------------------------------------------- staat er nog iets van een vorige keer in?
// Een kopie, een concept dat online gaat of een evenement dat van datum verandert: dan blijft er snel iets ouds staan.
const DAG = DAGEN.join('|');
const EN = '(?:,|&|en|of|t/m|tot en met)';
// 'zaterdagavond 6 & zondagmiddag 7 maart 2027' geeft twee datums: de maand en het jaar achteraan gelden voor allebei
const DATUMS = new RegExp(`(?:^|[^\\p{L}\\d])(?:(${DAG})(?:ochtend|middag|avond|nacht)?[^\\S\\n]+)?(\\d{1,2})(?=(?:\\s*${EN}\\s*(?:(?:${DAG})\\p{L}*\\s+)?(\\d{1,2}))*\\s+(${MAANDEN.join('|')})(?!\\p{L})(?:\\s+(\\d{4}))?)`, 'gu');
// 'zaterdag en zondag 28 en 29 november': de zondag hoort dan niet bij de 28e
const RIJTJE = new RegExp(`(?:${DAG})\\p{L}*-?\\s*${EN}\\s*$`, 'u');
const isoVan = (d, maand, jaar) => `${jaar}-${String(MAANDEN.indexOf(maand.toLowerCase()) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
function datumsIn(tekst) {
  const t = String(tekst || '').toLowerCase();
  return [...t.matchAll(DATUMS)]
    .filter(([, , d, laatste]) => !(Number(laatste) < Number(d))) // '31 en 1 januari': dat is niet 31 januari
    .map(({ 1: dag, 2: d, 4: maand, 5: jaar, index }) => ({ dag: dag && !RIJTJE.test(t.slice(Math.max(0, index - 40), index + 1)) ? dag : '', jaar, md: isoVan(d, maand, '').slice(1) }));
}
/** '03-06' → '6 maart' */
const dagMaand = (md) => `${Number(md.slice(3))} ${MAANDEN[Number(md.slice(0, 2)) - 1]}`;
const opsomming = (l) => l.join(', ').replace(/, ([^,]*)$/, ' en $1');
const heeftJaar = (tekst, jaar) => new RegExp(`(^|\\D)${jaar}(?!\\d)`).test(tekst);
const VOLUIT = new RegExp(`(\\d{1,2})\\s+(${MAANDEN.join('|')})\\s+(\\d{4})`, 'gi');
/** Staat het oude jaar er nog in? klopt(iso): welke datums er terecht in staan. '31 december 2027' hoort bij een feest op 1 januari 2028 */
export const heeftOudJaar = (tekst, jaar, klopt) => heeftJaar(String(tekst || '').replace(VOLUIT, (stuk, d, maand, j) => (klopt(isoVan(d, maand, j)) ? '' : stuk)), jaar);

/** Hoort de weekdag bij de datum? 'vrijdag 25 december' is in 2027 een zaterdag. `bij`: de dag waar de tekst over gaat ·
 *  gemeld: datums waar al iets over gezegd is ('6 maart'). Geeft de waarschuwingen. */
export function verkeerdeDagen(tekst, bij, gemeld = []) {
  if (!isDatum(bij)) return [];
  const ver = (iso) => Math.abs(Date.parse(iso) - Date.parse(bij)) / 864e5;
  const j = Number(bij.slice(0, 4));
  const uit = datumsIn(tekst).filter((x) => x.dag && !gemeld.includes(dagMaand(x.md))).map((x) => {
    // Geen jaar erbij: dan de datum die het dichtst bij ligt. Is dat maanden weg, dan kan het ook een jaar eerder of later zijn
    const kan = (x.jaar ? [x.jaar] : [j - 1, j, j + 1]).map((jaar) => `${jaar}-${x.md}`).filter(isDatum).sort((a, b) => ver(a) - ver(b)).filter((iso, i) => !i || ver(iso) < 300);
    const echt = kan.map((iso) => DAGEN[delen(iso).wd]);
    return kan.length && !echt.includes(x.dag) ? `In de tekst staat ‘${x.dag} ${dagMaand(x.md)}’, maar ${dagMaand(x.md)} ${kan[0].slice(0, 4)} is een ${echt[0]}.` : '';
  });
  return [...new Set(uit)].filter(Boolean);
}

const gelijk = (a, b) => { const plat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase(); return Boolean(plat(a)) && plat(a) === plat(b); };
const zonderJaar = (titel) => String(titel ?? '').replace(/(^|\D)20\d{2}(?!\d)/g, '$1');
/** Waarschijnlijk een kopie: dezelfde titel (op het jaartal na), dezelfde tekst of dezelfde Guestplan-code */
export const lijktOp = (a, b, codes) => gelijk(zonderJaar(a.titel), zonderJaar(b.titel)) || ['kort', 'omschrijving', 'tekst'].some((v) => gelijk(a[v], b[v])) || codes(a).some((c) => codes(b).includes(c));
/** Was deze rij uit het beheer er al toen dit onderdeel werd gemaakt (sinds)? */
export const wasErAl = (rij, sinds) => !sinds || !rij.aangemaakt_op || rij.aangemaakt_op < sinds;

/**
 * Horen de Guestplan-codes waar een gast op uitkomt (nu) al bij iets anders? Geeft de waarschuwingen.
 * rijen: de andere onderdelen in het beheer (de oudste gaat voor: daar hoort de code thuis) · codes en wanneer: functies op de data ·
 * stond: de codes die hier al stonden. Die tellen alleen bij iets wat er eerder was: anders krijgt het origineel een vraag over zijn kopie.
 */
export function dubbeleCodes(nu, { rijen, codes, wanneer, stond = [], sinds }) {
  const over = new Set(nu);
  const oudsteEerst = [...rijen].sort((a, b) => String(a.aangemaakt_op || '').localeCompare(String(b.aangemaakt_op || '')));
  return oudsteEerst.flatMap((r) => {
    const dubbel = [...over].filter((c) => codes(r.data).includes(c) && (!stond.includes(c) || wasErAl(r, sinds)));
    if (!dubbel.length) return [];
    dubbel.forEach((c) => over.delete(c));
    const datum = wanneer(r.data);
    return `${dubbel.length > 1 ? `De Guestplan-codes ${opsomming(dubbel)} zijn` : `De Guestplan-code ${dubbel[0]} is`} van ‘${r.data.titel}’${datum ? ` (${datum})` : ''}. Wie op de reserveerknop klikt, komt dus daar uit.`;
  });
}

// Alle codes die bij een evenement staan, en alleen die waar een bezoeker nu op uitkomt (eigen knoppen gaan voor de losse code)
const lijst = (x) => (Array.isArray(x) ? x.filter(Boolean) : []); // een lege plek in één rij mag het opslaan van de rest niet tegenhouden
const alleCodes = (e) => [e.reserveren?.guestplanService, ...lijst(e.reserveren?.diensten).map((d) => d.service)].filter(Boolean);
const codesNu = ({ reserveren: r } = {}) => (r?.verplicht === false ? [] : lijst(r?.diensten).length ? lijst(r.diensten).map((d) => d.service) : [r?.guestplanService]).filter(Boolean);
// Alles wat een bezoeker leest, met de naam die het vak in het formulier heeft
const vakken = (f) => [
  ['Titel', f.titel], ['Korte tekst', f.kort], ['Uitgebreide tekst', f.omschrijving], ['Eigen tekst voor de datum', f.datumTekst], ['Prijs', f.prijs], ['Foto', f.afbeeldingInfo?.alt],
  ...lijst(f.reserveren?.diensten).map((d) => ['Meerdere reserveerknoppen', d.label]), ...lijst(f.feiten).map(([k, v]) => ['Eigen ‘in het kort’-lijstje', `${k}: ${v}`]), ['Ondertitel', f.ondertitel],
].filter(([, t]) => t);
/** Alle dagen van de eerste tot en met de laatste */
function dagenVan({ datum, einddatum }) {
  if (!isDatum(datum)) return [];
  const uit = [datum];
  while (isDatum(einddatum) && uit.at(-1) < einddatum && uit.length < 400) uit.push(new Date(Date.parse(uit.at(-1)) + 864e5).toISOString().slice(0, 10));
  return uit;
}

/**
 * Wat staat er nog in van een vorige keer: de oude datum, het oude jaar, de weekdag of de Guestplan-code van een ander evenement?
 * f: het formulier · anderen: de andere evenementen in het beheer (rijen) · bron: het evenement dat je kopieert (rij) ·
 * oud: dit evenement zoals het nu is opgeslagen · sinds: wanneer het is gemaakt
 */
export function restanten(f, { anderen = [], bron = null, oud = null, sinds, opSite = true, wasOpSite = false } = {}) {
  const uit = [];
  // Een kopie die eerst als concept is bewaard, weet niet meer waar hij vandaan komt: kijk dan naar eerdere evenementen die erop lijken
  const eerder = opSite && !wasOpSite ? anderen.map((r) => r.data).filter((e) => String(e.start || '') < f.datum && lijktOp(e, f, alleCodes)) : [];
  const toen = [bron?.data, oud, ...eerder].filter(Boolean).map((e) => dagenVan(naarFormulier(e)));
  const nu = dagenVan(f);
  const jaren = [...new Set(toen.flat().map((x) => x.slice(0, 4)))].filter((j) => !nu.some((x) => x.startsWith(j)));

  const tekst = vakken(f).map(([naam, t]) => [naam, t, datumsIn(t).map((x) => x.md)]);
  const nog = new Map(); // wat er nog staat → in welke vakken
  const kijk = (wat, past) => { const waar = tekst.filter(([, t, dagen]) => past(t, dagen)).map(([naam]) => naam); if (waar.length) nog.set(wat, waar); };
  for (const md of new Set(toen.flat().map((x) => x.slice(5)))) if (!nu.some((x) => x.endsWith(md))) kijk(dagMaand(md), (t, dagen) => dagen.includes(md));
  // Drie dagen of langer en een dag opgeschoven: 'vanaf 26 november' klopt niet meer als het nu op de 25e begint
  const [eerste, laatst] = [nu[0], nu.at(-1)].map((x) => x?.slice(5));
  if (!nog.size) for (const d of toen.filter((x) => x.length)) for (const [was, wordt] of [[d[0].slice(5), eerste], [d.at(-1).slice(5), laatst]]) {
    if (was !== eerste && was !== laatst) kijk(dagMaand(was), (t, dagen) => dagen.includes(was) && !dagen.includes(wordt));
  }
  const laatste = toen.flat().sort().at(-1);
  for (const j of jaren) kijk(j, (t) => heeftOudJaar(t, j, (iso) => iso > laatste && iso < f.datum));
  if (nog.size) uit.push(`In de tekst staat nog ${opsomming([...nog.keys()].map((x) => `‘${x}’`))}, bij: ${opsomming([...new Set([...nog.values()].flat())])}. Klopt dat nog?`);
  // Een weekdag waar bij de vorige keer opslaan al naar is gevraagd, telt pas weer als het evenement op de site komt
  const weekdagen = (e, gemeld) => verkeerdeDagen(vakken(e).map(([, t]) => t).join(' | '), e.datum, gemeld);
  const gevraagd = oud && (wasOpSite || !opSite) ? weekdagen(naarFormulier(oud)) : [];
  uit.push(...weekdagen(f, [...nog.keys()]).filter((w) => !gevraagd.includes(w)));

  const link = jaren.find((j) => heeftJaar(f.link || '', j));
  if (link) uit.push(`De extra knop gaat nog naar een pagina van ${link}: ${f.link}`);
  // De laatste dag vergeten: bij een kopie staat die uit, en bij het verzetten blijft de oude staan
  const eerst = bron || oud ? toen[0] : [];
  const vergeten = eerst.length > 1 && nu.length && eerst[0] !== nu[0] && (bron ? nu.length === 1 : eerst.at(-1) === nu.at(-1));
  if (vergeten) uit.push(`Het aantal dagen is anders: eerst ${eerst.length}, nu ${nu.length}. Klopt dat?`);
  if (opSite) {
    const al = wasOpSite && oud ? codesNu(oud) : []; // die stonden er al: daar is het de eerste keer al over gegaan
    uit.push(...dubbeleCodes(codesNu(f).filter((c) => !al.includes(c)), {
      rijen: [bron, ...anderen].filter(Boolean), codes: alleCodes, stond: oud ? alleCodes(oud) : [], sinds,
      wanneer: (e) => (isDatum(String(e.start || '').slice(0, 10)) ? datumVoluit(e.start).replace(/^\S+ /, '') : ''),
    }));
  }
  return uit;
}

/** Controle van het formulier. Geeft { fouten: {veld: tekst}, waarschuwingen: [tekst] } */
export function controleer(f, { vandaag } = {}) {
  const fouten = {};
  const waarschuwingen = [];
  const s = (v) => String(v ?? '').trim();
  if (!s(f.titel)) fouten.titel = 'Vul een titel in.';
  else if (s(f.titel).length > LIMIET.titel) fouten.titel = `Maak de titel korter (nu ${s(f.titel).length}, maximaal ${LIMIET.titel} tekens).`;
  if (s(f.ondertitel).length > LIMIET.ondertitel) fouten.ondertitel = `Maximaal ${LIMIET.ondertitel} tekens.`;
  if (!isDatum(f.datum)) fouten.datum = 'Kies een datum.';
  else if (vandaag && f.datum < vandaag && !(isDatum(f.einddatum) && f.einddatum >= vandaag)) waarschuwingen.push('Deze datum is al voorbij. Het evenement komt dan niet meer in de agenda op de site.');
  if (s(f.tijd) && !isTijd(f.tijd)) fouten.tijd = 'Schrijf de tijd als 20:00.';
  if (s(f.einddatum)) {
    if (!isDatum(f.einddatum)) fouten.einddatum = 'Kies een geldige einddatum.';
    else if (isDatum(f.datum) && f.einddatum < f.datum) fouten.einddatum = 'De einddatum ligt vóór de begindatum.';
  }
  if (s(f.eindtijd) && !isTijd(f.eindtijd)) fouten.eindtijd = 'Schrijf de tijd als 23:00.';
  if (!s(f.kort)) fouten.kort = 'Schrijf in één of twee zinnen wat het is.';
  else if (s(f.kort).length > LIMIET.kort) fouten.kort = `Maak dit korter (nu ${s(f.kort).length}, maximaal ${LIMIET.kort} tekens).`;
  else if (s(f.kort).length > LIMIET.kortAdvies) waarschuwingen.push(`De korte tekst is ${s(f.kort).length} tekens. Onder de ${LIMIET.kortAdvies} leest het het fijnst.`);
  if (s(f.omschrijving).length > LIMIET.omschrijving) fouten.omschrijving = `Maximaal ${LIMIET.omschrijving} tekens.`;
  if (s(f.prijs).length > LIMIET.prijs) fouten.prijs = `Maximaal ${LIMIET.prijs} tekens.`;
  const diensten = (Array.isArray(f.reserveren?.diensten) ? f.reserveren.diensten : []).filter((d) => s(d.label) || s(d.service));
  const code = diensten.length ? '' : s(f.reserveren?.guestplanService); // eigen knoppen gaan voor: dan telt deze code niet
  if (code && !GUESTPLAN_CODE.test(code)) fouten.guestplanService = 'Een Guestplan-code bestaat uit 5 tot 12 letters en cijfers, zoals EqvgKbP.';
  if (diensten.some((d) => !GUESTPLAN_CODE.test(s(d.service)))) fouten.diensten = 'Elke reserveerknop heeft een Guestplan-code nodig (5 tot 12 letters en cijfers), of haal de knop weg.';
  else if (diensten.some((d) => !s(d.label))) fouten.diensten = 'Geef elke reserveerknop een tekst, zoals ‘Reserveer zaterdag’.';
  if ((Array.isArray(f.feiten) ? f.feiten : []).some(([k, v]) => Boolean(s(k)) !== Boolean(s(v)))) fouten.feiten = 'Vul bij elke regel beide vakjes in, of haal de regel weg.';
  if (s(f.link) && !/^(\/[a-z0-9\-/#]*|https:\/\/\S+)$/i.test(s(f.link))) fouten.link = 'Begin met / (een pagina op deze site) of met https://.';
  if (s(f.afbeelding).startsWith('upload:') && !s(f.afbeeldingInfo?.alt)) fouten.afbeeldingAlt = 'Beschrijf kort wat er op de foto staat.';
  else if (s(f.afbeeldingInfo?.alt).length > LIMIET.alt) fouten.afbeeldingAlt = `Maximaal ${LIMIET.alt} tekens.`;
  if (s(f._notitie).length > LIMIET.notitie) fouten._notitie = `Maximaal ${LIMIET.notitie} tekens.`;
  return { fouten, waarschuwingen };
}

/** Voor de site: alleen velden die op de site horen; geeft null als het item niet bruikbaar is. */
export function naarSite(id, data) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id || '') || !data || typeof data !== 'object') return null;
  const e = Object.fromEntries(Object.entries(data).filter(([k]) => !k.startsWith('_')));
  if (!e.titel || !isDatum(String(e.start || '').slice(0, 10)) || !e.kort) return null;
  return { id, ...e };
}
