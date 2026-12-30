// Uitgeschreven wandelroutes met eigen kaart (data/wandelroutes/). De routes zijn van Wandelgids Euregio en staan hier met
// toestemming van de maker (30-12-2026). Naam, routenummer en link naar Wandelgids Euregio blijven er altijd bij. Zie docs/10 punt 79.
import fs from 'node:fs';
import path from 'node:path';
import { gelopen } from '../../js/lib/route-volgen.js';

export const ROUTEMAP = 'data/wandelroutes';

export function wandelroutes() {
  return fs.readdirSync(ROUTEMAP).filter((f) => /^\d+-stappen\.json$/.test(f)).map((f) => {
    const r = JSON.parse(fs.readFileSync(path.join(ROUTEMAP, f), 'utf8'));
    const k = JSON.parse(fs.readFileSync(path.join(ROUTEMAP, `${r.nummer}-route.json`), 'utf8'));
    const meters = gelopen(k.route);
    return { ...r, kaart: k, meters, stappen: r.stappen.map((s) => ({ ...s, na: Math.round(meters[s.i]) })) };
  });
}

/** **rechts** wordt vet en ‘T-splitsing’ blijft op één regel; de rest is gewone tekst */
export const vet = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\bT-splitsing/g, '<span class="heel">$&</span>');

/** Vragen bij de stappen (speurtocht): alle vragen op een rij, en per stap de nummers van de vragen */
export function vragenVan(stappen) {
  const vragen = [];
  const bijStap = stappen.map((s) => (s.v || []).map((q) => vragen.push(q)));
  return { vragen, bijStap };
}
