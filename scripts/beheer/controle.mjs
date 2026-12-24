// Rookproef van de beveiliging van het beheer tegen de ECHTE database, met twee tijdelijke testaccounts:
//   - een redacteur: mag concepten toevoegen, wijzigen (met versiecontrole), foto's uploaden en verwijderen,
//     maar geen mensen uitnodigen en zijn eigen rol niet veranderen;
//   - iemand die wel kan inloggen maar niet in het team zit: mag niets.
// Werkt alleen met een concept (nooit zichtbaar op de site), stuurt geen mail en ruimt alles weer op
// (testaccounts, testitem, logregels en testfoto). Toont nooit sleutels.
//
//   node scripts/beheer/controle.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, leesEnv, supabase } from './lib.mjs';

const env = leesEnv();
const sb = supabase(env);
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/supabase.json'), 'utf8'));
const stempel = Date.now().toString(36);
const itemId = `controle-beheer-${stempel}`;
const fotoPad = `agenda/controle-${stempel}-480.webp`;
const resultaten = [];
const check = (naam, ok, extra = '') => { resultaten.push(ok); console.log(`${ok ? '✓' : '✗'} ${naam}${extra ? ` (${extra})` : ''}`); };

async function als(token, pad, { method = 'GET', body, prefer, kop = {} } = {}) {
  const r = await fetch(`${sb.basis}${pad}`, {
    method,
    headers: { apikey: cfg.publishableKey, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body && !(body instanceof Uint8Array) ? { 'Content-Type': 'application/json' } : {}), ...(prefer ? { Prefer: prefer } : {}), ...kop },
    body: body instanceof Uint8Array ? body : body ? JSON.stringify(body) : undefined,
  });
  const tekst = await r.text();
  let json = null;
  try { json = tekst ? JSON.parse(tekst) : null; } catch { /* geen json */ }
  return { status: r.status, json };
}

