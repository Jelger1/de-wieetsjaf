import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { status, eersteMaandag, volgendeEersteMaandagen, nuInKerkrade, terugkerendeData, komendeAfwijkingen, schemaAfwijkend, fmtBereik, fmtOpen } from '../../js/modules/tijden.js';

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

test('feestdagen: alleen zeggen wat zeker is', () => {
  const op = (iso) => status(tijden, 'zaak', new Date(iso));
  assert.equal(op('2026-12-24T09:00:00Z').tekst, 'Vandaag open tot 13.00 uur, alleen voor cadeaubonnen');
  assert.equal(op('2026-12-24T09:00:00Z').open, null); // openingstijd niet bekend
  assert.deepEqual([op('2026-12-24T12:00:00Z').open, op('2026-12-24T12:00:00Z').tekst], [false, 'Nu gesloten, morgen open voor reserveringen']); // 13:00
  assert.equal(op('2026-12-25T10:00:00Z').tekst, 'Vandaag open voor reserveringen');
  assert.equal(op('2026-12-31T10:00:00Z').tekst, 'Vandaag gesloten, morgen open vanaf 17.00 uur, met live muziek van The Miners vanaf 18.00 uur');
  assert.equal(op('2027-01-01T10:00:00Z').tekst, 'Vandaag open vanaf 17.00 uur, met live muziek van The Miners vanaf 18.00 uur');
  assert.match(op('2026-12-27T13:00:00Z').tekst, /^Nu open tot 22\.00 uur$/); // gewone zondag
  assert.deepEqual([[null, '13:00'], ['17:00', null], [null, null], null, ['10:00', '18:00']].map(fmtBereik),
    ['Tot 13.00 uur', 'Vanaf 17.00 uur', 'Open', 'Gesloten', '10.00 – 18.00 uur']);
  assert.deepEqual([[[null, '13:00'], 'alleen voor cadeaubonnen'], [['17:00', null], ''], [[null, null], 'voor reserveringen'], [null, ''], [null, 'vakantie'], [['10:00', '18:00'], '']].map(([t, u]) => fmtOpen(t, u).join('')),
    ['Open tot 13.00 uur, alleen voor cadeaubonnen', 'Open vanaf 17.00 uur', 'Open voor reserveringen', 'Gesloten', 'Gesloten, vakantie', 'Open van 10.00 tot 18.00 uur']);
});

test('dicht: dan staat erbij wanneer we weer opengaan', () => {
  const op = (iso, data = tijden) => status(data, 'zaak', new Date(iso)).tekst;
  assert.equal(op('2027-01-05T22:30:00Z'), 'Nu gesloten, morgen open vanaf 11.00 uur'); // dinsdag 23.30
  assert.equal(op('2027-01-03T21:30:00Z'), 'Nu gesloten, morgen open vanaf 12.00 uur'); // zondag 22.30, maandag later open
  assert.equal(op('2026-12-30T22:30:00Z'), 'Nu gesloten, vrijdag open vanaf 17.00 uur, met live muziek van The Miners vanaf 18.00 uur'); // oudejaarsdag dicht
  // Voor openingstijd: van wanneer tot wanneer
  assert.equal(op('2027-01-05T09:00:00Z'), 'Vandaag open van 11.00 tot 23.00 uur');
  assert.equal(op('2027-01-08T08:00:00Z'), 'Vandaag open van 10.00 uur tot middernacht'); // vrijdag
  // 'straks' is er alleen als de deur vandaag niet meer opengaat (de groene band op de homepage gebruikt dat)
  const straks = (t) => status(tijden, 'zaak', new Date(t)).straks;
  assert.equal(straks('2027-01-05T22:30:00Z'), 'morgen open vanaf 11.00 uur'); // na sluitingstijd
  assert.equal(straks('2027-01-05T07:00:00Z'), undefined); // voor openingstijd
  assert.equal(straks('2027-01-05T13:00:00Z'), undefined); // open
  // Een week vakantie: niets beloven wat we niet weten
  const dicht = { ...tijden, afwijkend: Array.from({ length: 9 }, (_, i) => ({ datum: `2027-02-0${i + 1}`, label: 'Vakantie', zaak: null })) };
  assert.equal(op('2027-02-01T12:00:00Z', dicht), 'Vandaag gesloten');
});

test('feestdagen: carnavalsdagen met dezelfde tijden heten samen Carnaval', () => {
  const dagen = (zaak) => ['Carnavalszondag', 'Carnavalsmaandag', 'Carnavalsdinsdag'].map((label, i) => ({ datum: `2027-02-0${7 + i}`, label, zaak: zaak[i] }));
  const namen = (...zaak) => komendeAfwijkingen({ ...tijden, afwijkend: dagen(zaak) }, '2027-01-15').map((x) => [x.start, x.eind, x.label]);
  const open = ['12:00', '23:00'];
  assert.deepEqual(namen(null, null, null), [['2027-02-07', '2027-02-09', 'Carnaval']]);
  assert.deepEqual(namen(open, open, null), [['2027-02-07', '2027-02-08', 'Carnaval'], ['2027-02-09', '2027-02-09', 'Carnavalsdinsdag']]);
});

test('feestdagen: gelijke dagen samen, voorbije dagen weg, alleen volledige tijden naar Google', () => {
  const d = komendeAfwijkingen(tijden, '2026-12-24');
  assert.deepEqual(d.map((x) => [x.start, x.eind, x.label]), [
    ['2026-12-24', '2026-12-24', 'Kerstavond'],
    ['2026-12-25', '2026-12-26', '1e & 2e kerstdag'],
    ['2026-12-31', '2026-12-31', 'Oudejaarsdag'],
    ['2027-01-01', '2027-01-01', 'Nieuwjaarsdag'],
  ]);
  assert.deepEqual(komendeAfwijkingen(tijden, '2026-12-26').map((x) => x.label), ['2e kerstdag', 'Oudejaarsdag', 'Nieuwjaarsdag']);
  assert.deepEqual(komendeAfwijkingen(tijden, '2027-01-02'), []);
  assert.deepEqual(komendeAfwijkingen(tijden, '2026-11-01'), []); // nog te vroeg
  const s = schemaAfwijkend(tijden, '2026-12-24');
  assert.deepEqual(s.map((x) => [x.validFrom, x.opens, x.closes]), [['2026-12-31', '00:00', '00:00'], ['2027-01-01', '17:00', '23:59']]); // alleen een openingstijd: de gewone sluitingstijd (vrijdag middernacht)
});
