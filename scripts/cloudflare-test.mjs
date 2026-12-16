// Zet de testomgeving op Cloudflare Pages bij: https://wieetsjaf.pages.dev (project 'wieetsjaf', account JelgersDesign).
//   node scripts/cloudflare-test.mjs
// Bouwt de site met de agenda uit het beheer, niet indexeerbaar (noindex, robots.txt dicht), met wieetsjaf.pages.dev
// als adres, en plaatst hem met Wrangler (eenmalig inloggen: npx wrangler login). Daarna wordt dist/ weer lokaal gebouwd.
// Bedoeld om te testen wat GitHub Pages niet kan: doorverwijzingen (_redirects), beveiligingskoppen (_headers) en
// serverfuncties (functions/). De echte site (wieetsjaf.nl) gaat pas bij de livegang en na akkoord (zie docs/10, punt 54).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ACCOUNT = '01309153cf023905f39b99d0a6a68429';
const PROJECT = 'wieetsjaf';
const UIT = path.join(ROOT, '.cache/cf-dist');

function draai(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

draai('node', ['scripts/inhoud-ophalen.mjs']);
draai('node', ['scripts/build.mjs', '--inhoud'], { SITE_URL: `https://${PROJECT}.pages.dev`, TZ: 'Europe/Amsterdam' });
fs.rmSync(UIT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'dist'), UIT, { recursive: true });
draai('node', ['scripts/build.mjs']); // dist/ weer zoals lokaal
draai('npx', ['--yes', 'wrangler@4', 'pages', 'deploy', '.cache/cf-dist', '--project-name', PROJECT, '--branch', 'main', '--commit-dirty=true'],
  { CLOUDFLARE_ACCOUNT_ID: ACCOUNT, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' });
console.log(`\nTestomgeving bijgewerkt: https://${PROJECT}.pages.dev`);
