// Nagebootste Supabase voor de beheer-tests (en schermafbeeldingen): geen echte database, mail of publicatie.
import fs from 'node:fs';
import { groepNaarOpslag } from '../../js/lib/menu-regels.js';
import { tijdenNaarOpslag } from '../../js/lib/tijden-regels.js';
import { maakDatumTekst } from '../../js/lib/agenda-regels.js';
import { overDagen } from './helpers.mjs';
import { beermondayUitBestand } from '../../js/lib/beermonday-regels.js';
import { uitBestand } from '../../js/lib/arrangement-regels.js';

const SUPABASE = JSON.parse(fs.readFileSync('data/supabase.json', 'utf8')).url;
export const WACHTWOORD = 'goed-wachtwoord-123';
const lees = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

export function nepSupabase(page, { onboardingKlaar = true, naam = 'Test Persoon', afwijkend = null, klok = () => Date.now() } = {}) {
  const gebruiker = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'test@voorbeeld.nl', email_confirmed_at: '2026-12-01T10:00:00Z', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-01T10:00:00Z' };
  const sessie = () => ({
    access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: gebruiker.id, email: gebruiker.email, role: 'authenticated', aud: 'authenticated', exp: Math.floor(klok() / 1000) + 3600, iat: Math.floor(klok() / 1000) })}.aGFuZHRla2VuaW5n`,
    token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(klok() / 1000) + 3600, refresh_token: 'nep-ververs', user: gebruiker,
  });
  const nu = () => new Date(klok()).toISOString();
  const straks = overDagen(100, klok()); // het evenement in de agenda ligt altijd in de toekomst
  const rijVan = (soort, id, data) => ({ soort, id, op_site: true, notitie: null, aangemaakt_op: '2026-12-01T10:00:00Z', bijgewerkt_op: '2026-12-01T10:00:00.000002+00:00', bijgewerkt_naam: 'systeem', data });
  const db = {
    beheerders: [
      { user_id: gebruiker.id, email: gebruiker.email, naam, rol: 'eigenaar', onboarding_klaar: onboardingKlaar, toegevoegd_op: '2026-12-01T10:00:00Z', laatst_gezien: null },
      { user_id: '00000000-0000-4000-8000-000000000002', email: 'collega@voorbeeld.nl', naam: 'Collega', rol: 'redacteur', onboarding_klaar: true, toegevoegd_op: '2026-12-02T10:00:00Z', laatst_gezien: '2026-12-10T10:00:00Z' },
    ],
    items: [{
      soort: 'agenda', id: 'wine-in-bloom-2027', op_site: true, notitie: null, aangemaakt_op: '2026-12-01T10:00:00Z', bijgewerkt_op: '2026-12-01T10:00:00.000001+00:00', bijgewerkt_naam: 'Collega',
      data: { titel: 'Wine in Bloom', start: `${straks}T20:00`, tijd: '20:00', datumTekst: maakDatumTekst({ datum: straks, tijd: '20:00' }), kort: 'Zes wijnen met zes gerechtjes.', omschrijving: 'Zes wijnen met zes gerechtjes.', prijs: '€ 49,50 p.p.', prijsWaarde: 49.5, reserveren: { verplicht: true, via: 'guestplan' }, afbeelding: 'wijn-gerechtjes', reeks: 'high-wine', bevestigd: true },
    }, ...['data/menukaart.json', 'data/drankenkaart.json'].flatMap((f) => lees(f).kaarten).flatMap((k) => k.groepen).filter((g) => !g.ref).map((g) => rijVan('menukaart', g.id, groepNaarOpslag(g))),
    rijVan('beermonday', 'beermonday', beermondayUitBestand(lees('data/agenda.json').terugkerend.find((t) => t.id === 'beermonday'))),
    ...lees('data/arrangementen.json').items.map(uitBestand).map(({ id, ...data }) => rijVan('arrangement', id, data)),
    rijVan('openingstijden', 'openingstijden', { ...tijdenNaarOpslag(lees('data/openingstijden.json')), ...(afwijkend ? { afwijkend } : {}) })],
    log: [],
    verzoeken: [],
    online: {},
    /** Doet alsof de site net opnieuw gebouwd is: wat nu in de database staat, staat online. */
    zetOnline() { db.online = Object.fromEntries(db.items.map((r) => [`${r.soort}/${r.id}`, r.bijgewerkt_op])); },
  };
  db.zetOnline();
  const filters = (url) => {
    const f = {};
    for (const [k, v] of url.searchParams) if (/^(eq|neq)\./.test(v)) f[k] = v.slice(3);
    return f;
  };
  const past = (rij, f) => Object.entries(f).every(([k, v]) => String(rij[k]) === v);
  const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' };
  const json = (route, body, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
  const antwoordRijen = (route, rijen) => (route.request().headers().accept || '').includes('vnd.pgrst.object')
    ? (rijen.length === 1 ? json(route, rijen[0]) : json(route, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }, 406))
    : json(route, rijen);
  const logRegel = (actie, oud, nieuw) => db.log.unshift({ id: db.log.length + 1, op: nu(), soort: (nieuw || oud).soort, item_id: (nieuw || oud).id, actie, naam, oud: structuredClone(oud), nieuw: structuredClone(nieuw) });

  const status = page.route('**/inhoud-status.json*', (route) => json(route, { bron: 'nep', items: db.online }));
  const supabase = page.route(`${SUPABASE}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const methode = req.method();
    const body = req.postData() ? (() => { try { return JSON.parse(req.postData()); } catch { return req.postData(); } })() : null;
    db.verzoeken.push({ methode, pad: url.pathname + url.search, body });
    if (methode === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const p = url.pathname;
    // --- auth
    if (p === '/auth/v1/token') {
      if (body.password !== WACHTWOORD) return json(route, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
      return json(route, sessie());
    }
    if (p === '/auth/v1/verify') return body.token_hash === 'goede-code' ? json(route, sessie()) : json(route, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }, 403);
    if (p === '/auth/v1/user') return json(route, gebruiker);
    if (p === '/auth/v1/logout') return route.fulfill({ status: 204, headers: cors });
    // --- functie 'beheer'
    if (p === '/functions/v1/beheer') return json(route, { ok: true, direct: false });
    // --- opslag
    if (p.startsWith('/storage/v1/object/site-beelden/')) return json(route, { Key: p.slice(19) });
    // --- tabellen
    if (p === '/rest/v1/beheerders') {
      const f = filters(url);
      if (methode === 'GET') return antwoordRijen(route, db.beheerders.filter((b) => past(b, f)));
      if (methode === 'PATCH') { for (const b of db.beheerders.filter((x) => past(x, f))) Object.assign(b, body); return route.fulfill({ status: 204, headers: cors }); }
    }
    if (p === '/rest/v1/site_items') {
      const f = filters(url);
      if (methode === 'GET') return antwoordRijen(route, db.items.filter((r) => past(r, f)));
      if (methode === 'POST') {
        if (db.items.some((r) => r.soort === body.soort && r.id === body.id)) return json(route, { code: '23505', message: 'duplicate key value violates unique constraint' }, 409);
        const rij = { ...body, aangemaakt_op: nu(), bijgewerkt_op: nu(), bijgewerkt_naam: naam };
        db.items.push(rij);
        logRegel('toegevoegd', null, rij);
        return json(route, rij, 201);
      }
      if (methode === 'PATCH') {
        const rijen = db.items.filter((r) => past(r, f));
        for (const r of rijen) { const oud = structuredClone(r); Object.assign(r, body, { bijgewerkt_op: nu(), bijgewerkt_naam: naam }); logRegel('gewijzigd', oud, r); }
        return antwoordRijen(route, rijen);
      }
      if (methode === 'DELETE') {
        for (const r of db.items.filter((x) => past(x, f))) { db.items.splice(db.items.indexOf(r), 1); logRegel('verwijderd', r, null); }
        return route.fulfill({ status: 204, headers: cors });
      }
    }
    if (p === '/rest/v1/site_log') return json(route, db.log.slice(0, 12));
    return json(route, { message: `niet nagebootst: ${methode} ${p}` }, 404);
  });
  return Promise.all([status, supabase]).then(() => db);
}

