// Het rekenwerk achter de stippen in de 360°-foto's (js/lib/kijkhoek.js), en de gegevens van de stippen zelf.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RAD, camera, pijl, opScherm, kortsteDraai, mik } from '../../js/lib/kijkhoek.js';

const bijna = (a, b, marge = 0.01) => assert.ok(Math.abs(a - b) <= marge, `${a} is niet ${b}`);

test('waar je naar kijkt, staat midden op het scherm', () => {
  for (const [d, h] of [[0, 0], [150, -8], [-170, 40], [75, -60]]) {
    const [x, y] = opScherm(camera(d * RAD, h * RAD), pijl(d * RAD, h * RAD), 500);
    bijna(x, 0); bijna(y, 0);
  }
});

test('rechts is rechts, omhoog is omhoog en achter je is niet te zien', () => {
  const m = camera(10 * RAD, 0);
  const [x, y] = opScherm(m, pijl(30 * RAD, 15 * RAD), 500);
  assert.ok(x > 0 && y > 0);
  bijna(x, 500 * Math.tan(20 * RAD), 0.5);
  assert.equal(opScherm(m, pijl(190 * RAD, 0), 500), null);
});

test('mikken zet een plek precies op de gevraagde plek van het scherm', () => {
  for (const [d, h, x, y, f] of [[40, -9, 0, 130, 600], [-152, -4, 220, 0, 1500], [107, -34, 0, 160, 830], [12, 0, -90, -60, 700]]) {
    const [a, b] = mik(d * RAD, h * RAD, x, y, f);
    const p = opScherm(camera(a, b), pijl(d * RAD, h * RAD), f);
    bijna(p[0], x, 0.5); bijna(p[1], y, 0.5);
  }
});

test('mikken kijkt nooit lager dan mag, en houdt de plek dan toch midden in de breedte', () => {
  const laagst = -40 * RAD;
  const [a, b] = mik(-69.5 * RAD, -55 * RAD, 0, 150, 900, (h) => Math.max(h, laagst));
  assert.ok(b >= laagst);
  bijna(opScherm(camera(a, b), pijl(-69.5 * RAD, -55 * RAD), 900)[0], 0, 0.5);
});

test('draaien gaat via de kortste weg, ook over de naad', () => {
  bijna(kortsteDraai(170 * RAD, -170 * RAD) / RAD, 190);
  bijna(kortsteDraai(-10 * RAD, 20 * RAD) / RAD, 20);
});

test('elke stip hoort bij een standpunt dat bestaat, en heeft een tekst of een vraag', () => {
  const lees = (f) => JSON.parse(fs.readFileSync(new URL(`../../data/${f}`, import.meta.url), 'utf8'));
  const { plekken } = lees('rondkijken.json'), stippen = lees('stippen.json');
  for (const [plek, lijst] of Object.entries(stippen.plekken)) {
    const standen = plekken[plek].standen.map((s) => s.id);
    assert.equal(new Set(lijst.map((s) => s.id)).size, lijst.length, `${plek}: elke stip heeft een eigen id`);
    for (const s of lijst) {
      assert.ok(s.titel && (s.tekst || s.vraag), `${plek}/${s.id}: titel en tekst of vraag`);
      assert.ok(Object.keys(s.plekken).length > 0, `${plek}/${s.id}: minstens één plek`);
      for (const [stand, [draai, hoogte, zoom]] of Object.entries(s.plekken)) {
        assert.ok(standen.includes(stand), `${plek}/${s.id}: standpunt '${stand}' bestaat niet`);
        assert.ok(Math.abs(draai) <= 180 && Math.abs(hoogte) < 72 && zoom >= 0.8 && zoom <= 3, `${plek}/${s.id}: ${draai}, ${hoogte}, ${zoom}`);
      }
    }
  }
});
