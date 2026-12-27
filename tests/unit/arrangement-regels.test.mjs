import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GONDEL_ID, periodeTekst, kopDelen, arrNaarOpslag, controleerArr, restjes, arrNaarSite, samenvoegen, uitBestand, verschilArr } from '../../js/lib/arrangement-regels.js';

const bestand = JSON.parse(fs.readFileSync(new URL('../../data/arrangementen.json', import.meta.url), 'utf8')).items;
const uit = (id) => { const { id: _, ...d } = uitBestand(bestand.find((a) => a.id === id)); return d; };
const gondel = uit(GONDEL_ID);
const kerst = uit('kerstmenu-2026');
const basis = { titel: 'Aspergemenu', kort: 'Drie gangen met asperges.', tot: '2027-06-20', menus: [{ titel: 'Aspergemenu', prijs: 44.5, gangen: [['Voorgerecht', 'Aspergesoep', '']] }] };

test('teksten: laatste dag en de kop in twee delen', () => {
  assert.equal(periodeTekst('2027-01-21'), 'Tot en met 21 januari 2027');
  assert.equal(periodeTekst(''), '');
  assert.deepEqual(kopDelen('Borrelen of dineren in een gondel'), ['Borrelen of dineren', 'in een gondel']);
  assert.deepEqual(kopDelen('Aspergemenu'), ['Aspergemenu', '']);
});

test('alles uit data/arrangementen.json klopt met de regels en blijft gelijk bij opnieuw opslaan', () => {
  for (const a of bestand) {
    const { id, ...d } = uitBestand(a);
    assert.deepEqual(controleerArr(d, { gondel: id === GONDEL_ID }).fouten, {}, id);
    assert.deepEqual(arrNaarOpslag(d), d, id);
    assert.ok(arrNaarSite(id, d), id);
  }
});

test('opslag: lege regels en lege menu’s vallen weg', () => {
  const d = arrNaarOpslag({ ...basis, tekst: ' Eerste  alinea. \n\n\n\nTweede. ', menus: [...basis.menus, { titel: '', prijs: null, gangen: [['', '', '']] }], feiten: [['', ''], ['Aanvang', ' 18.00 uur ']], reserveren: { guestplanService: ' 4MgTmJ4 ', diensten: [{ label: '', service: '' }] } });
  assert.equal(d.tekst, 'Eerste alinea.\n\nTweede.');
  assert.equal(d.menus.length, 1);
  assert.deepEqual(d.feiten, [['Aanvang', '18.00 uur']]);
  assert.deepEqual(d.reserveren, { via: 'guestplan', guestplanService: '4MgTmJ4' });
  assert.ok(!('uitgelicht' in d) && !('uitverkocht' in d));
});

test('controle: gewone arrangementen', () => {
  const f = (x) => controleerArr(arrNaarOpslag({ ...basis, ...x }), { vandaag: '2026-12-24' });
  assert.deepEqual(f({}), { fouten: {}, waarschuwingen: [] });
  assert.deepEqual(Object.keys(f({ titel: '', kort: '' }).fouten), ['titel', 'kort']);
  assert.ok(f({ menus: [{ titel: 'Menu', prijs: NaN, gangen: [['', 'Soep', '']] }] }).fouten['menu-0-prijs']);
  assert.match(f({ menus: [{ titel: 'Menu', gangen: [] }] }).fouten['menu-0-gangen'], /minstens één gang/);
  assert.match(f({ menus: [{ titel: 'Menu', gangen: [['Dessert', '', 'met ijs']] }] }).fouten['menu-0-gangen'], /naam van het gerecht/);
  assert.ok(f({ feiten: [['Aanvang', '']] }).fouten.feiten);
  assert.ok(f({ reserveren: { guestplanService: 'https://guestplan' } }).fouten.guestplanService);
  assert.equal(f({ reserveren: { guestplanService: 'ab', diensten: [{ label: 'Avond', service: '4MgTmJ4' }] } }).fouten.guestplanService, undefined, 'naast eigen knoppen telt de losse code niet');
  assert.ok(f({ reserveren: { diensten: [{ label: 'Avond', service: '' }] } }).fouten.diensten);
  assert.ok(f({ uitgelicht: true }).fouten.foto);
  assert.ok(f({ afbeelding: 'upload:x.jpg' }).fouten.foto);
  assert.match(f({ tot: '' }).waarschuwingen[0], /geen laatste dag/);
  assert.match(f({ tot: '2026-12-01' }).waarschuwingen[0], /al voorbij/);
});

test('controle: de gondels', () => {
  const f = (opties) => controleerArr({ ...gondel, opties }, { gondel: true }).fouten;
  const [a, b] = gondel.opties;
  assert.deepEqual(f([{ ...a, verborgen: true }, b]), {});
  assert.ok(f([{ ...a, verborgen: true }, { ...b, verborgen: true }]).opties);
  assert.ok(f([{ ...a, prijs: '' }, b])['optie-0-prijs']);
  assert.ok(f([a, { ...b, diensten: [] }])['optie-1-diensten']);
  assert.ok(controleerArr({ ...gondel, plank: { ...gondel.plank, prijs: '' } }, { gondel: true }).fouten['plank-prijs']);
});

