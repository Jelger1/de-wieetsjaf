// Zet de openingstijden (data/openingstijden.json) en de menukaart (data/menukaart.json) eenmalig in het beheer
// (Supabase). Wat daar al staat, blijft staan (niets wordt overschreven). Mag dus opnieuw gedraaid worden.
//   node scripts/beheer/tijden-menu-overzetten.mjs [--droog]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, leesEnv, supabase } from './lib.mjs';
import { tijdenNaarOpslag, controleerTijden, TIJDEN_ID } from '../../js/lib/tijden-regels.js';
import { groepNaarOpslag, controleerGroep, controleerGerecht } from '../../js/lib/menu-regels.js';

const lees = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const tijden = tijdenNaarOpslag(lees('data/openingstijden.json'));
const rijen = [{ soort: 'openingstijden', id: TIJDEN_ID, data: tijden, op_site: true }];
const fouten = Object.values(controleerTijden(tijden).fouten);
for (const g of lees('data/menukaart.json').kaarten.flatMap((k) => k.groepen).filter((x) => !x.ref)) {
  const data = groepNaarOpslag(g);
  fouten.push(...Object.values(controleerGroep(data).fouten), ...data.items.flatMap((i) => Object.values(controleerGerecht(i).fouten).map((f) => `${i.naam}: ${f}`)));
  rijen.push({ soort: 'menukaart', id: g.id, data, op_site: true });
}
if (fouten.length) { console.error('Gestopt, eerst oplossen:\n  ' + fouten.join('\n  ')); process.exit(1); }
console.log(`${rijen.length - 1} menugroepen met ${rijen.slice(1).reduce((n, r) => n + r.data.items.length, 0)} gerechten, en de openingstijden met ${tijden.afwijkend.length} afwijkende dagen.`);
if (process.argv.includes('--droog')) process.exit(0);
const uit = await supabase(leesEnv()).rest('site_items?on_conflict=soort,id', { method: 'POST', body: rijen, prefer: 'resolution=ignore-duplicates,return=representation' });
console.log(`Overgezet: ${uit.length} nieuw, ${rijen.length - uit.length} stonden er al.`);
