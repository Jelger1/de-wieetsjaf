// Zet het websitebeheer klaar in Supabase. Mag je opnieuw draaien; verandert alleen wat nog niet goed staat.
//   node scripts/beheer/installeer.mjs            alles: tabellen, inloginstellingen, functies (beheer, aanvraag, nieuwsbrief-aanmelden), geheimen, data/supabase.json
//   node scripts/beheer/installeer.mjs --controle  alleen laten zien hoe het ervoor staat
//
// Bij livegang op www.wieetsjaf.nl: zet BEHEER_URL=https://www.wieetsjaf.nl/beheer/ in .env en draai dit opnieuw.
// Directe publicatie na opslaan: zet BEHEER_GITHUB_TOKEN (fine-grained, alleen 'Actions: write' op deze repository)
// en/of CLOUDFLARE_DEPLOY_HOOK in .env en draai dit opnieuw. Zonder token haalt de site de wijzigingen elke 10 minuten op.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, leesEnv, supabase } from './lib.mjs';

const alleenControle = process.argv.includes('--controle');
const env = leesEnv();
const sb = supabase(env);
const BEHEER_URL = env.BEHEER_URL || 'https://jelger1.github.io/de-wieetsjaf/beheer/';
const HERKOMST = ['https://jelger1.github.io', 'https://wieetsjaf.pages.dev', 'http://localhost:4321', 'http://localhost:4322', 'https://www.wieetsjaf.nl', 'https://wieetsjaf.nl'];
const LOKAAL = ['http://localhost:4321/beheer/', 'http://localhost:4322/beheer/'];

// 1. Tabellen -------------------------------------------------------------------------------------------
if (!alleenControle) {
  for (const bestand of ['supabase/beheer/001-beheer.sql', 'supabase/beheer/002-soorten.sql', 'supabase/aanvraag/001-aanvraag.sql', 'supabase/nieuwsbrief/001-aanmelden.sql']) {
    const uit = await sb.sql(fs.readFileSync(path.join(ROOT, bestand), 'utf8'));
    console.log(`Tabellen (${bestand}):`, uit.map((r) => `${r.tabel} ${r.count}`).join(' · '));
  }
}

// 2. Inloginstellingen ------------------------------------------------------------------------------------
const gewenst = {
  disable_signup: true, // niemand kan zichzelf aanmelden; alleen uitgenodigde mensen
  password_min_length: 10,
  mailer_otp_exp: 3600, // links in mails werken een uur (staat ook zo in de mails)
  site_url: BEHEER_URL,
  uri_allow_list: [BEHEER_URL, 'https://www.wieetsjaf.nl/beheer/', 'https://wieetsjaf.pages.dev/beheer/', ...LOKAAL].filter((v, i, a) => a.indexOf(v) === i).join(','),
};
const huidig = await (await fetch(`${sb.beheerApi}/config/auth`, { headers: sb.beheerKop })).json();
const anders = Object.fromEntries(Object.entries(gewenst).filter(([k, v]) => huidig[k] !== v));
if (!Object.keys(anders).length) console.log('Inloginstellingen: in orde');
else if (alleenControle) console.log('Inloginstellingen: wijkt af:', Object.keys(anders).join(', '));
else {
  const r = await fetch(`${sb.beheerApi}/config/auth`, { method: 'PATCH', headers: { ...sb.beheerKop, 'Content-Type': 'application/json' }, body: JSON.stringify(anders) });
  console.log(`Inloginstellingen (${Object.keys(anders).join(', ')}): ${r.ok ? 'bijgewerkt' : `MISLUKT (HTTP ${r.status}) ${(await r.text()).slice(0, 200)}`}`);
  if (!r.ok) process.exit(1);
}

// 3. Publieke sleutel in de site (mag openbaar: de database bepaalt wat ermee kan) ---------------------------
const sleutels = await (await fetch(`${sb.beheerApi}/api-keys?reveal=false`, { headers: sb.beheerKop })).json();
const publiek = sleutels.find((k) => k.type === 'publishable')?.api_key || sleutels.find((k) => k.name === 'anon')?.api_key;
if (!publiek || /^sb_secret_/.test(publiek)) throw new Error('Geen publishable key gevonden.');
const configPad = path.join(ROOT, 'data/supabase.json');
const config = {
  _uitleg: 'Openbare gegevens van het Supabase-project voor het websitebeheer (/beheer/) en het ophalen van de agenda. GEEN geheimen: de publishable key mag in de browser, Row Level Security bepaalt wat ermee kan. Gemaakt door scripts/beheer/installeer.mjs.',
  url: sb.basis,
  publishableKey: publiek,
  functie: `${sb.basis}/functions/v1/beheer`,
};
if (!alleenControle) {
  fs.writeFileSync(configPad, `${JSON.stringify(config, null, 2)}\n`);
  console.log('data/supabase.json: bijgewerkt');
}

