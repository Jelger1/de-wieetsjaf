import test from 'node:test';
import assert from 'node:assert/strict';
import { wachttijd, magKomen, kentNieuwsbrief, SECONDEN_EERSTE, SECONDEN_VERDER, DAGEN_STIL } from '../../js/lib/popup-regels.js';

const HIER = 'https://www.wieetsjaf.nl';

test('popup: op de eerste pagina van een bezoek langer wachten dan op een volgende', () => {
  assert.equal(wachttijd('', HIER), SECONDEN_EERSTE);
  assert.equal(wachttijd('https://www.google.com/', HIER), SECONDEN_EERSTE);
  assert.equal(wachttijd('geen adres', HIER), SECONDEN_EERSTE);
  assert.equal(wachttijd(`${HIER}/menukaart/`, HIER), SECONDEN_VERDER);
  assert.ok(SECONDEN_EERSTE > SECONDEN_VERDER);
});

test('popup: gezien is 60 dagen stil, aangemeld voorgoed', () => {
  assert.equal(DAGEN_STIL, 60);
  assert.equal(magKomen(null, '2026-12-29'), true);
  assert.equal(magKomen('', '2026-12-29'), true);
  assert.equal(magKomen('2026-12-29', '2026-12-29'), false);
  assert.equal(magKomen('2026-12-29', '2027-02-26'), false);
  assert.equal(magKomen('2026-12-29', '2027-02-27'), true);
  assert.equal(magKomen('aangemeld', '2036-01-01'), false);
  assert.equal(magKomen('onzin', '2026-12-29'), true);
  assert.equal(magKomen('2027-06-01', '2026-12-29'), true); // klok stond verkeerd: niet jarenlang stil
});

test('popup: wie uit de nieuwsbrief komt, staat al op de lijst', () => {
  assert.equal(kentNieuwsbrief('nieuwsbrief-2026-12-gondel-bites'), true);
  assert.equal(kentNieuwsbrief('nieuwsbrief'), true);
  assert.equal(kentNieuwsbrief('instagram'), false);
  assert.equal(kentNieuwsbrief(''), false);
});
