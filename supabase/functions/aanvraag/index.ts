// Aanvraagformulier De Kluis, de zaal en groepen (Supabase Edge Function, openbaar: geen JWT nodig).
//
//   POST (JSON, alleen vanaf de eigen site) -> controleren en versturen met api/lib/aanvraag.mjs, dat bij het plaatsen
//   als ./aanvraag.mjs naast dit bestand komt (scripts/beheer/installeer.mjs). Er gaan twee mails via Resend: de aanvraag
//   naar AANVRAAG_NAAR en een bevestiging naar de gast. De aanvraag zelf wordt nergens opgeslagen.
//
// Remmen tegen misbruik:
//   - per IP-adres maximaal 5 keer per 10 minuten, alleen in het werkgeheugen (het IP-adres wordt niet opgeslagen);
//   - voor de hele site maximaal 30 verzonden aanvragen per uur (tabel aanvraag_teller, alleen tijdstippen).
//     Is die vol, dan antwoordt de functie 503 en toont het formulier de terugval (mailen, kopiëren of bellen).
//
// Geheimen: BEHEER_DB_KEY (geheime sleutel), RESEND_API_KEY, AANVRAAG_NAAR, optioneel AANVRAAG_AFZENDER en
// AANVRAAG_HERKOMST (toegestane adressen van de site, met komma's). SUPABASE_URL zet Supabase zelf.
import { verwerkAanvraag, maakRem } from './aanvraag.mjs';

const SB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('BEHEER_DB_KEY')!;
const HERKOMST = (Deno.env.get('AANVRAAG_HERKOMST') || 'https://jelger1.github.io,https://wieetsjaf.pages.dev,https://www.wieetsjaf.nl,https://wieetsjaf.nl')
  .split(',').map((s) => s.trim()).filter(Boolean);
const ENV = {
  RESEND_API_KEY: Deno.env.get('RESEND_API_KEY'),
  AANVRAAG_NAAR: Deno.env.get('AANVRAAG_NAAR'),
  AANVRAAG_AFZENDER: Deno.env.get('AANVRAAG_AFZENDER'),
};
const rem = maakRem(); // max 5 per 10 minuten per IP-adres, daarna vergeten

function kopjes(herkomst: string | null): Record<string, string> {
  const basis = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
  if (!herkomst || !HERKOMST.includes(herkomst)) return basis;
  return {
    ...basis,
    'Access-Control-Allow-Origin': herkomst,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
  };
}

/** Sitebrede rem. Bij een storing van de teller niet blokkeren: een gast mag daar geen last van hebben. */
async function ruimte(): Promise<boolean> {
  try {
    const r = await fetch(`${SB}/rest/v1/rpc/aanvraag_ruimte`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!r.ok) { console.error('aanvraag_ruimte', r.status); return true; }
    return (await r.json()) === true;
  } catch (e) {
    console.error('aanvraag_ruimte', e);
    return true;
  }
}

Deno.serve(async (req) => {
  const herkomst = req.headers.get('Origin');
  const toegestaan = Boolean(herkomst && HERKOMST.includes(herkomst));
  const kop = kopjes(herkomst);
  const antwoord = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: kop });

  if (req.method === 'OPTIONS') return new Response(null, { status: toegestaan ? 204 : 403, headers: kop });
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST, OPTIONS' } });
  if (!toegestaan) return antwoord(403, { ok: false, reden: 'herkomst' });
  if (!String(req.headers.get('Content-Type') || '').includes('application/json')) return antwoord(415, { ok: false, reden: 'type' });

  const ip = req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'onbekend';
  if (!rem(ip)) return antwoord(429, { ok: false, reden: 'te-vaak' });

  let invoer: unknown;
  try {
    const ruw = await req.text();
    if (ruw.length > 20_000) return antwoord(413, { ok: false, reden: 'te-groot' });
    invoer = JSON.parse(ruw);
  } catch {
    return antwoord(400, { ok: false, reden: 'ongeldig' });
  }

  // Eerst alleen controleren (verstuurt niets): fouten en spam tellen niet mee voor de sitebrede rem
  const proef = await verwerkAanvraag(invoer, { env: ENV, versturen: false });
  if (proef.status !== 200) return antwoord(proef.status, proef.body);
  if (!proef.body.voorbeeld) return antwoord(200, { ok: true, bevestiging: true }); // spam: doen alsof
  if (!(await ruimte())) return antwoord(503, { ok: false, reden: 'druk' });

  const { status, body } = await verwerkAanvraag(invoer, { env: ENV });
  if (status !== 200) console.error('aanvraag', status, (body as { reden?: string }).reden);
  return antwoord(status, body);
});
