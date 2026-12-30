import test from 'node:test';
import assert from 'node:assert/strict';
import { STANDAARD_VERTREK, terugOm, vertrektijden } from '../../js/lib/wandel-regels.js';

test('terugkomtijd: vertrek plus looptijd', () => {
  assert.equal(terugOm('13:00', 80), '14.20');
  assert.equal(terugOm('13:00', 145), '15.25');
  assert.equal(terugOm('09:50', 15), '10.05');
});

test('vertrektijden: vanaf 10.00 uur, en ook na de langste route een half uur voor sluitingstijd van de keuken terug', () => {
  const week = { ma: ['12:00', '20:00'], di: ['11:00', '20:00'], zo: null, _uitleg: 'tekst' };
  const t = vertrektijden(week, 145);
  assert.equal(t[0], '10:00');
  assert.equal(t.at(-1), '17:00'); // terug om 19.25 uur
  assert.ok(t.includes(STANDAARD_VERTREK));
  assert.equal(vertrektijden({ ...week, wo: ['11:00', '18:00'] }, 145).at(-1), '15:00');
});