// 4. Functies en geheimen -----------------------------------------------------------------------------------
// 'aanvraag' en 'nieuwsbrief-aanmelden' krijgen de kern uit api/lib mee (dezelfde controle en mails als lokaal en in de tests).
// 'nieuwsbrief-aanmelden' gebruikt de geheimen van de nieuwsbrief (NIEUWSBRIEF_DB_KEY, NIEUWSBRIEF_PAGINA_URL), die
// ../nieuwsbrief/scripts/functies-plaatsen.mjs zet.
const FUNCTIES = {
  beheer: { 'index.ts': 'supabase/functions/beheer/index.ts' },
  aanvraag: { 'index.ts': 'supabase/functions/aanvraag/index.ts', 'aanvraag.mjs': 'api/lib/aanvraag.mjs' },
  'nieuwsbrief-aanmelden': { 'index.ts': 'supabase/functions/nieuwsbrief-aanmelden/index.ts', 'nieuwsbrief.mjs': 'api/lib/nieuwsbrief.mjs', 'aanvraag.mjs': 'api/lib/aanvraag.mjs' },
};
if (!alleenControle) {
  for (const [naam, bestanden] of Object.entries(FUNCTIES)) {
    const form = new FormData();
    form.append('metadata', JSON.stringify({ entrypoint_path: 'index.ts', name: naam, verify_jwt: false }));
    for (const [als, bron] of Object.entries(bestanden)) {
      const type = als.endsWith('.ts') ? 'application/typescript' : 'application/javascript';
      form.append('file', new Blob([fs.readFileSync(path.join(ROOT, bron))], { type }), als);
    }
    const r = await fetch(`${sb.beheerApi}/functions/deploy?slug=${naam}`, { method: 'POST', headers: sb.beheerKop, body: form });
    console.log(`Functie ${naam}: ${r.ok ? 'geplaatst' : `MISLUKT (HTTP ${r.status}) ${(await r.text()).slice(0, 300)}`}`);
    if (!r.ok) process.exit(1);
  }

  const geheimen = [
    { name: 'BEHEER_DB_KEY', value: env.SUPABASE_SECRET_KEY },
    { name: 'BEHEER_URL', value: BEHEER_URL },
    { name: 'BEHEER_HERKOMST', value: HERKOMST.join(',') },
    { name: 'BEHEER_AFZENDER', value: env.BEHEER_AFZENDER || 'Dé Wieëtsjaf website <beheer@wieetsjaf.nl>' },
    { name: 'RESEND_API_KEY', value: env.RESEND_API_KEY },
    ...(env.BEHEER_GITHUB_TOKEN ? [{ name: 'GITHUB_TOKEN', value: env.BEHEER_GITHUB_TOKEN }] : []),
    ...(env.CLOUDFLARE_DEPLOY_HOOK ? [{ name: 'CLOUDFLARE_DEPLOY_HOOK', value: env.CLOUDFLARE_DEPLOY_HOOK }] : []),
    // Aanvraagformulier: zonder AANVRAAG_NAAR gaan aanvragen naar info@wieetsjaf.nl
    { name: 'AANVRAAG_NAAR', value: env.AANVRAAG_NAAR || 'info@wieetsjaf.nl' },
    ...(env.AANVRAAG_AFZENDER ? [{ name: 'AANVRAAG_AFZENDER', value: env.AANVRAAG_AFZENDER }] : []),
  ].filter((g) => g.value);
  const g = await fetch(`${sb.beheerApi}/secrets`, { method: 'POST', headers: { ...sb.beheerKop, 'Content-Type': 'application/json' }, body: JSON.stringify(geheimen) });
  console.log(`Geheimen (${geheimen.map((x) => x.name).join(', ')}): ${g.ok ? 'gezet' : `MISLUKT (HTTP ${g.status})`}`);
  if (!g.ok) process.exit(1);
}

// 5. Stand van zaken ----------------------------------------------------------------------------------------
const [stand] = await sb.sql(`select
  (select count(*) from public.beheerders)::int as beheerders,
  (select count(*) from public.beheerders where rol = 'eigenaar')::int as eigenaren,
  (select count(*) from public.site_items where soort = 'agenda')::int as agenda,
  (select count(*) from public.site_items where soort = 'agenda' and op_site)::int as agenda_op_site,
  (select count(*) from public.site_items where soort = 'menukaart')::int as menugroepen,
  (select count(*) from public.site_items where soort = 'openingstijden')::int as tijden,
  (select count(*) from public.site_items where soort = 'beermonday')::int as beermonday,
  (select count(*) from public.site_items where soort = 'arrangement')::int as arrangementen`);
console.log(`Stand: ${stand.beheerders} beheerders (${stand.eigenaren} eigenaar), agenda ${stand.agenda} items (${stand.agenda_op_site} op de site), menukaart ${stand.menugroepen} groepen, openingstijden ${stand.tijden ? 'ja' : 'NEE'}, Beermonday ${stand.beermonday ? 'ja' : 'NEE'}, ${stand.arrangementen} arrangementen`);
const mist = [['openingstijden', stand.tijden], ['menukaart', stand.menugroepen], ['beermonday', stand.beermonday], ['arrangement', stand.arrangementen]].filter(([, n]) => !n).map(([s]) => s);
if (mist.length) console.log(`! Nog niet in het beheer: node scripts/beheer/inhoud-overzetten.mjs ${mist.join(' ')}`);
console.log(`Beheer: ${BEHEER_URL}`);
