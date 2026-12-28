// Cloudflare Pages Function: GET /api/bierkaart. Geeft de bieren uit Untappd in onze eigen vorm (js/lib/bier-regels.js).
// Twee gebruikers: de bouw van de site (scripts/inhoud-ophalen.mjs) en de bierkaart zelf, die bij elk bezoek kijkt of er iets
// gewisseld is (js/modules/bierkaart.js, met ?heb=<afdruk van de lijst die er al staat>).
// Instellen in Cloudflare (Pages > Settings > Variables and Secrets, Production):
//   UNTAPPD_API_EMAIL, UNTAPPD_API_TOKEN (allebei als secret; een sleutel die alleen kan lezen) en UNTAPPD_LOCATION_ID (22030)
import { bierkaart, antwoordVoor } from '../../api/lib/untappd.mjs';

const KORT = 60; // seconden: hoe druk het ook is op de bierkaart, er gaat hooguit één vraag per minuut naar Untappd
const geheugen = new Map(); // zolang deze server draait; daarachter de gedeelde cache van Cloudflare

export async function onRequestGet({ env, request }) {
  const basis = new URL('/api/_bier/', request.url).href;
  const cache = globalThis.caches?.default;
  const bewaar = {
    async lees(k) {
      const hier = geheugen.get(k);
      if (hier && hier.tot > Date.now()) return hier.tekst;
      return (await cache?.match(basis + k))?.text() ?? null;
    },
    async schrijf(k, tekst, seconden) {
      if (geheugen.size > 20) geheugen.clear();
      geheugen.set(k, { tekst, tot: Date.now() + seconden * 1000 });
      await cache?.put(basis + k, new Response(tekst, { headers: { 'Cache-Control': `public, max-age=${seconden}` } }));
    },
  };
  let data = JSON.parse(await bewaar.lees('nu').catch(() => null) || 'null');
  if (!data) {
    data = await bierkaart({ env, bewaar });
    // Ook een storing onthouden we even: anders krijgt Untappd juist dan een vraag per bezoeker
    await bewaar.schrijf('nu', JSON.stringify(data), KORT).catch(() => {});
  }
  return new Response(JSON.stringify(antwoordVoor(data, new URL(request.url).searchParams.get('heb'))), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' },
  });
}

export function onRequest() {
  return new Response('Methode niet toegestaan', { status: 405, headers: { Allow: 'GET' } });
}
