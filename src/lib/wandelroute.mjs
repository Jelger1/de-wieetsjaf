// Uitgeschreven wandelroutes met eigen kaart. De routes zijn van Wandelgids Euregio en beschermd: zolang de maker geen
// toestemming heeft gegeven, staan de gegevens alleen op deze computer (.cache/wandelproef/, niet in git) en maakt alleen
// een lokale proefbouw de pagina's. Zie docs/10 punt 79.
import fs from 'node:fs';
import path from 'node:path';
import { gelopen } from '../../js/lib/route-volgen.js';

export const ROUTEMAP = '.cache/wandelproef';

export function wandelroutes(ctx) {
  if (!ctx.proef || process.env.SITE_URL || !fs.existsSync(ROUTEMAP)) return [];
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
