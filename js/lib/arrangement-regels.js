// Regels voor de arrangementen uit het beheer (ook de gondels met Bites & Drinks). Gedeeld door de beheerpagina
// (browser), het ophalen en bouwen (scripts/) en de tests. Geen DOM.
//
// Eén rij per arrangement in de database (site_items, soort 'arrangement', id = webadres, zie arrPad):
//   { titel, ondertitel?, kort, tekst?, prijs?, tot?, uitgelicht?, uitverkocht?, afbeelding?, afbeeldingInfo?,
//     menus?: [{ titel, prijs?, noot?, gangen: [[label, naam, omschrijving]] }], feiten?: [[naam, waarde]],
//     reserveren: { via, guestplanService?, diensten?: [{ label, service }] } }
// Alleen bij de gondels (GONDEL_ID) ook: opties, plank, wisselen, verhaal. Hoe de gondelpagina eruitziet (kop, video en
// foto's) blijft in data/arrangementen.json; samenvoegen() legt de teksten uit het beheer daaroverheen.
import { isDatum, GUESTPLAN_CODE, verkeerdeDagen, lijktOp, wasErAl, dubbeleCodes, heeftOudJaar } from './agenda-regels.js';

export const GONDEL_ID = 'alpine-gondel-dining';
// Het Chefsmenu (menu van de maand) wordt net zo bewaard als een arrangement, maar hoort op de site en in het beheer bij de
// menukaart. Er is er altijd maar één: voor een nieuwe maand pas je hetzelfde menu aan.
export const CHEFSMENU_ID = 'chefsmenu';
/** Adres van de pagina op de site */
export const arrPad = (id) => (id === CHEFSMENU_ID ? '/menukaart/chefsmenu/' : `/arrangementen/${id}/`);
export const LIMIET_ARR = { titel: 60, ondertitel: 60, kort: 220, tekst: 1500, prijs: 70, menus: 6, gangen: 14, gang: 90, label: 40, waarde: 320, punt: 180, alinea: 400, notitie: 1000 };

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const schoon = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const lang = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const lijst = (x) => (Array.isArray(x) ? x.filter(Boolean) : []); // een lege plek in één rij mag het opslaan van de rest niet tegenhouden
/** Eén regel = één punt (tekstvak in het beheer) */
export const regels = (s) => (Array.isArray(s) ? s : String(s ?? '').split(/\r?\n/)).map(schoon).filter(Boolean);
const bedrag = (x) => { const n = Number(x); return `€ ${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')}`; };

/** 'Tot en met 21 januari 2027' */
export function periodeTekst(tot) {
  if (!isDatum(tot)) return '';
  const [j, m, d] = tot.split('-').map(Number);
  return `Tot en met ${d} ${MAANDEN[m - 1]} ${j}`;
}
/** Grote kop op de homepage in twee delen: 'Borrelen of dineren' / 'in een gondel'. Eén woord blijft één deel. */
export function kopDelen(titel) {
  const w = schoon(titel).split(' ');
  if (w.length < 2) return [w[0], ''];
  let beste = 1;
  const verschil = (i) => Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
  for (let i = 2; i < w.length; i++) if (verschil(i) < verschil(beste)) beste = i;
  return [w.slice(0, beste).join(' '), w.slice(beste).join(' ')];
}

const dienstenNaarOpslag = (d) => lijst(d).map((x) => ({ label: schoon(x.label), service: schoon(x.service) })).filter((x) => x.label || x.service);
const feitenNaarOpslag = (f) => lijst(f).map(([k, v]) => [schoon(k), schoon(v)]).filter(([k, v]) => k || v);
const metInhoud = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== false && !(Array.isArray(v) && !v.length)));

