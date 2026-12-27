// Waar komt een bezoeker vandaan? Eén korte, leesbare naam ('instagram', 'nieuwsbrief-2026-12-gondel-bites',
// 'facebook-advertentie-gondel') die bij een reservering naar Guestplan meegaat. Bewust géén klik-ID's of andere
// codes: fbclid en gclid vertellen ons alleen dát iemand van Meta of Google komt, de waarde gebruiken we niet.
// Zonder DOM, zodat de unit-tests dit bestand los kunnen gebruiken. Uitleg: docs/09, 'Meten'.

const schoon = (t, max = 50) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9.]+/g, '-').replace(/-{2,}/g, '-').slice(0, max).replace(/^[-.]+|[-.]+$/g, '');

// Korte namen die Instagram en Meta zelf in links zetten ({{site_source_name}} geeft fb, ig, msg of an)
const NAMEN = { ig: 'instagram', fb: 'facebook', msg: 'messenger', an: 'meta', newsletter: 'nieuwsbrief', gmb: 'google', gbp: 'google' };
const BETAALD = /^(paid|cpc|ppc|cpm|ads?|advertentie|display|paid[-_ ]?social|social[-_ ]?paid)$/i;

// Eigen adressen en de betaal- en reserveerschermen: wie daarvandaan terugkomt, was al op onze site
const NIET_TELLEN = /(^|\.)(wieetsjaf\.nl|wieetsjaf\.pages\.dev|jelger1\.github\.io|guestplan\.(com|io|app)|etender-connect\.com|stripe\.com|localhost)$/;
const SITES = [
  [/^(mail\.google\.com|com\.google\.android\.gm|outlook\..+|.+\.mail\.yahoo\.com|webmail\..+)$/, 'e-mail'],
  [/(^|\.)google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/, 'google'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
  [/(^|\.)ecosia\.org$/, 'ecosia'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'facebook'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'],
  [/(^|\.)tripadvisor\.[a-z.]+$/, 'tripadvisor'],
  [/(^|\.)untappd\.com$/, 'untappd'],
  [/(^|\.)chatgpt\.com$/, 'chatgpt'],
];

function vanSite(verwijzer) {
  let host;
  try { host = new URL(verwijzer).hostname.toLowerCase(); } catch { return ''; }
  if (!host || NIET_TELLEN.test(host)) return '';
  return SITES.find(([patroon]) => patroon.test(host))?.[1] || schoon(host.replace(/^www\./, ''));
}

/**
 * @returns {{ naam: string, zeker: boolean }} naam is leeg als de herkomst onbekend is. zeker = het stond in de link
 *   zelf (campagne of klik-ID); dat gaat vóór wat we eerder in dit bezoek onthielden, een gewone verwijzing niet.
 */
export function bepaalHerkomst(adres, verwijzer = '') {
  const q = new URL(adres, 'https://www.wieetsjaf.nl').searchParams;
  const ruweBron = schoon(q.get('utm_source'));
  if (ruweBron) {
    const bron = NAMEN[ruweBron] || ruweBron;
    const delen = [bron, BETAALD.test((q.get('utm_medium') || '').trim()) ? 'advertentie' : '', schoon(q.get('utm_campaign'))];
    return { naam: delen.filter(Boolean).join('-').slice(0, 80), zeker: true };
  }
  if (q.has('gclid') || q.has('gbraid') || q.has('wbraid')) return { naam: 'google-advertentie', zeker: true };
  const site = vanSite(verwijzer);
  // fbclid staat ook achter gewone links op Facebook en Instagram: dat is dus geen bewijs van een advertentie
  if (q.has('fbclid')) return { naam: ['instagram', 'facebook'].includes(site) ? site : 'facebook-of-instagram', zeker: true };
  return { naam: site, zeker: false };
}

/**
 * De naam in het Guestplan-rapport ‘Reserveringen per bron’. Alles via de site begint met ‘website’: bij alleen ‘google’
 * lijkt het alsof iemand met Google's eigen reserveerknop boekte. Een nieuwsbrief of advertentie houdt de naam van de
 * campagne; die staat ook in de knoppen van de mail zelf, dus zo blijft één campagne één regel in het rapport.
 */
export function naamInRapport(naam) {
  if (!naam) return 'website';
  return /^nieuwsbrief(-|$)|-advertentie(-|$)/.test(naam) ? naam : `website-via-${naam}`.slice(0, 80);
}

/** Zet de herkomst in een directe Guestplan-link; andere links blijven zoals ze zijn. */
export function metHerkomst(href, naam) {
  if (!naam) return href;
  let u;
  try { u = new URL(href); } catch { return href; }
  if (!/(^|\.)guestplan\.(com|io)$/.test(u.hostname) || u.searchParams.has('referral')) return href;
  u.searchParams.set('referral', naam);
  return u.href;
}
