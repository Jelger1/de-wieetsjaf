// Zet de inhoud uit data/*.json eenmalig in het beheer (Supabase): openingstijden, menukaart (eten en drinken), Beermonday en
// arrangementen.
// Wat daar al staat, blijft staan (niets wordt overschreven). Mag dus opnieuw gedraaid worden.
// Let op: een arrangement dat in het beheer is verwijderd, komt zo weer terug. Kies daarom welke soorten je overzet.
//   node scripts/beheer/inhoud-overzetten.mjs [--droog] openingstijden menukaart beermonday arrangement
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, leesEnv, supabase } from './lib.mjs';
import { tijdenNaarOpslag, controleerTijden, TIJDEN_ID } from '../../js/lib/tijden-regels.js';
import { groepNaarOpslag, controleerGroep, controleerGerecht } from '../../js/lib/menu-regels.js';
import { beermondayUitBestand, controleerBeermonday, BEERMONDAY_ID } from '../../js/lib/beermonday-regels.js';
import { uitBestand, controleerArr, GONDEL_ID } from '../../js/lib/arrangement-regels.js';

const lees = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const args = process.argv.slice(2);
const MAKERS = {
  openingstijden(fouten) {
    const data = tijdenNaarOpslag(lees('data/openingstijden.json'));
    fouten.push(...Object.values(controleerTijden(data).fouten));
    return [{ id: TIJDEN_ID, data }];
  },
  menukaart(fouten) {
    return ['data/menukaart.json', 'data/drankenkaart.json'].flatMap((f) => lees(f).kaarten).flatMap((k) => k.groepen).filter((x) => !x.ref).map((g) => {
      const data = groepNaarOpslag(g);
      fouten.push(...Object.values(controleerGroep(data).fouten), ...data.items.flatMap((i) => Object.values(controleerGerecht(i).fouten).map((f) => `${i.naam}: ${f}`)));
      return { id: g.id, data };
    });
  },
  beermonday(fouten) {
    const data = beermondayUitBestand(lees('data/agenda.json').terugkerend.find((t) => t.id === 'beermonday'));
    fouten.push(...Object.values(controleerBeermonday(data).fouten).map((f) => `Beermonday: ${f}`));
    return [{ id: BEERMONDAY_ID, data }];
  },
  arrangement(fouten) {
    return lees('data/arrangementen.json').items.filter((a) => a.actief !== false).map((a) => {
      const { id, ...data } = uitBestand(a);
      fouten.push(...Object.entries(controleerArr(data, { gondel: id === GONDEL_ID }).fouten).map(([k, f]) => `${id} ${k}: ${f}`));
      return { id, data, notitie: a._status || null };
    });
  },
};
const soorten = args.filter((a) => MAKERS[a]);
if (!soorten.length) { console.error(`Kies wat je wilt overzetten: ${Object.keys(MAKERS).join(' ')}`); process.exit(1); }
const fouten = [];
const rijen = soorten.flatMap((soort) => MAKERS[soort](fouten).map((r) => ({ soort, op_site: true, notitie: null, ...r })));
if (fouten.length) { console.error(`Gestopt, eerst oplossen:\n  ${fouten.join('\n  ')}`); process.exit(1); }
for (const s of soorten) console.log(`${s}: ${rijen.filter((r) => r.soort === s).map((r) => r.id).join(', ')}`);
if (args.includes('--droog')) process.exit(0);
const uit = await supabase(leesEnv()).rest('site_items?on_conflict=soort,id', { method: 'POST', body: rijen, prefer: 'resolution=ignore-duplicates,return=representation' });
console.log(`Overgezet: ${uit.length} nieuw, ${rijen.length - uit.length} stonden er al.`);
