// Cloudflare Pages Function: POST /api/aanvraag (aanvraagformulier De Kluis en groepen)
// Instellen in Cloudflare (Pages > Settings > Variables and Secrets):
//   RESEND_API_KEY (secret; liefst een aparte sleutel met alleen 'Sending access' voor wieetsjaf.nl)
//   optioneel: AANVRAAG_NAAR (standaard info@wieetsjaf.nl), AANVRAAG_AFZENDER (standaard Dé Wieëtsjaf <aanvraag@wieetsjaf.nl>)
import { verwerkAanvraag, maakRem } from '../../api/lib/aanvraag.mjs';

const rem = maakRem();
const kopjes = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const antwoord = (status, body) => new Response(JSON.stringify(body), { status, headers: kopjes });

export async function onRequestPost({ request, env }) {
  // Alleen vanaf de eigen site (browsers sturen bij een POST altijd een Origin mee)
  const herkomst = request.headers.get('Origin');
  if (herkomst && herkomst !== new URL(request.url).origin) return antwoord(403, { ok: false, reden: 'herkomst' });
  if (!String(request.headers.get('Content-Type') || '').includes('application/json')) return antwoord(415, { ok: false, reden: 'type' });
  const ip = request.headers.get('CF-Connecting-IP') || 'onbekend';
  if (!rem(ip)) return antwoord(429, { ok: false, reden: 'te-vaak' });

  let invoer;
  try {
    const ruw = await request.text();
    if (ruw.length > 20_000) return antwoord(413, { ok: false, reden: 'te-groot' });
    invoer = JSON.parse(ruw);
  } catch {
    return antwoord(400, { ok: false, reden: 'ongeldig' });
  }
  const { status, body } = await verwerkAanvraag(invoer, { env });
  return antwoord(status, body);
}

export function onRequest() {
  return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
}
