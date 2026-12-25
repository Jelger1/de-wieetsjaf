// Wat de vaste Reserveer-knoppen doen op een pagina met een eigen reservering (src/templates/layout.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eigenReservering } from '../../src/templates/layout.mjs';

const T = 'Reserveer dit evenement';

test('één dienst: de knoppen openen meteen die dienst', () => {
  assert.deepEqual(eigenReservering([{ service: 'AAA' }], T), { service: 'AAA', tekst: T });
});

test('meer diensten: eerst kiezen op de pagina', () => {
  assert.deepEqual(eigenReservering([{ service: 'AAA' }, { service: 'BBB' }], T), { href: '#reserveren', tekst: T });
});

test('is er van twee dagen één uitverkocht, dan openen de knoppen de dag die nog vrij is', () => {
  assert.deepEqual(eigenReservering([{ service: 'AAA', uitverkocht: true }, { service: 'BBB' }], T), { service: 'BBB', tekst: T });
});

test('geen eigen dienst of alles uitverkocht: gewoon een tafel', () => {
  assert.equal(eigenReservering([{ label: 'Reserveer', service: undefined }], T), null);
  assert.equal(eigenReservering([{ service: 'AAA', uitverkocht: true }], T), null);
});