async function maakGebruiker(email) {
  const wachtwoord = crypto.randomBytes(18).toString('base64url');
  const r = await sb.auth('admin/users', { method: 'POST', body: { email, password: wachtwoord, email_confirm: true } });
  const id = r.json?.id || r.id;
  if (!id) throw new Error('testaccount aanmaken mislukt');
  const login = await als(null, '/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: wachtwoord } });
  if (!login.json?.access_token) throw new Error(`inloggen testaccount mislukt (HTTP ${login.status})`);
  return { id, token: login.json.access_token };
}

const ids = [];
try {
  const redacteur = await maakGebruiker(`controle-redacteur-${stempel}@example.com`);
  ids.push(redacteur.id);
  const buiten = await maakGebruiker(`controle-buiten-${stempel}@example.com`);
  ids.push(buiten.id);
  await sb.rest('beheerders', { method: 'POST', body: { user_id: redacteur.id, email: `controle-redacteur-${stempel}@example.com`, naam: 'Controle', rol: 'redacteur', onboarding_klaar: true }, prefer: 'return=minimal' });

  // --- redacteur
  const t = redacteur.token;
  const team = await als(t, '/rest/v1/beheerders?select=user_id,rol');
  check('redacteur ziet het team', team.status === 200 && team.json.length >= 1);
  const naam = await als(t, `/rest/v1/beheerders?user_id=eq.${redacteur.id}`, { method: 'PATCH', body: { naam: 'Controle Twee' }, prefer: 'return=representation' });
  check('redacteur mag eigen naam wijzigen', naam.status === 200 && naam.json?.[0]?.naam === 'Controle Twee');
  const rol = await als(t, `/rest/v1/beheerders?user_id=eq.${redacteur.id}`, { method: 'PATCH', body: { rol: 'eigenaar' } });
  check('redacteur mag eigen rol NIET wijzigen', rol.status >= 400, `HTTP ${rol.status}`);

  const data = { titel: 'Controle (wordt meteen verwijderd)', start: '2030-01-01', kort: 'Rookproef van het beheer.', omschrijving: 'Rookproef van het beheer.', reserveren: { verplicht: false, via: 'guestplan' }, bevestigd: true };
  const toe = await als(t, '/rest/v1/site_items?select=id,bijgewerkt_op,bijgewerkt_naam,op_site', { method: 'POST', body: { soort: 'agenda', id: itemId, data, op_site: false, notitie: 'alleen team' }, prefer: 'return=representation', kop: { Accept: 'application/vnd.pgrst.object+json' } });
  check('redacteur mag een concept toevoegen', toe.status === 201 && toe.json?.op_site === false, `HTTP ${toe.status}`);
  check('naam wordt automatisch ingevuld', toe.json?.bijgewerkt_naam === 'Controle Twee', toe.json?.bijgewerkt_naam);
  const versie = toe.json?.bijgewerkt_op;
  const fout = await als(t, `/rest/v1/site_items?soort=eq.agenda&id=eq.${itemId}&bijgewerkt_op=eq.${encodeURIComponent('2000-01-01T00:00:00+00:00')}&select=id`, { method: 'PATCH', body: { data: { ...data, kort: 'x' } }, prefer: 'return=representation' });
  check('oude versie overschrijft niets (conflictcontrole)', fout.status === 200 && fout.json.length === 0);
  const goed = await als(t, `/rest/v1/site_items?soort=eq.agenda&id=eq.${itemId}&bijgewerkt_op=eq.${encodeURIComponent(versie)}&select=id,bijgewerkt_op`, { method: 'PATCH', body: { data: { ...data, kort: 'Aangepast.' } }, prefer: 'return=representation' });
  check('juiste versie wordt opgeslagen', goed.status === 200 && goed.json.length === 1 && goed.json[0].bijgewerkt_op !== versie);
  const idWijzigen = await als(t, `/rest/v1/site_items?soort=eq.agenda&id=eq.${itemId}&select=id`, { method: 'PATCH', body: { id: 'ander-adres' }, prefer: 'return=representation' });
  check('webadres (id) blijft vast', idWijzigen.json?.[0]?.id === itemId || idWijzigen.status >= 400);

  const anon = await als(null, `/rest/v1/site_items?select=id&id=eq.${itemId}`);
  check('bezoekers zien het concept niet', anon.status === 200 && anon.json.length === 0);
  const anonNotitie = await als(null, '/rest/v1/site_items?select=notitie&limit=1');
  check('bezoekers kunnen geen teamnotities lezen', anonNotitie.status >= 400, `HTTP ${anonNotitie.status}`);

  const log = await als(t, `/rest/v1/site_log?select=actie&item_id=eq.${itemId}`);
  check('wijzigingen komen in het logboek', log.status === 200 && log.json.length >= 2, `${log.json?.length} regels`);

  // foto (1×1 webp)
  const webp = Uint8Array.from(Buffer.from('UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=', 'base64'));
  const up = await als(t, `/storage/v1/object/site-beelden/${fotoPad}`, { method: 'POST', body: webp, kop: { 'Content-Type': 'image/webp' } });
  check('redacteur mag een foto uploaden', up.status === 200, `HTTP ${up.status}`);
  const svg = await als(t, `/storage/v1/object/site-beelden/agenda/controle-${stempel}.svg`, { method: 'POST', body: Uint8Array.from(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), kop: { 'Content-Type': 'image/svg+xml' } });
  check('alleen jpg/webp toegestaan (geen svg)', svg.status >= 400, `HTTP ${svg.status}`);

  const uitnodigen = await als(t, '/functions/v1/beheer', { method: 'POST', body: { actie: 'uitnodigen', email: `nooit-${stempel}@example.com`, naam: 'Nooit', rol: 'redacteur' } });
  check('redacteur mag NIET uitnodigen', uitnodigen.status === 403, `HTTP ${uitnodigen.status}`);

  const weg = await als(t, `/rest/v1/site_items?soort=eq.agenda&id=eq.${itemId}`, { method: 'DELETE' });
  check('redacteur mag verwijderen', weg.status === 204, `HTTP ${weg.status}`);

  // Menukaart en openingstijden: wijzigen mag, weghalen niet (met een eigen, onzichtbare proefgroep)
  const groepPad = `/rest/v1/site_items?soort=eq.menukaart&id=eq.${itemId}`;
  const groep = await als(t, '/rest/v1/site_items', { method: 'POST', body: { soort: 'menukaart', id: itemId, data: { titel: 'Controle', items: [] }, op_site: false } });
  check('menukaart is een bekende soort', groep.status === 201, `HTTP ${groep.status}`);
  const groepAan = await als(t, `${groepPad}&select=id`, { method: 'PATCH', body: { data: { titel: 'Controle 2', items: [] } }, prefer: 'return=representation' });
  check('redacteur mag de menukaart wijzigen', groepAan.status === 200 && groepAan.json.length === 1, `HTTP ${groepAan.status}`);
  await als(t, groepPad, { method: 'DELETE' });
  const nogDaar = await sb.rest(`site_items?soort=eq.menukaart&id=eq.${itemId}&select=id`);
  check('redacteur kan een menugroep NIET weghalen', nogDaar.length === 1);
  // Arrangementen mag je toevoegen en verwijderen. Beermonday niet (en de gondels ook niet, zie hieronder: alleen kijken).
  const arrPad = `/rest/v1/site_items?soort=eq.arrangement&id=eq.${itemId}`;
  const arr = await als(t, '/rest/v1/site_items', { method: 'POST', body: { soort: 'arrangement', id: itemId, data: { titel: 'Controle' }, op_site: false } });
  check('redacteur mag een arrangement toevoegen', arr.status === 201, `HTTP ${arr.status}`);
  await als(t, arrPad, { method: 'DELETE' });
  check('redacteur mag een arrangement verwijderen', (await sb.rest(`site_items?soort=eq.arrangement&id=eq.${itemId}&select=id`)).length === 0);
  const bm = await als(t, '/rest/v1/site_items', { method: 'POST', body: { soort: 'beermonday', id: itemId, data: { titel: 'Controle' }, op_site: false } });
  check('beermonday is een bekende soort', bm.status === 201, `HTTP ${bm.status}`);
  await als(t, `/rest/v1/site_items?soort=eq.beermonday&id=eq.${itemId}`, { method: 'DELETE' });
  check('redacteur kan Beermonday NIET weghalen', (await sb.rest(`site_items?soort=eq.beermonday&id=eq.${itemId}&select=id`)).length === 1);
  // Nooit echt proberen de gondelpagina te verwijderen: de regel zelf nalezen in de database
  const [regel] = await sb.sql("select qual from pg_policies where schemaname = 'public' and tablename = 'site_items' and cmd = 'DELETE'");
  check('de gondelpagina kan niet worden verwijderd', /alpine-gondel-dining/.test(regel?.qual || ''));
  const vreemd = await als(t, '/rest/v1/site_items', { method: 'POST', body: { soort: 'onbekend', id: itemId, data: {}, op_site: false } });
  check('andere soorten worden geweigerd', vreemd.status >= 400, `HTTP ${vreemd.status}`);

  // --- ingelogd, maar niet in het team
  const b = buiten.token;
  const bTeam = await als(b, '/rest/v1/beheerders?select=user_id');
  check('buitenstaander ziet het team niet', bTeam.status === 200 && bTeam.json.length === 0);
  const bToe = await als(b, '/rest/v1/site_items', { method: 'POST', body: { soort: 'agenda', id: `${itemId}-b`, data, op_site: true } });
  check('buitenstaander mag niets toevoegen', bToe.status >= 400, `HTTP ${bToe.status}`);
  const bMenu = await als(b, `${groepPad}&select=id`, { method: 'PATCH', body: { data: { titel: 'Kaping', items: [] } }, prefer: 'return=representation' });
  check('buitenstaander mag de menukaart niet wijzigen', bMenu.status >= 400 || bMenu.json.length === 0, `HTTP ${bMenu.status}`);
  const bLog = await als(b, '/rest/v1/site_log?select=id&limit=1');
  check('buitenstaander ziet het logboek niet', bLog.status === 200 && bLog.json.length === 0);
  const bFoto = await als(b, `/storage/v1/object/site-beelden/agenda/controle-${stempel}-b.webp`, { method: 'POST', body: webp, kop: { 'Content-Type': 'image/webp' } });
  check('buitenstaander mag geen foto uploaden', bFoto.status >= 400, `HTTP ${bFoto.status}`);
  const bZelf = await als(b, '/rest/v1/beheerders', { method: 'POST', body: { user_id: buiten.id, email: 'x@example.com', naam: 'X', rol: 'eigenaar' } });
  check('buitenstaander kan zichzelf niet toevoegen', bZelf.status >= 400, `HTTP ${bZelf.status}`);
} catch (e) {
  check(`onverwachte fout: ${e.message}`, false);
} finally {
  // --- opruimen
  try { await sb.rest(`site_items?id=like.controle-beheer-${stempel}*`, { method: 'DELETE', prefer: 'return=minimal' }); } catch { /* al weg */ }
  try { await sb.rest(`site_log?item_id=like.controle-beheer-${stempel}*`, { method: 'DELETE', prefer: 'return=minimal' }); } catch (e) { console.log('! logregels opruimen mislukt:', e.message); }
  await fetch(`${sb.basis}/storage/v1/object/site-beelden`, { method: 'DELETE', headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [fotoPad] }) }).catch(() => {});
  for (const id of ids) await sb.auth(`admin/users/${id}`, { method: 'DELETE' }).catch((e) => console.log('! testaccount opruimen mislukt:', e.message));
  const over = await sb.rest(`beheerders?email=like.controle-*&select=user_id`).catch(() => []);
  console.log(`Opgeruimd: ${ids.length} testaccounts, testitem, logregels en testfoto${over.length ? ` (LET OP: nog ${over.length} beheerders-rij(en) over)` : ''}.`);
  const fouten = resultaten.filter((r) => !r).length;
  console.log(fouten ? `\n${fouten} controle(s) mislukt.` : `\nAlle ${resultaten.length} controles geslaagd.`);
  process.exitCode = fouten ? 1 : 0;
}
