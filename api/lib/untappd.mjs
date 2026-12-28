// De bieren uit Untappd for Business, voor de bierkaart op de site. Draait alleen op de server (functions/api/bierkaart.js en
// lokaal scripts/dev-server.mjs) en in scripts/untappd-sync.mjs. Documentatie: https://docs.business.untappd.com/ (zie ook docs/03-untappd-integratie.md).
//
// - De sleutel komt uit omgevingsvariabelen en verlaat de server nooit. Gebruik een sleutel die alleen kan lezen
//   (Untappd: Settings > API Access Tokens > Read only).
// - Alles wat in Untappd gepubliceerd staat, komt op de site. Een concept of een menu dat niet gepubliceerd is, niet.
// - Eerst één lichte vraag: welke menu's zijn er en wanneer zijn ze veranderd? Alleen als daar iets nieuws in staat, halen we de
//   bieren zelf op. Dat is netter voor Untappd, en hun bezoekcijfers tellen onze controle dan niet mee als bezoek. De datum van een
//   menu verspringt bij elke wijziging aan een bier, prijs of kopje (nagekeken op 28-12-2026). Voor wat dat zou missen, zoals een
//   nieuwe naam die Untappd zelf aan een bier geeft, halen we de bieren na een half uur hoe dan ook opnieuw op.
import { menuUitUntappd, afdrukVan } from '../../js/lib/bier-regels.js';

const API = 'https://business.untappd.com/api/v1';
const BEWAAR = 30 * 60; // seconden

export function leesConfig(env = {}) {
  return { email: env.UNTAPPD_API_EMAIL || '', token: env.UNTAPPD_API_TOKEN || '', locatie: String(env.UNTAPPD_LOCATION_ID || '') };
}
export const isIngesteld = (c) => Boolean(c.email && c.token && /^\d+$/.test(c.locatie));

async function haal(pad, c) {
  const res = await fetch(`${API}/${pad}`, {
    headers: { Authorization: `Basic ${btoa(`${c.email}:${c.token}`)}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.json();
}

/**
 * bewaar: { lees(sleutel) → tekst of null, schrijf(sleutel, tekst, seconden) }. Gaat het bewaren mis, dan halen we gewoon opnieuw op.
 * Geeft altijd iets terug dat naar buiten mag (nooit de sleutel): { status: 'ok', opgehaald, afdruk, menus } of { status, reden }.
 */
export async function bierkaart({ env, bewaar, nu = Date.now() }) {
  const c = leesConfig(env);
  if (!isIngesteld(c)) return { status: 'niet-ingesteld' };
  try {
    const lijst = (await haal(`locations/${c.locatie}/menus`, c))?.menus;
    if (!Array.isArray(lijst)) throw new Error('geen lijst met menu’s');
    const open = lijst.filter((m) => m && m.unpublished !== true && m.draft !== true && Number.isInteger(m.id)).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    if (!open.length) return { status: 'leeg' };
    const versie = afdrukVan(open.map((m) => [m.id, m.updated_at, m.position]));
    const eerder = await bewaar?.lees(versie).catch(() => null);
    if (eerder) return JSON.parse(eerder);
    const menus = (await Promise.all(open.map((m) => haal(`menus/${m.id}?full=true&source_name=${encodeURIComponent('Website (automatisch)')}`, c)))).map(menuUitUntappd).filter((m) => m.groepen.length);
    const uit = { status: 'ok', opgehaald: new Date(nu).toISOString(), afdruk: afdrukVan(menus), menus };
    await bewaar?.schrijf(versie, JSON.stringify(uit), BEWAAR).catch(() => {});
    return uit;
  } catch (fout) {
    return { status: 'fout', reden: fout.name === 'TimeoutError' ? 'duurde te lang' : [401, 403].includes(fout.status) ? 'geen toegang' : 'storing' };
  }
}

/** De browser stuurt mee welke lijst hij al heeft (?heb=<afdruk>). Is dat dezelfde, dan hoeft de hele lijst niet nog eens over de lijn. */
export const antwoordVoor = (data, heb) => (data.status === 'ok' && heb && heb === data.afdruk ? { status: 'ok', afdruk: data.afdruk, zelfde: true } : data);
