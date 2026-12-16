// Aanmelden voor de nieuwsbrief via de website, met dubbele bevestiging (Supabase Edge Function, openbaar: geen JWT nodig).
//
//   POST JSON { email, voornaam?, website, duur }  (het formulier op de site, alleen vanaf de eigen site)
//        -> controleren (api/lib/nieuwsbrief.mjs), aanmelding vastleggen en een bevestigingsmail sturen.
//        Antwoordt altijd hetzelfde ({ ok: true }), ook als het adres al op de lijst staat: zo kan niemand
//        via het formulier uitzoeken wie er op de lijst staat.
//   POST formulier  a=<code>  (de knop op /nieuwsbrief/bevestigen/)
//        -> bevestigen en doorsturen naar /nieuwsbrief/welkom/ of /nieuwsbrief/verlopen/.
//        Bewust een knop en geen directe link: virusscanners openen links in mails automatisch.
//
// Remmen tegen misbruik: per IP-adres 5 keer per 10 minuten (alleen in het werkgeheugen), per e-mailadres
// hooguit één mail per 10 minuten en 3 per dag, sitebreed hooguit 60 mails per uur (in de database).
//
// Geheimen (gedeeld met de rest van het project): NIEUWSBRIEF_DB_KEY (geheime sleutel), RESEND_API_KEY,
// NIEUWSBRIEF_PAGINA_URL (waar de nieuwsbriefpagina's staan), optioneel NIEUWSBRIEF_AFZENDER en
// NIEUWSBRIEF_HERKOMST (toegestane adressen van de site, met komma's). SUPABASE_URL zet Supabase zelf.
import { controleerAanmelding, bevestigBericht, maakCode, hashCode, CODE, GELDIG_UREN } from './nieuwsbrief.mjs';
import { maakRem } from './aanvraag.mjs';

const SB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('NIEUWSBRIEF_DB_KEY') || Deno.env.get('BEHEER_DB_KEY')!;
const RESEND = Deno.env.get('RESEND_API_KEY');
const PAGINA = (Deno.env.get('NIEUWSBRIEF_PAGINA_URL') || 'https://www.wieetsjaf.nl/nieuwsbrief/').replace(/\/?$/, '/');
const HERKOMST = (Deno.env.get('NIEUWSBRIEF_HERKOMST') || 'https://jelger1.github.io,https://wieetsjaf.pages.dev,https://www.wieetsjaf.nl,https://wieetsjaf.nl')
  .split(',').map((s) => s.trim()).filter(Boolean);
const ENV = { NIEUWSBRIEF_AFZENDER: Deno.env.get('NIEUWSBRIEF_AFZENDER') };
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

async function rpc(functie: string, args: Record<string, unknown>): Promise<unknown> {
  const r = await fetch(`${SB}/rest/v1/rpc/${functie}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`rpc ${functie}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 ? null : await r.json();
}

const naar = (pagina: string) => new Response(null, { status: 303, headers: { Location: `${PAGINA}${pagina}/`, 'Cache-Control': 'no-store' } });

async function bevestigen(req: Request): Promise<Response> {
  const velden = new URLSearchParams(await req.text());
  const code = velden.get('a') ?? '';
  if (!CODE.test(code)) return naar('verlopen');
  try {
    const uitslag = await rpc('nieuwsbrief_bevestigen', { p_hash: await hashCode(code) });
    return naar(uitslag === 'aangemeld' || uitslag === 'al-aangemeld' ? 'welkom' : 'verlopen');
  } catch (e) {
    console.error('bevestigen', e);
    return naar('verlopen');
  }
}

Deno.serve(async (req) => {
  const herkomst = req.headers.get('Origin');
  const toegestaan = Boolean(herkomst && HERKOMST.includes(herkomst));
  const kop = kopjes(herkomst);
  const antwoord = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: kop });

  if (req.method === 'OPTIONS') return new Response(null, { status: toegestaan ? 204 : 403, headers: kop });
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST, OPTIONS' } });

  const type = String(req.headers.get('Content-Type') || '');
  if (type.includes('application/x-www-form-urlencoded')) return bevestigen(req);

  if (!toegestaan) return antwoord(403, { ok: false, reden: 'herkomst' });
  if (!type.includes('application/json')) return antwoord(415, { ok: false, reden: 'type' });

  const ip = req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'onbekend';
  if (!rem(ip)) return antwoord(429, { ok: false, reden: 'te-vaak' });

  let invoer: unknown;
  try {
    const ruw = await req.text();
    if (ruw.length > 5_000) return antwoord(413, { ok: false, reden: 'te-groot' });
    invoer = JSON.parse(ruw);
  } catch {
    return antwoord(400, { ok: false, reden: 'ongeldig' });
  }

  const { waarden, fouten, spam } = controleerAanmelding(invoer);
  if (Object.keys(fouten).length) return antwoord(422, { ok: false, fouten });
  if (spam) return antwoord(200, { ok: true }); // doen alsof
  if (!RESEND) return antwoord(503, { ok: false, reden: 'niet-ingesteld' });

  const code = maakCode();
  const hash = await hashCode(code);
  let uitslag: unknown;
  try {
    uitslag = await rpc('nieuwsbrief_aanmelding_maken', { p_email: waarden.email, p_voornaam: waarden.voornaam, p_hash: hash, p_geldig_uren: GELDIG_UREN });
  } catch (e) {
    console.error('aanmelding_maken', e);
    return antwoord(502, { ok: false, reden: 'opslaan-mislukt' });
  }
  if (uitslag === 'druk') return antwoord(503, { ok: false, reden: 'druk' });
  if (uitslag !== 'versturen') return antwoord(200, { ok: true }); // 'wacht': de vorige mail is net verstuurd

  const bericht = bevestigBericht({ email: waarden.email, voornaam: waarden.voornaam, link: `${PAGINA}bevestigen/?a=${code}`, env: ENV });
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND}`, 'Content-Type': 'application/json', 'Idempotency-Key': `nb-bevestigen-${hash.slice(0, 32)}` },
    body: JSON.stringify(bericht),
  }).catch((e) => { console.error('resend', e); return null; });
  if (!r?.ok) {
    if (r) console.error('resend', r.status, (await r.text()).slice(0, 200));
    await rpc('nieuwsbrief_aanmelding_mislukt', { p_hash: hash }).catch((e) => console.error('mislukt', e));
    return antwoord(502, { ok: false, reden: 'versturen-mislukt' });
  }
  return antwoord(200, { ok: true });
});