/** Van formulier (of data/arrangementen.json) naar de vorm in de database: vaste volgorde, zonder lege velden */
export function arrNaarOpslag(f) {
  const upload = schoon(f.afbeelding).startsWith('upload:');
  return {
    titel: schoon(f.titel),
    ...metInhoud({ ondertitel: schoon(f.ondertitel) }),
    kort: schoon(f.kort),
    ...metInhoud({
      tekst: lang(f.tekst),
      prijs: schoon(f.prijs),
      tot: isDatum(f.tot) ? f.tot : '',
      uitgelicht: Boolean(f.uitgelicht),
      uitverkocht: Boolean(f.uitverkocht),
      afbeelding: schoon(f.afbeelding),
      afbeeldingInfo: upload ? f.afbeeldingInfo : undefined,
      menus: lijst(f.menus).map((m) => ({
        titel: schoon(m.titel),
        ...(m.prijs != null ? { prijs: m.prijs } : {}),
        ...metInhoud({ noot: schoon(m.noot) }),
        gangen: lijst(m.gangen).map((g) => [schoon(g[0]), schoon(g[1]), schoon(g[2])]).filter((g) => g.some(Boolean)),
      })).filter((m) => m.titel || m.prijs != null || m.noot || m.gangen.length),
      feiten: feitenNaarOpslag(f.feiten),
    }),
    reserveren: { via: 'guestplan', ...metInhoud({ guestplanService: schoon(f.reserveren?.guestplanService), diensten: dienstenNaarOpslag(f.reserveren?.diensten) }) },
    ...metInhoud({
      opties: lijst(f.opties).map((o) => ({
        id: schoon(o.id),
        ...metInhoud({ label: schoon(o.label) }),
        titel: schoon(o.titel), prijs: schoon(o.prijs), kort: schoon(o.kort),
        punten: regels(o.punten),
        diensten: dienstenNaarOpslag(o.diensten),
        ...metInhoud({ uitverkocht: Boolean(o.uitverkocht), verborgen: Boolean(o.verborgen) }),
      })),
      wisselen: regels(f.wisselen),
      plank: f.plank ? { tekst: schoon(f.plank.tekst), uitleg: schoon(f.plank.uitleg), prijs: schoon(f.plank.prijs) } : undefined,
      verhaal: regels(f.verhaal),
    }),
  };
}

const CODE_FOUT = 'Een Guestplan-code bestaat uit 5 tot 12 letters en cijfers, zoals 4MgTmJ4.';
/**
 * Controle van de opslagvorm. fouten: 'titel', 'menu-0-titel', 'menu-0-gangen', 'optie-1-prijs' …
 * Prijzen in menu's zijn getallen; NaN betekent: onleesbaar ingevuld.
 */
