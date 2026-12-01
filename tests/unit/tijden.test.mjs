import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { status, eersteMaandag, volgendeEersteMaandagen, nuInKerkrade, terugkerendeData } from '../../js/modules/tijden.js';

const tijden = JSON.parse(fs.readFileSync('data/openingstijden.json', 'utf8'));

test('eerste maandag van de maand', () => {
  assert.equal(eersteMaandag(2026, 12), '2026-12-07');
  assert.equal(eersteMaandag(2027, 1), '2027-01-04');
  assert.equal(eersteMaandag(2026, 9), '2026-09-07');
  assert.deepEqual(volgendeEersteMaandagen('2026-12-07', 2), ['2026-12-07', '2027-01-04']);
});

test('openingsstatus in Kerkrade-tijd, ook over middernacht', () => {
  assert.equal(status(tijden, 'zaak', new Date('2026-11-24T13:00:00Z')).open, true); // di 14:00
  const vr = status(tijden, 'zaak', new Date('2026-11-27T22:30:00Z')); // vr 23:30
  assert.equal(vr.open, true);
  assert.match(vr.tekst, /middernacht/);
  assert.equal(status(tijden, 'zaak', new Date('2026-11-30T10:30:00Z')).open, false); // ma 11:30, opent 12:00
  assert.equal(status(tijden, 'keuken', new Date('2026-11-24T19:30:00Z')).open, false); // di 20:30
  assert.equal(nuInKerkrade(new Date('2026-07-01T22:30:00Z')).dag, 'do'); // zomertijd: 00:30 op donderdag
});

test('Beermonday: uitzonderingen, extra data en uitschakelen', () => {
  const bm = { regel: 'eerste-maandag', tijd: '20:00', uitzonderingen: [], extraData: [] };
  assert.deepEqual(terugkerendeData(bm, '2026-12-01', 3), ['2026-12-07', '2027-01-04', '2027-02-01']);
  // Op de dag zelf telt de editie nog mee
  assert.deepEqual(terugkerendeData(bm, '2026-12-07', 1), ['2026-12-07']);
  // Uitgevallen editie wordt overgeslagen
  assert.deepEqual(terugkerendeData({ ...bm, uitzonderingen: ['2027-01-04'] }, '2026-12-08', 2), ['2027-02-01', '2027-03-01']);
  // Verplaatst naar tweede paasdag (5 april 2027 is de eerste maandag; stel: verplaatst naar 29 maart)
  assert.deepEqual(terugkerendeData({ ...bm, uitzonderingen: ['2027-04-05'], extraData: ['2027-03-29'] }, '2027-03-02', 3), ['2027-03-29', '2027-05-03', '2027-06-07']);
  // Voorbije extra data tellen niet mee
  assert.deepEqual(terugkerendeData({ ...bm, extraData: ['2026-11-30'] }, '2026-12-01', 1), ['2026-12-07']);
  // Uitgeschakeld: nergens op de site
  assert.deepEqual(terugkerendeData({ ...bm, actief: false }, '2026-12-01', 3), []);
});
