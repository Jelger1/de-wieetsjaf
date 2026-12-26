// Wat nog niet live mag, komt nooit online: zolang "live": false in het databestand staat, geeft elk onderdeel op de echte site
// en op de openbare testadressen niets terug (src/lib/proef.mjs, docs/16-muurverhalen.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { leesJson, root } from '../../src/lib/html.mjs';
import { metPrinsen, proefnotitie, zichtbaar } from '../../src/lib/proef.mjs';
import { verdwaald, viltjes } from '../../src/templates/kerkraads.mjs';
import { stippenVan } from '../../src/templates/rondkijken.mjs';
import prinsen from '../../src/pages/prinsen.mjs';

const proef = { productie: false, proef: true };
const ONLINE = [{ productie: true, proef: false }, { productie: false, proef: false }]; // de echte site, en de openbare testadressen
const PORTRETTEN = 'assets/images/prinsen';

test('niet live: alleen in een proefbouw', () => {
  for (const ctx of ONLINE) {
    assert.equal(zichtbaar({ live: false }, ctx), false);
    assert.equal(zichtbaar({}, ctx), false, 'zonder "live" blijft het ook weg');
    assert.equal(zichtbaar({ live: 'ja' }, ctx), false, 'alleen het woord true telt');
    assert.equal(zichtbaar({ live: true }, ctx), true);
  }
  assert.equal(zichtbaar({ live: false }, proef), true);
  assert.equal(zichtbaar({ live: false }, {}), false, 'zonder keuze: niet laten zien');
});

test('vragen voor Micha komen nooit online', () => {
  assert.match(proefnotitie(proef, 'Klopt dit?'), /Klopt dit\?/);
  for (const ctx of ONLINE) {
    assert.equal(proefnotitie(ctx, 'Klopt dit?'), '');
    for (const stip of [...stippenVan(ctx, 'kluis'), ...stippenVan(ctx, 'fridge')]) assert.ok(stip.tekst, `${stip.id} heeft alleen een vraag`);
  }
});

test('elk onderdeel dat nog op "live": false staat, komt niet online', () => {
  for (const ctx of ONLINE) {
    if (!leesJson('data/prinsen.json').live) { assert.deepEqual(prinsen(ctx), []); assert.equal(metPrinsen(ctx), false); }
    if (!leesJson('data/kerkraads.json').live) { assert.equal(viltjes(ctx), ''); assert.equal(verdwaald(ctx), ''); }
    if (!leesJson('data/stippen.json').live) for (const plek of ['kluis', 'fridge']) assert.deepEqual(stippenVan(ctx, plek), []);
  }
});

test('scripts en opmaak gaan altijd mee naar de echte site: daar staat geen naam van een prins in', () => {
  const namen = leesJson('data/prinsen.json').prinsen.map(([, naam]) => naam).filter(Boolean);
  const loop = (map) => fs.readdirSync(path.join(root, map), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? loop(`${map}/${f.name}`) : `${map}/${f.name}`));
  for (const bestand of [...loop('js'), ...loop('css')].filter((b) => /\.(js|css)$/.test(b))) {
    const tekst = fs.readFileSync(path.join(root, bestand), 'utf8');
    assert.deepEqual(namen.filter((n) => tekst.includes(n)), [], bestand);
  }
});

test('portretten van de prinsen: precies van wie er op de muur staat, en van niemand anders', () => {
  const opDeMuur = leesJson('data/prinsen.json').prinsen.filter(([, naam]) => naam).map(([jaren]) => Number(jaren.split('-')[0]));
  const { jaren, kolommen, rijen } = leesJson(`${PORTRETTEN}/portretten.json`);
  for (const jaar of jaren) assert.ok(opDeMuur.includes(jaar), `${jaar} staat niet (meer) op de muur: haal ${jaar}.webp weg en draai python scripts/prinsen.py`);
  // Elk jaar in de kleine portretten heeft ook een grote foto, en er blijft geen foto achter die nergens meer bij hoort
  const groot = fs.readdirSync(path.join(root, PORTRETTEN)).filter((f) => /^\d{4}\.webp$/.test(f)).map((f) => Number(f.slice(0, 4)));
  assert.deepEqual(groot.sort(), [...jaren].sort(), 'draai python scripts/prinsen.py');
  assert.ok(jaren.length <= kolommen * rijen);
});
