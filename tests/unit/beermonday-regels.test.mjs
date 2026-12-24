import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { komendeEdities, beermondayNaarOpslag, controleerBeermonday, beermondayNaarSite, beermondayUitBestand, verschilBeermonday, siteVorm } from '../../js/lib/beermonday-regels.js';
import { terugkerendeData } from '../../js/modules/tijden.js';

const bestand = JSON.parse(fs.readFileSync(new URL('../../data/agenda.json', import.meta.url), 'utf8')).terugkerend.find((t) => t.id === 'beermonday');
const basis = { actief: true, tijd: '20:00', kort: 'Een brouwerij komt langs.', omschrijving: 'Vrije inloop vanaf 20.00 uur.' };

test('edities: de eerstvolgende eerste maandagen, met wat al is ingevuld', () => {
  assert.deepEqual(komendeEdities([], '2026-12-24', 3).map((e) => e.datum), ['2027-01-04', '2027-02-01', '2027-03-01']);
  assert.deepEqual(komendeEdities([], '2027-01-04', 1).map((e) => e.datum), ['2027-01-04']); // op de dag zelf telt hij nog mee
  assert.equal(komendeEdities([{ datum: '2027-02-01', brouwerij: 'Gulpener' }], '2026-12-24', 3)[1].brouwerij, 'Gulpener');
  // Verplaatst van 4 naar 11 januari: op 6 januari staat hij er nog, op 12 januari niet meer
  const e = [{ datum: '2027-01-04', naar: '2027-01-11' }];
  assert.equal(komendeEdities(e, '2027-01-06', 1)[0].naar, '2027-01-11');
  assert.equal(komendeEdities(e, '2027-01-12', 1)[0].datum, '2027-02-01');
});

test('opslag: alleen wat bijzonder is, voorbije edities vervallen', () => {
  const d = beermondayNaarOpslag({ ...basis, edities: [
    { datum: '2027-03-01', brouwerij: '  Brand  ' }, { datum: '2027-02-01', brouwerij: '' },
    { datum: '2027-01-04', brouwerij: 'Gulpener', vervalt: true }, { datum: '2026-11-02', brouwerij: 'Oud' },
  ] }, { vandaag: '2026-12-24' });
  assert.deepEqual(d.edities, [{ datum: '2027-01-04', vervalt: true }, { datum: '2027-03-01', brouwerij: 'Brand' }]);
});

test('controle: nieuwe datum, dubbele dag en een oude tijd in de tekst', () => {
  const met = (e, x = {}) => controleerBeermonday({ ...basis, ...x, edities: e }, { vandaag: '2026-12-24' });
  assert.deepEqual(met([]).fouten, {});
  assert.match(met([{ datum: '2027-01-04', verplaatst: true, naar: '' }]).fouten['naar-2027-01-04'], /nieuwe datum/);
  assert.match(met([{ datum: '2027-01-04', verplaatst: true, naar: '2027-02-01' }]).fouten['naar-2027-01-04'], /al een Beermonday/);
  assert.equal(met([{ datum: '2027-01-04', verplaatst: true, naar: '2027-01-11' }]).waarschuwingen.length, 0);
  assert.equal(met([{ datum: '2027-01-04', verplaatst: true, naar: '2027-03-15' }]).waarschuwingen.length, 1);
  assert.match(met([], { tijd: '19:30' }).waarschuwingen[0], /nog 20\.00 uur.*19\.30 uur/);
  assert.ok(met([], { tijd: '' }).fouten.tijd);
  assert.ok(met([], { kort: 'x'.repeat(201) }).fouten.kort);
});

test('naar de site: vervallen en verplaatste edities komen goed in de agenda', () => {
  const s = beermondayNaarSite({ ...basis, edities: [{ datum: '2027-01-04', vervalt: true }, { datum: '2027-04-05', naar: '2027-04-12', brouwerij: 'Alfa' }] });
  assert.deepEqual(s.uitzonderingen, ['2027-01-04', '2027-04-05']);
  assert.deepEqual(s.brouwerijPerDatum, { '2027-04-12': 'Alfa' });
  assert.deepEqual(terugkerendeData(s, '2026-12-24', 4), ['2027-02-01', '2027-03-01', '2027-04-12', '2027-05-03']);
  assert.equal(beermondayNaarSite({ ...basis, tijd: 'acht uur' }), null);
  assert.equal(beermondayNaarSite(null), null);
});

test('overzetten uit data/agenda.json verandert niets aan de site', () => {
  const s = siteVorm(beermondayUitBestand(bestand));
  for (const veld of ['tijd', 'kort', 'omschrijving']) assert.equal(s[veld], bestand[veld], veld);
  for (const v of ['2026-12-24', '2027-02-15']) assert.deepEqual(terugkerendeData(s, v, 6), terugkerendeData(bestand, v, 6));
  const heen = beermondayUitBestand({ ...bestand, uitzonderingen: ['2027-04-05', '2027-01-04'], extraData: ['2027-04-12'], brouwerijPerDatum: { '2027-04-12': 'Alfa', '2027-02-01': 'Brand' } });
  assert.deepEqual(heen.edities, [{ datum: '2027-01-04', vervalt: true }, { datum: '2027-02-01', brouwerij: 'Brand' }, { datum: '2027-04-05', brouwerij: 'Alfa', naar: '2027-04-12' }]);
});

test('logboek: leesbaar wat er is veranderd', () => {
  const a = beermondayNaarOpslag({ ...basis, edities: [] });
  const met = (x) => beermondayNaarOpslag({ ...basis, edities: [], ...x });
  assert.equal(verschilBeermonday(a, met({ edities: [{ datum: '2027-02-01', brouwerij: 'Brand' }] })), '1 feb: Brand');
  assert.equal(verschilBeermonday(a, met({ edities: [{ datum: '2027-02-01', naar: '2027-02-08' }], tijd: '19:30' })), 'begintijd 20.00 → 19.30 · 1 feb → 8 feb');
  assert.equal(verschilBeermonday(a, met({ actief: false })), 'van de site gehaald');
  assert.equal(verschilBeermonday(a, a), '');
});