export function controleerArr(d, { vandaag = '', gondel = false } = {}) {
  const fouten = {};
  const waarschuwingen = [];
  const max = (veld, tekst, n) => { if (String(tekst || '').length > n) fouten[veld] = `Maak dit korter (nu ${String(tekst).length}, maximaal ${n} tekens).`; };
  if (!d.titel) fouten.titel = 'Vul een titel in.'; else max('titel', d.titel, LIMIET_ARR.titel);
  if (!d.kort) fouten.kort = 'Schrijf in één of twee zinnen wat het is.'; else max('kort', d.kort, LIMIET_ARR.kort);
  max('ondertitel', d.ondertitel, LIMIET_ARR.ondertitel);
  max('tekst', d.tekst, LIMIET_ARR.tekst);
  max('prijs', d.prijs, LIMIET_ARR.prijs);
  if (!d.tot) waarschuwingen.push('Er is geen laatste dag ingevuld. Dit blijft dus op de site staan tot je het er zelf af haalt.');
  else if (vandaag && d.tot < vandaag) waarschuwingen.push('De laatste dag is al voorbij. Dit is dan niet meer te boeken op de site.');
  const dienstenFout = (ds) => (lijst(ds).some((x) => !GUESTPLAN_CODE.test(x.service)) ? `Elke reserveerknop heeft een code nodig. ${CODE_FOUT}` : lijst(ds).some((x) => !x.label) ? 'Geef elke reserveerknop een tekst, zoals ‘Reserveer voor de avond’.' : '');
  if (d.reserveren?.guestplanService && !lijst(d.reserveren.diensten).length && !GUESTPLAN_CODE.test(d.reserveren.guestplanService)) fouten.guestplanService = CODE_FOUT;
  const df = dienstenFout(d.reserveren?.diensten);
  if (df) fouten.diensten = df;
  if (lijst(d.menus).length > LIMIET_ARR.menus) fouten.menus = `Maximaal ${LIMIET_ARR.menus} menu’s.`;
  lijst(d.menus).forEach((m, i) => {
    if (!m.titel) fouten[`menu-${i}-titel`] = 'Geef het menu een naam.'; else max(`menu-${i}-titel`, m.titel, LIMIET_ARR.titel);
    if (Number.isNaN(m.prijs) || (m.prijs != null && !(m.prijs > 0 && m.prijs <= 999))) fouten[`menu-${i}-prijs`] = 'Schrijf de prijs als 49,50.';
    max(`menu-${i}-noot`, m.noot, LIMIET_ARR.waarde);
    if (!m.gangen.length) fouten[`menu-${i}-gangen`] = 'Vul minstens één gang in, of haal dit menu weg.';
    else if (m.gangen.some((g) => !g[1])) fouten[`menu-${i}-gangen`] = 'Bij een gang ontbreekt de naam van het gerecht.';
    else if (m.gangen.length > LIMIET_ARR.gangen) fouten[`menu-${i}-gangen`] = `Maximaal ${LIMIET_ARR.gangen} gangen.`;
    else if (m.gangen.some((g) => g[0].length > LIMIET_ARR.label || g[1].length > LIMIET_ARR.gang || g[2].length > LIMIET_ARR.waarde)) fouten[`menu-${i}-gangen`] = 'Een van de gangen is te lang. Maak de tekst korter.';
  });
  if (lijst(d.feiten).some(([k, v]) => !k || !v)) fouten.feiten = 'Vul bij elke regel beide vakjes in, of haal de regel weg.';
  else if (lijst(d.feiten).some(([k, v]) => k.length > LIMIET_ARR.label || v.length > LIMIET_ARR.waarde)) fouten.feiten = `Een regel is te lang (maximaal ${LIMIET_ARR.waarde} tekens).`;
  if (d.uitgelicht && !gondel && !d.afbeelding) fouten.foto = 'Kies een foto. Die is nodig als dit groot op de homepage staat.';
  if (String(d.afbeelding || '').startsWith('upload:') && !schoon(d.afbeeldingInfo?.alt)) fouten.foto = 'Beschrijf kort wat er op de foto staat.';
  if (gondel) {
    if (!lijst(d.opties).some((o) => !o.verborgen)) fouten.opties = 'Laat minstens één keuze op de site staan. Stoppen de gondels helemaal? Zet dan onderaan ‘Op de site’ uit.';
    lijst(d.opties).forEach((o, i) => {
      for (const [veld, naam] of [['titel', 'een naam'], ['prijs', 'een prijs'], ['kort', 'een korte tekst']]) if (!o[veld]) fouten[`optie-${i}-${veld}`] = `Vul ${naam} in.`;
      max(`optie-${i}-titel`, o.titel, LIMIET_ARR.titel);
      max(`optie-${i}-prijs`, o.prijs, LIMIET_ARR.prijs);
      max(`optie-${i}-kort`, o.kort, LIMIET_ARR.waarde);
      max(`optie-${i}-label`, o.label, 20);
      if (o.punten.some((p) => p.length > LIMIET_ARR.punt)) fouten[`optie-${i}-punten`] = `Eén punt is te lang (maximaal ${LIMIET_ARR.punt} tekens).`;
      const f = !lijst(o.diensten).length ? 'Voeg minstens één reserveerknop toe.' : dienstenFout(o.diensten);
      if (f) fouten[`optie-${i}-diensten`] = f;
    });
    for (const [veld, tekst] of Object.entries(d.plank || {})) if (!tekst) fouten[`plank-${veld}`] = 'Vul dit in.'; else max(`plank-${veld}`, tekst, LIMIET_ARR.alinea);
    for (const veld of ['wisselen', 'verhaal']) if (lijst(d[veld]).some((a) => a.length > LIMIET_ARR.alinea)) fouten[veld] = `Eén alinea is te lang (maximaal ${LIMIET_ARR.alinea} tekens).`;
  }
  return { fouten, waarschuwingen };
}

