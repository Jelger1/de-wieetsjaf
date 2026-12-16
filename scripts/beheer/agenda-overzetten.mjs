// Zet de evenementen uit data/agenda.json eenmalig in het beheer (Supabase). Bestaat een evenement daar al, dan
// blijft dat staan (niets wordt overschreven). Mag dus opnieuw gedraaid worden.
//   node scripts/beheer/agenda-overzetten.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, leesEnv, supabase } from './lib.mjs';
import { naarFormulier, naarOpslag, splitsNotitie } from '../../js/lib/agenda-regels.js';

const sb = supabase(leesEnv());
const agenda = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/agenda.json'), 'utf8'));
const rijen = agenda.evenementen.map(({ id, bron, ...e }) => {
  const { data } = splitsNotitie(naarOpslag(naarFormulier(e)));
  return { soort: 'agenda', id, data, op_site: true, notitie: bron ? `Bron: ${bron}` : null };
});
const uit = await sb.rest('site_items?on_conflict=soort,id', { method: 'POST', body: rijen, prefer: 'resolution=ignore-duplicates,return=representation' });
console.log(`Overgezet: ${uit.length} nieuw, ${rijen.length - uit.length} stonden er al.`);
