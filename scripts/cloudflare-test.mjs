// Zet een proefversie op een eigen adres bij Cloudflare Pages: https://proef.wieetsjaf.pages.dev (project 'wieetsjaf',
// account JelgersDesign). De echte site (www.wieetsjaf.nl) blijft zoals hij is: die zit aan de branch 'main' vast en komt
// alleen via GitHub (docs/15-livegang.md). Zet BRANCH hieronder dus nooit op 'main'.
//   node scripts/cloudflare-test.mjs
// Bouwt de site met de inhoud uit het beheer, niet indexeerbaar (noindex, robots.txt dicht), en plaatst hem met Wrangler
// (eenmalig inloggen: npx wrangler login). Daarna wordt dist/ weer lokaal gebouwd. Wie het adres kent, kan de proefversie
// zien, ook onderdelen die nog niet live mogen.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ACCOUNT = '01309153cf023905f39b99d0a6a68429';
const PROJECT = 'wieetsjaf', BRANCH = 'proef';
const ADRES = `https://${BRANCH}.${PROJECT}.pages.dev`;
const UIT = path.join(ROOT, '.cache/cf-dist');

function draai(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

draai('node', ['scripts/inhoud-ophalen.mjs']);
draai('node', ['scripts/build.mjs', '--inhoud'], { SITE_URL: ADRES, PROEF: '1', TZ: 'Europe/Amsterdam' });
fs.rmSync(UIT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'dist'), UIT, { recursive: true });
draai('node', ['scripts/build.mjs']); // dist/ weer zoals lokaal
draai('npx', ['--yes', 'wrangler@4', 'pages', 'deploy', '.cache/cf-dist', '--project-name', PROJECT, '--branch', BRANCH, '--commit-dirty=true'],
  { CLOUDFLARE_ACCOUNT_ID: ACCOUNT, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' });
console.log(`\nProefversie bijgewerkt: ${ADRES}`);
