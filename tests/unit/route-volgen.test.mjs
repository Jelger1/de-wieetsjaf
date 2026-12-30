import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { afstandTekst, gelopen, opKaart, plekOpRoute, puntNa, stapBij } from '../../js/lib/route-volgen.js';
import { ROUTEMAP, vet, wandelroutes } from '../../src/lib/wandelroute.mjs';

// Een verzonnen route: 500 m naar rechts, 20 m omlaag en langs een pad ernaast weer terug
const ROUTE = [[0, 0], [250, 0], [500, 0], [500, 20], [250, 20], [0, 20]]; const M = gelopen(ROUTE);

test('gelopen telt de meters op', () => assert.deepEqual(M, [0, 250, 500, 520, 770, 1020]));

test('opKaart rekent breedte- en lengtegraad om', () => assert.deepEqual(opKaart({ kx: 100, ky: 200, x0: 500, y0: 10000 }, 49.5, 5.5), [50, 100]));

test('heen- en terugweg liggen naast elkaar: waar je net was telt mee', () => {
  assert.equal(Math.round(plekOpRoute(ROUTE, M, [240, 11], 230).langs), 240);
  assert.equal(Math.round(plekOpRoute(ROUTE, M, [240, 9], 770).langs), 780);
});

test('na een tijd met de telefoon in je zak vindt hij de nieuwe plek', () => {
  const lang = [[0, 0], [1000, 0], [1000, 500], [0, 500]]; const m = gelopen(lang);
  const p = plekOpRoute(lang, m, [300, 498], 100); assert.equal(Math.round(p.langs), 2200); assert.equal(Math.round(p.afstand), 2);
});

test('aan het begin kiest hij de start, ook als het einde op dezelfde plek ligt', () => {
  const rond = [[0, 0], [300, 0], [300, 300], [0, 300], [0, 0]]; assert.equal(plekOpRoute(rond, gelopen(rond), [0, 0]).langs, 0);
});

test('naast de route: de afstand klopt', () => assert.equal(Math.round(plekOpRoute(ROUTE, M, [250, -80]).afstand), 80));

test('stapBij kiest de laatste stap die al begonnen is, met een paar meter speling', () => {
  const starts = [0, 200, 520]; assert.equal(stapBij(starts, 0), 0); assert.equal(stapBij(starts, 180), 0); assert.equal(stapBij(starts, 190), 1); assert.equal(stapBij(starts, 1020), 2);
});

test('puntNa geeft het punt op de route', () => { assert.deepEqual(puntNa(ROUTE, M, 0), [0, 0]); assert.deepEqual(puntNa(ROUTE, M, 510), [500, 10]); assert.deepEqual(puntNa(ROUTE, M, 1020), [0, 20]); });

test('afstandTekst: meters op 50 rond, daarna kilometers met een komma', () => assert.deepEqual([204, 903, 1046, 5026].map(afstandTekst), ['200 m', '900 m', '1,0 km', '5,0 km']));

test('vet zet alleen **woorden** om en laat geen html door', () => assert.equal(vet('Ga **links** & <b>'), 'Ga <strong>links</strong> &amp; &lt;b>'));

test('elke wandelroute is compleet: oplopende stappen binnen de route, afstand klopt, kaart en pdf aanwezig', () => {
  const alle = wandelroutes(); assert.deepEqual(alle.map((r) => r.nummer).sort(), [1651, 1723, 1760, 1820]);
  for (const r of alle) {
    const i = r.stappen.map((s) => s.i); assert.ok(i.every((n, j) => (j ? n > i[j - 1] : n === 0) && n < r.kaart.route.length), r.slug);
    assert.ok(Math.abs(r.meters.at(-1) / 1000 - Number(r.km.replace(',', '.'))) < 0.15, `${r.slug}: ${r.meters.at(-1)} m`);
    for (const f of ['-kaart.avif', '-kaart.webp', '.pdf']) assert.ok(fs.existsSync(`${ROUTEMAP}/${r.nummer}${f}`), `${r.slug}${f}`);
  }
});
