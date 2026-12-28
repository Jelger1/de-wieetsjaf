// Etiketten van de bieren op de tap, van Untappd naar onze eigen server: de pagina hoeft dan niets bij Untappd op te halen.
// Lukt een etiket niet, dan staat het bier er zonder plaatje.
import fs from 'node:fs';
import path from 'node:path';
import { isTapMenu } from '../js/lib/bier-regels.js';

export async function haalEtiketten(data, map) {
  const ids = [...new Set(data.menus.filter(isTapMenu).flatMap((m) => m.groepen).flatMap((g) => g.bieren).map((b) => b.id).filter(Boolean))].slice(0, 60);
  fs.rmSync(map, { recursive: true, force: true });
  fs.mkdirSync(map, { recursive: true });
  const gelukt = await Promise.all(ids.map(async (id) => {
    try {
      const r = await fetch(`https://labels.untappd.com/${id}`, { signal: AbortSignal.timeout(15_000) });
      const b = Buffer.from(await r.arrayBuffer());
      if (!r.ok || b.length > 80_000 || b[0] !== 0xff || b[1] !== 0xd8) return false; // alleen een echte, kleine jpg
      fs.writeFileSync(path.join(map, `${id}.jpg`), b);
      return true;
    } catch { return false; }
  }));
  return gelukt.filter(Boolean).length;
}
