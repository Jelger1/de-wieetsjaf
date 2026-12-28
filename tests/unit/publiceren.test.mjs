// Een wijziging in het beheer moet binnen ongeveer 10 minuten op de site staan. GitHub kijkt daarvoor elke 10 minuten of er iets
// veranderd is, met alleen de mappen die in de workflow staan. Van 24 tot en met 26 december 2026 miste daar een bestand: de controle
// ging elke keer mis en meldde stilletjes 'niets veranderd'. Deze tests bewaken dat.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root } from '../../src/lib/html.mjs';
import { moetBouwen, andereBieren } from '../../scripts/vergelijk.mjs';

const WORKFLOW = fs.readFileSync(path.join(root, '.github/workflows/github-pages.yml'), 'utf8');

test('de controle op GitHub heeft elk bestand dat inhoud-ophalen.mjs nodig heeft', () => {
  const mappen = /sparse-checkout: \|\r?\n((?: {12}\S+\r?\n)+)/.exec(WORKFLOW)[1].trim().split(/\s+/);
  const nodig = new Set();
  (function loop(bestand) {
    if (nodig.has(bestand)) return;
    nodig.add(bestand);
    const tekst = fs.readFileSync(path.join(root, bestand), 'utf8');
    for (const [, naar] of tekst.matchAll(/^(?:import|export)\b[^'"\n]*['"](\.{1,2}\/[^'"]+)['"]/gm)) loop(path.posix.join(path.posix.dirname(bestand), naar));
  })('scripts/inhoud-ophalen.mjs');
  assert.ok(nodig.has('js/modules/tijden.js') && nodig.size > 5, 'de test volgt de imports');
  for (const b of [...nodig, 'data/supabase.json']) assert.ok(mappen.some((m) => b.startsWith(`${m}/`)), `${b} zit niet in de mappen van de controle: ${mappen.join(', ')}`);
});

test("een fout in de controle betekent nooit stilletjes 'niets veranderd'", () => {
  const regel = WORKFLOW.split('\n').find((r) => r.includes('--vergelijk'));
  assert.ok(regel.includes('https://www.wieetsjaf.nl'), 'de echte site wordt ook vergeleken');
  assert.doesNotMatch(regel, /\|\||; *true|2>/);
});

test('opnieuw bouwen: zodra één adres achterloopt', () => {
  assert.equal(moetBouwen(['a', 'a'], 'a'), false);
  assert.equal(moetBouwen(['a', 'b'], 'a'), true, 'de echte site loopt achter');
  assert.equal(moetBouwen(['b', 'a'], 'a'), true);
  assert.equal(moetBouwen(['', 'a'], 'a'), true, 'er staat nog geen status online');
  assert.equal(moetBouwen(['a', null], 'a'), false, 'even niet te bereiken: niet elke 10 minuten bouwen');
  assert.equal(moetBouwen([null, null], 'a'), true, 'niets te vergelijken: liever een keer te veel');
});

test('andere bieren in Untappd: ook dan opnieuw bouwen, maar nooit eindeloos bij een storing', () => {
  assert.equal(andereBieren(['x', 'x'], 'x'), false);
  assert.equal(andereBieren(['x', 'oud'], 'x'), true, 'er is een bier gewisseld');
  assert.equal(andereBieren(['', ''], 'x'), true, 'de site kent de bieren nog niet');
  assert.equal(andereBieren(['oud', 'oud'], undefined), false, 'Untappd is niet te bereiken: laten staan wat er staat');
  assert.equal(andereBieren([null, 'x'], 'x'), false, 'een adres dat even weg is, telt niet mee');
});