// ----------------------------------------------------------------------------- oude prijzen en datums in de tekst
const teksten = (d) => [
  ['Titel', d.titel], ['Korte tekst', d.kort], ['Uitgebreide tekst', d.tekst], ['Ondertitel', d.ondertitel], ['Prijs in het overzicht', d.prijs],
  ...lijst(d.menus).flatMap((m) => [[m.titel, m.titel], [m.titel, m.prijs != null ? bedrag(m.prijs) : ''], [m.titel, m.noot]]),
  ...lijst(d.feiten).map(([k, v]) => [k, v]),
  ...lijst(d.opties).filter((o) => !o.verborgen).flatMap((o) => [[o.titel, o.kort], [o.titel, o.prijs], ...lijst(o.punten).map((p) => [o.titel, p])]),
  ['Alpenplank', Object.values(d.plank || {}).join(' ')], ['Al gereserveerd?', lijst(d.wisselen).join(' ')], ['Verhaal', lijst(d.verhaal).join(' ')],
].filter(([, t]) => t);
const bedragenIn = (t) => [...String(t || '').matchAll(/€\s?(\d{1,4}(?:[.,]\d{2})?)(?![\d])/g)].map((m) => m[1].replace('.', ',').replace(/,00$/, ''));
/** Is een prijs of de laatste dag veranderd, maar staat de oude nog ergens in de tekst? kopie: oud is een ander arrangement. Geeft [{ oud, waar }] */
export function restjes(oud, nieuw, kopie = false) {
  if (!oud || !nieuw) return [];
  // Wat het echt kost, staat bij de menu's en de keuzes. 'Prijs in het overzicht' is een samenvatting: die telt alleen als
  // prijs wanneer er geen menu's of keuzes met een prijs zijn. Anders zou een oud bedrag dat daar is blijven staan zichzelf
  // goedkeuren, en krijg je geen seintje als je alleen de prijs in het blok aanpast.
  const los = (d) => [...lijst(d.menus).filter((m) => m.prijs != null).flatMap((m) => bedragenIn(bedrag(m.prijs))), ...lijst(d.opties).flatMap((o) => bedragenIn(o.prijs))];
  const prijzen = (d) => (los(d).length ? los(d) : bedragenIn(d.prijs));
  const nu = new Set(prijzen(nieuw));
  const weg = new Set(prijzen(oud).filter((p) => !nu.has(p)));
  // Andersom: alleen de samenvatting kreeg een nieuw bedrag, dat bij geen enkel menu of keuze staat
  const [overzichtOud, overzichtNieuw] = [bedragenIn(oud.prijs), bedragenIn(nieuw.prijs)];
  if (overzichtNieuw.some((p) => !nu.has(p) && !overzichtOud.includes(p))) for (const p of overzichtOud) if (!overzichtNieuw.includes(p)) weg.add(p);
  const uit = [];
  for (const p of weg) {
    const waar = [...new Set(teksten(nieuw).filter(([, t]) => bedragenIn(t).includes(p)).map(([w]) => w))];
    if (waar.length) uit.push({ oud: `€ ${p}`, waar });
  }
  // De oude laatste dag en het oude jaar. Volgend jaar op dezelfde dag (Kerst): dan klopt '26 december' nog, maar '2026' niet meer
  if (isDatum(oud.tot) && nieuw.tot !== oud.tot) {
    const j = oud.tot.slice(0, 4);
    const plek = (past) => [...new Set(teksten(nieuw).filter(([, t]) => past(t)).map(([w]) => w))];
    const dagVan = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MAANDEN[m - 1]}`; };
    const heeft = (t, dag) => new RegExp(`(^|\\D)${dag}`, 'i').test(t);
    const zoek = dagVan(oud.tot);
    // Staat de nieuwe laatste dag in hetzelfde vak, dan is dat vak bijgewerkt: '25, 26 en 27 december'
    const dag = String(nieuw.tot || '').slice(5) === oud.tot.slice(5) ? [] : plek((t) => heeft(t, zoek) && !(isDatum(nieuw.tot) && heeft(t, dagVan(nieuw.tot))));
    // Verleng je hetzelfde arrangement, dan klopt het begin nog: 'van 1 november 2026 tot en met 31 januari 2027'
    const klopt = (iso) => iso < nieuw.tot && (kopie ? iso > oud.tot : iso !== oud.tot);
    const jaar = String(nieuw.tot || '').startsWith(j) ? [] : plek((t) => heeftOudJaar(t, j, klopt)).filter((w) => !dag.includes(w)); // daar kijk je al
    if (dag.length) uit.push({ oud: zoek, waar: dag });
    if (jaar.length) uit.push({ oud: j, waar: jaar });
  }
  return uit;
}

/** Alle Guestplan-codes die bij een arrangement staan (bij de gondels ook die van de twee keuzes) */
const alleCodes = (d) => [d.reserveren?.guestplanService, ...[d.reserveren, ...lijst(d.opties)].flatMap((x) => lijst(x?.diensten).map((y) => y.service))].filter(Boolean);
const codesNu = (d) => (lijst(d.reserveren?.diensten).length ? alleCodes({ ...d, reserveren: { diensten: d.reserveren.diensten } }) : alleCodes(d));
/** Staat er nog iets in van een vorige keer? Zie restanten() in agenda-regels.js: oude prijzen, de oude laatste dag, het oude jaar, de weekdag en de Guestplan-code */
export function restantenArr(d, { anderen = [], bron = null, oud = null, sinds, opSite = true, wasOpSite = false } = {}) {
  const vorige = [oud, bron?.data, ...(opSite && !wasOpSite ? anderen.filter((r) => wasErAl(r, sinds) && lijktOp(r.data, d, alleCodes)).map((r) => r.data) : [])].filter(Boolean);
  const nog = new Map();
  for (const r of vorige.flatMap((v) => restjes(v, d, v !== oud))) nog.set(r.oud, [...new Set([...(nog.get(r.oud) || []), ...r.waar])]);
  const al = wasOpSite && oud ? codesNu(oud) : [];
  const weekdagen = (a, gemeld) => verkeerdeDagen(teksten(a).map(([, t]) => t).join(' | '), a.tot, gemeld);
  const gevraagd = oud && (wasOpSite || !opSite) ? weekdagen(oud) : [];
  return [
    ...[...nog].map(([o, waar]) => `In de tekst staat nog ‘${o}’, bij: ${waar.join(', ')}.`),
    ...weekdagen(d, [...nog.keys()]).filter((w) => !gevraagd.includes(w)),
    ...(opSite ? dubbeleCodes(codesNu(d).filter((c) => !al.includes(c)), {
      rijen: [bron, ...anderen].filter(Boolean), codes: alleCodes, stond: oud ? alleCodes(oud) : [], sinds, wanneer: (a) => periodeTekst(a.tot).toLowerCase(),
    }) : []),
  ];
}

// ------------------------------------------------------------------------------------------------- naar de site
/** Voor de site: null als het arrangement niet bruikbaar is */
export function arrNaarSite(id, data) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id || '') || !data || typeof data !== 'object') return null;
  const d = arrNaarOpslag(data);
  if (Object.keys(controleerArr(d, { gondel: id === GONDEL_ID }).fouten).length) return null;
  return { id, ...d };
}
/** Uitgelicht eerst, daarna wat het eerst afloopt */
const opVolgorde = (a, b) => Number(Boolean(b.uitgelicht)) - Number(Boolean(a.uitgelicht)) || (a.tot || '9999').localeCompare(b.tot || '9999') || a.titel.localeCompare(b.titel);

/** Legt de arrangementen uit het beheer over de vormgeving uit data/arrangementen.json. Alleen wat in het beheer staat, komt op de site. */
export function samenvoegen(bestand, uitBeheer) {
  return uitBeheer.map((a) => {
    const vast = bestand.find((b) => b.id === a.id) || {};
    const { afbeelding, ...rest } = a;
    const gondel = a.id === GONDEL_ID;
    // Staan alle keuzes van de gondels op uitverkocht, dan is het hele arrangement dat: overal 'Uitverkocht' in plaats van
    // 'Kies en reserveer' (homepage, overzicht, de vaste knoppen en de reserveerpagina)
    const keuzes = lijst(a.opties).filter((o) => !o.verborgen);
    return {
      ...(gondel ? { held: vast.held, afbeeldingen: vast.afbeeldingen, ...(vast.kop?.join(' ') === a.titel ? { kop: vast.kop } : {}) } : { afbeeldingen: afbeelding ? [afbeelding] : [] }),
      archiveren: gondel,
      ...rest,
      ...(keuzes.length && keuzes.every((o) => o.uitverkocht) ? { uitverkocht: true } : {}),
    };
  }).sort(opVolgorde);
}
/** data/arrangementen.json in dezelfde vorm als uit het beheer (bouwen zonder --inhoud, overzetten) */
export const uitBestand = (a) => ({ id: a.id, ...arrNaarOpslag({ ...a, afbeelding: a.id === GONDEL_ID ? '' : a.afbeeldingen?.[0] }) });

/** Wat er veranderd is, voor het logboek */
export function verschilArr(oud, nieuw) {
  if (!oud || !nieuw) return '';
  const a = arrNaarOpslag(oud); const b = arrNaarOpslag(nieuw);
  const s = (x) => JSON.stringify(x ?? null);
  const uit = [];
  if (a.titel !== b.titel) uit.push(`${a.titel} → ${b.titel}`);
  if (s(a.prijs) !== s(b.prijs)) uit.push(`prijs ${a.prijs || 'leeg'} → ${b.prijs || 'leeg'}`);
  if (s(a.tot) !== s(b.tot)) uit.push(b.tot ? periodeTekst(b.tot).toLowerCase() : 'zonder laatste dag');
  if (s(a.uitverkocht) !== s(b.uitverkocht)) uit.push(b.uitverkocht ? 'uitverkocht' : 'weer te boeken');
  if (s(a.uitgelicht) !== s(b.uitgelicht)) uit.push(b.uitgelicht ? 'op de homepage' : 'niet meer op de homepage');
  for (const o of lijst(b.opties)) if (s(o) !== s(lijst(a.opties).find((x) => x.id === o.id))) uit.push(o.titel);
  if (s(a.menus) !== s(b.menus)) uit.push('menu');
  if (s(a.reserveren) !== s(b.reserveren)) uit.push('reserveerknop');
  if (s([a.afbeelding, a.afbeeldingInfo]) !== s([b.afbeelding, b.afbeeldingInfo])) uit.push('foto');
  if (s([a.kort, a.tekst, a.ondertitel, a.feiten, a.plank, a.wisselen, a.verhaal]) !== s([b.kort, b.tekst, b.ondertitel, b.feiten, b.plank, b.wisselen, b.verhaal])) uit.push('tekst');
  return uit.length > 3 ? `${uit.slice(0, 3).join(' · ')} en meer` : uit.join(' · ');
}
