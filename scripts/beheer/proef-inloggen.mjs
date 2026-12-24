// Loopt op de ECHTE site de route van een nieuwe beheerder na, zoals in de uitlegmail: link met ingevuld adres → 'Stuur me de
// mail' → link uit die mail → wachtwoord kiezen → rondleiding → een concept opslaan en verwijderen → uitloggen en opnieuw inloggen.
// Gebruikt een tijdelijk account op een testadres van Resend (komt bij niemand aan) en ruimt alleen zijn eigen gegevens op.
// Toont nooit links, wachtwoorden of sleutels.   node scripts/beheer/proef-inloggen.mjs [https://www.wieetsjaf.nl]
import crypto from 'node:crypto';
import { chromium } from 'playwright';
import { leesEnv, supabase } from './lib.mjs';

const BASIS = (process.argv[2] || 'https://www.wieetsjaf.nl').replace(/\/$/, '');
const env = leesEnv(); const sb = supabase(env);
const stempel = Date.now().toString(36);
const email = `delivered+beheerproef-${stempel}@resend.dev`;
const titel = `Proef beheer ${stempel}`;
const wachtwoord = crypto.randomBytes(14).toString('base64url');
const uit = []; const check = (n, ok, x = '') => { uit.push(Boolean(ok)); console.log(`${ok ? '✓' : '✗'} ${n}${x ? ` (${x})` : ''}`); };
let userId = ''; let browser;
try {
  // Zelfde stappen als eigenaar-toevoegen.mjs --zonder-mail, maar als redacteur
  const l = await sb.auth('admin/generate_link', { method: 'POST', body: { type: 'invite', email } });
  userId = (l.json?.user || l.json)?.id; if (!userId) throw new Error(`account maken mislukt (HTTP ${l.status})`);
  await sb.rest('beheerders', { method: 'POST', prefer: 'return=minimal', body: { user_id: userId, email, naam: 'Proef', rol: 'redacteur', onboarding_klaar: false } });

  browser = await chromium.launch();
  const ctx = await browser.newContext({ locale: 'nl-NL', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(9000);
  const fouten = []; p.on('pageerror', (e) => fouten.push(e.message));
  await p.goto(`${BASIS}/beheer/#/vergeten?email=${encodeURIComponent(email)}`);
  check('knop uit de uitlegmail: adres staat al ingevuld', (await p.getByLabel('E-mailadres').inputValue()) === email);
  await p.getByRole('button', { name: 'Stuur me de mail' }).click();
  await p.getByRole('heading', { name: 'Kijk in je mail' }).waitFor();
  const kop = { Authorization: `Bearer ${env.RESEND_API_KEY}` };
  let mail; const t0 = Date.now();
  while (!mail && Date.now() - t0 < 20000) {
    const j = await (await fetch('https://api.resend.com/emails?limit=20', { headers: kop })).json();
    const r = (j.data || []).find((m) => (m.to || []).includes(email));
    if (r) mail = await (await fetch(`https://api.resend.com/emails/${r.id}`, { headers: kop })).json(); else await new Promise((k) => setTimeout(k, 1500));
  }
  check('wachtwoordmail verstuurd', mail, mail ? `“${mail.subject}”, na ${Math.round((Date.now() - t0) / 1000)} s` : '');
  const link = mail?.html.match(/href="([^"]*#\/link\?[^"]+)"/)?.[1].replace(/&amp;/g, '&');
  check('knop heet ‘Kies een nieuw wachtwoord’ en gaat naar www', mail?.html.includes('Kies een nieuw wachtwoord</a>') && link?.startsWith('https://www.wieetsjaf.nl/beheer/'));
  const p2 = await ctx.newPage(); p2.setDefaultTimeout(9000); p2.on('pageerror', (e) => fouten.push(e.message));
  await p2.goto(link.replace('https://www.wieetsjaf.nl', BASIS));
  await p2.getByLabel('Nieuw wachtwoord').fill(wachtwoord); await p2.getByLabel('Herhaal je wachtwoord').fill(wachtwoord);
  await p2.getByRole('button', { name: 'Wachtwoord opslaan' }).click();
  const rl = p2.getByRole('dialog', { name: 'Rondleiding' }); await rl.waitFor();
  check('wachtwoord gekozen, meteen ingelogd met rondleiding', true);
  for (let i = 0; i < 3; i++) await rl.getByRole('button', { name: 'Volgende' }).click();
  await rl.getByRole('button', { name: 'Aan de slag' }).click(); await rl.waitFor({ state: 'hidden' });

  // Concept opslaan en verwijderen: nooit zichtbaar voor bezoekers
  await p2.goto(`${BASIS}/beheer/#/agenda`); await p2.getByRole('link', { name: /Nieuw evenement/ }).click();
  await p2.getByLabel('Titel', { exact: true }).fill(titel); await p2.getByLabel('Datum', { exact: true }).fill('2030-01-07');
  await p2.getByLabel(/Korte tekst/).fill('Proef van het beheer, wordt meteen verwijderd.');
  await p2.getByRole('radio', { name: /Gewoon binnenlopen/ }).check();
  await p2.locator('.opslaanbalk').getByRole('checkbox').uncheck();
  await p2.getByRole('button', { name: 'Opslaan als concept' }).click();
  await p2.getByText('Opgeslagen als concept').waitFor();
  const [item] = await sb.rest(`site_items?soort=eq.agenda&data->>titel=eq.${encodeURIComponent(titel)}&select=id,op_site`);
  check('evenement opgeslagen in de echte database, als concept', item && item.op_site === false);
  await p2.locator(`[data-verwijder="${item.id}"]`).click(); await p2.getByRole('dialog').getByRole('button', { name: 'Verwijderen' }).click();
  await p2.locator(`[data-verwijder="${item.id}"]`).waitFor({ state: 'detached' });
  check('evenement weer verwijderd', (await sb.rest(`site_items?soort=eq.agenda&id=eq.${encodeURIComponent(item.id)}&select=id`)).length === 0);
  for (const [h, n] of [['#/menukaart', 'Menukaart'], ['#/openingstijden', 'Openingstijden'], ['#/beermonday', /Beermonday/], ['#/arrangementen', 'Arrangementen'], ['#/hulp', 'Hulp']]) {
    await p2.goto(`${BASIS}/beheer/${h}`); await p2.getByRole('heading', { level: 1, name: n }).waitFor();
  }
  check('menukaart, openingstijden, Beermonday, arrangementen en hulp openen', true);

  const c2 = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1280, height: 800 } }); const p3 = await c2.newPage(); p3.setDefaultTimeout(9000);
  await p3.goto(`${BASIS}/beheer/`); await p3.getByLabel('E-mailadres').fill(email); await p3.getByLabel('Wachtwoord', { exact: true }).fill(wachtwoord);
  await p3.getByRole('button', { name: 'Inloggen' }).click(); await p3.getByRole('navigation', { name: 'Beheer' }).waitFor();
  check('daarna gewoon inloggen op een ander apparaat', true);
  check('geen fouten in de pagina', !fouten.length, fouten[0] || '');
} catch (e) { check(`gestopt: ${e.message.split('\n').slice(0, 4).join(' ')} ${(e.stack.match(/proef-inloggen\.mjs:\d+/) || [''])[0]}`, false); } finally {
  await browser?.close();
  // Alleen eigen gegevens, op exact id of adres
  const stil = async (pad) => { try { await sb.rest(pad, { method: 'DELETE', prefer: 'return=minimal' }); } catch (e) { console.log('! opruimen:', pad.split('?')[0], e.message.slice(0, 120)); } };
  const mijn = await sb.rest(`site_log?item_id=like.proef-beheer-${stempel}*&select=id`).catch(() => []);
  await stil(`site_items?soort=eq.agenda&id=like.proef-beheer-${stempel}*`); await stil(`site_log?item_id=like.proef-beheer-${stempel}*`);
  await stil(`beheer_mails?email=eq.${encodeURIComponent(email)}`);
  if (userId) { await stil(`site_publicaties?door=eq.${userId}`); await stil(`beheerders?user_id=eq.${userId}`); const d = await sb.auth(`admin/users/${userId}`, { method: 'DELETE' }); if (!d.ok) console.log('! testaccount opruimen: HTTP', d.status); }
  const rest = await sb.rest(`beheerders?email=eq.${encodeURIComponent(email)}&select=user_id`);
  console.log(`Opgeruimd: testaccount${rest.length ? ' NIET' : ''} weg, ${mijn.length} logregels. ${uit.filter(Boolean).length} van ${uit.length} controles goed.`);
  process.exitCode = uit.every(Boolean) ? 0 : 1;
}