test('oude prijs of datum die nog in de tekst staat, wordt gevonden', () => {
  const [a, b] = gondel.opties;
  const nieuw = { ...gondel, prijs: 'Vanaf € 60 per gondel', tot: '2027-02-14', opties: [{ ...a, prijs: '€ 60 voor de hele gondel' }, b] };
  const r = restjes(gondel, nieuw);
  assert.deepEqual(r.map((x) => x.oud), ['€ 50', '21 januari']);
  assert.ok(r[0].waar.includes('Korte tekst'));
  assert.deepEqual(restjes(gondel, gondel), []);
  assert.deepEqual(restjes(null, gondel), []);
  // Een ander bedrag dat er toevallig op lijkt (€ 500 of € 50,50) telt niet
  assert.deepEqual(restjes({ ...basis, prijs: '€ 50' }, { ...basis, prijs: '€ 60', kort: 'Voor € 500 of € 50,50.' }), []);
});

test('oude prijs: het overzicht en de keuze zelf worden met elkaar vergeleken, welke van de twee je ook aanpast', () => {
  const metPrijs = (i, prijs) => ({ ...gondel, opties: gondel.opties.map((o, n) => (n === i ? { ...o, prijs } : o)) });
  // Alleen de prijs in het blok Bites & Drinks aangepast: het overzicht noemt de oude nog
  const blok = restjes(gondel, metPrijs(0, '€ 60 voor de hele gondel'));
  assert.deepEqual(blok.map((r) => r.oud), ['€ 50']);
  assert.ok(blok[0].waar.includes('Prijs in het overzicht'));
  // Andersom: alleen het overzicht kreeg een nieuw bedrag, het blok nog niet
  const overzicht = restjes(gondel, { ...gondel, prijs: gondel.prijs.replace('€ 50', '€ 60') });
  assert.deepEqual(overzicht.map((r) => r.oud), ['€ 50']);
  assert.ok(overzicht[0].waar.includes(gondel.opties[0].titel));
  // Overal hetzelfde nieuwe bedrag: geen melding over de prijs
  const alles = JSON.parse(JSON.stringify(gondel).replaceAll('€ 50', '€ 60'));
  assert.deepEqual(restjes(gondel, alles), []);
  // Twee menu's met dezelfde prijs, waarvan er één duurder wordt: € 44,50 klopt nog, dus geen vals alarm
  const twee = { ...basis, prijs: 'Vanaf € 44,50 p.p.', menus: [basis.menus[0], { ...basis.menus[0], titel: 'Zalmmenu' }] };
  assert.deepEqual(restjes(twee, { ...twee, menus: [twee.menus[0], { ...twee.menus[1], prijs: 49.5 }] }), []);
});

test('gondels: pas als alle keuzes vol zijn, is het hele arrangement uitverkocht', () => {
  const metVol = (...vol) => samenvoegen(bestand, [arrNaarSite(GONDEL_ID, { ...gondel, opties: gondel.opties.map((o, i) => ({ ...o, uitverkocht: Boolean(vol[i]) })) })])[0];
  assert.equal(metVol(false, false).uitverkocht, undefined);
  assert.equal(metVol(true, false).uitverkocht, undefined);
  assert.equal(metVol(true, true).uitverkocht, true);
  // Een verborgen keuze telt niet mee: die ziet een gast niet
  const een = samenvoegen(bestand, [arrNaarSite(GONDEL_ID, { ...gondel, opties: gondel.opties.map((o, i) => (i ? { ...o, verborgen: true } : { ...o, uitverkocht: true })) })])[0];
  assert.equal(een.uitverkocht, true);
  // Een gewoon arrangement zonder keuzes blijft zoals het is
  assert.equal(samenvoegen(bestand, [arrNaarSite('kerstmenu-2026', kerst)])[0].uitverkocht, undefined);
});

test('naar de site: onbruikbaar wordt geweigerd, vormgeving van de gondels blijft uit het bestand', () => {
  assert.equal(arrNaarSite('Fout Adres', basis), null);
  assert.equal(arrNaarSite('../x', basis), null);
  assert.equal(arrNaarSite('asperges', { ...basis, titel: '' }), null);
  const samen = samenvoegen(bestand, [arrNaarSite('asperges-2027', { ...basis, afbeelding: 'x' }), arrNaarSite(GONDEL_ID, { ...gondel, titel: 'Eten in een gondel' }), arrNaarSite('kerstmenu-2026', kerst)]);
  assert.deepEqual(samen.map((a) => a.id), [GONDEL_ID, 'kerstmenu-2026', 'asperges-2027']);
  assert.equal(samen[0].titel, 'Eten in een gondel');
  assert.ok(samen[0].held && samen[0].afbeeldingen.length);
  assert.ok(!samen[0].kop, 'andere titel: de vaste tweedelige kop vervalt');
  assert.deepEqual(samen[2].afbeeldingen, ['x']);
  assert.ok(samenvoegen(bestand, [arrNaarSite(GONDEL_ID, gondel)])[0].kop);
});

test('logboek: leesbaar wat er is veranderd', () => {
  assert.equal(verschilArr(kerst, { ...kerst, uitverkocht: true }), 'uitverkocht');
  assert.equal(verschilArr(gondel, { ...gondel, opties: [{ ...gondel.opties[0], prijs: '€ 60' }, gondel.opties[1]] }), 'Bites & Drinks');
  assert.equal(verschilArr(kerst, { ...kerst, tot: '2026-12-27', prijs: '€ 90 p.p.' }), `prijs ${kerst.prijs} → € 90 p.p. · tot en met 27 december 2026`);
  assert.equal(verschilArr(kerst, kerst), '');
});
