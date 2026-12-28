// Haalt de bieren rechtstreeks bij Untappd op en bewaart ze in data/bierkaart.json, met de etiketten van de tapbieren in
// data/bier-labels/. Dat is de lijst voor de lokale preview, de tests, en als vangnet als er bij het bouwen van de echte site niets
// op te halen valt. De echte site haalt de bieren zelf op (scripts/inhoud-ophalen.mjs), dus dit hoeft bijna nooit.
//   node scripts/untappd-sync.mjs [--env <pad naar .env>]     (UNTAPPD_API_EMAIL, UNTAPPD_API_TOKEN, UNTAPPD_LOCATION_ID)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bierkaart } from '../api/lib/untappd.mjs';
import { controleerBierkaart } from '../js/lib/bier-regels.js';
import { haalEtiketten } from './bier-etiketten.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const envPad = args.includes('--env') ? args[args.indexOf('--env') + 1] : path.join(ROOT, '.env');
const env = { ...process.env };
if (fs.existsSync(envPad)) {
  for (const r of fs.readFileSync(envPad, 'utf8').split(/\r?\n/)) {
    const m = r.match(/^\s*(UNTAPPD_[A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const uit = await bierkaart({ env });
const data = uit.status === 'ok' && controleerBierkaart(uit);
if (!data) { console.error(`Niet opgehaald (${uit.status}${uit.reden ? `, ${uit.reden}` : ''}). data/bierkaart.json blijft zoals hij was.`); process.exit(1); }
fs.writeFileSync(path.join(ROOT, 'data/bierkaart.json'), `${JSON.stringify(data, null, 1)}\n`);
const etiketten = await haalEtiketten(data, path.join(ROOT, 'data/bier-labels'));
console.log(`Opgeslagen: ${data.menus.map((m) => `${m.naam} (${m.groepen.reduce((n, g) => n + g.bieren.length, 0)})`).join(', ')}; ${etiketten} etiketten.`);
