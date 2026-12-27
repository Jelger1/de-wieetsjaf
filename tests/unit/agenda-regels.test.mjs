import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { maakDatumTekst, prijsWaardeUit, maakId, naarFormulier, naarOpslag, controleer, kopieWaarschuwingen, naarSite, nieuwItem, splitsNotitie, dagUitverkocht } from '../../js/lib/agenda-regels.js';
import { agendaRij, dagenTekst, evenementJsonLd, isBinnenlopen } from '../../src/templates/componenten.mjs';
import { passendeTitel } from '../../src/templates/layout.mjs';

test('datumregel: één dag, twee dagen, meerdere dagen, over maand- en jaargrens', () => {
  assert.equal(maakDatumTekst({ datum: '2027-03-06', tijd: '20:00' }), 'Zaterdag 6 maart 2027, aanvang 20.00 uur');
  assert.equal(maakDatumTekst({ datum: '2026-11-28', einddatum: '2026-11-29' }), 'Zaterdag 28 & zondag 29 november 2026');
  assert.equal(maakDatumTekst({ datum: '2026-11-26', einddatum: '2026-11-28', tijd: '16:00' }), 'Donderdag 26 t/m zaterdag 28 november 2026, aanvang 16.00 uur');
  assert.equal(maakDatumTekst({ datum: '2027-01-30', einddatum: '2027-02-01' }), 'Zaterdag 30 januari t/m maandag 1 februari 2027');
  assert.equal(maakDatumTekst({ datum: '2026-12-31', einddatum: '2027-01-01' }), 'Donderdag 31 december 2026 & vrijdag 1 januari 2027');
  assert.equal(maakDatumTekst({ datum: 'onzin' }), '');
});

test('prijs uit tekst', () => {
  assert.equal(prijsWaardeUit('€ 49,50 p.p.'), 49.5);
  assert.equal(prijsWaardeUit('€ 65 per persoon'), 65);
  assert.equal(prijsWaardeUit('Gratis'), 0);
  assert.equal(prijsWaardeUit('Vanaf € 79,50 p.p.'), null);
  assert.equal(prijsWaardeUit('€ 40,50 p.p. (3 gangen)'), 40.5);
  assert.equal(prijsWaardeUit('Vrije gift'), null);
  assert.equal(prijsWaardeUit(''), null);
});

test('paginanaam: met jaartal, zonder accenten, uniek', () => {
  assert.equal(maakId('Wine in Bloom', '2027-03-06'), 'wine-in-bloom-2027');
  assert.equal(maakId('Dé Wieëtsjaf Kerst & Oud', '2026-12-25'), 'de-wieetsjaf-kerst-en-oud-2026');
  assert.equal(maakId('Kerst 2026', '2026-12-25'), 'kerst-2026');
  assert.equal(maakId('Wine in Bloom', '2027-03-06', ['wine-in-bloom-2027']), 'wine-in-bloom-2027-2');
  assert.equal(maakId('!!', ''), 'evenement');
});

test('heen en terug: bestaande agenda blijft gelijk op de site', () => {
  const agenda = JSON.parse(fs.readFileSync(new URL('../../data/agenda.json', import.meta.url), 'utf8'));
  for (const e of agenda.evenementen) {
    const { id, bron, ...data } = e;
    const terug = naarOpslag(naarFormulier(data));
    // Begintijd staat voortaan ook in 'start' (beter voor Google); de datum blijft gelijk
    assert.equal(terug.start.slice(0, 10), data.start.slice(0, 10), `${id}: startdatum`);
    if (data.tijd) assert.ok(terug.start.endsWith(`T${data.tijd}`), `${id}: starttijd`);
    for (const k of ['titel', 'kort', 'prijs', 'afbeelding', 'reeks', 'link', 'uitverkocht', 'ondertitel']) {
      assert.deepEqual(terug[k] ?? null, data[k] ?? null, `${id}: ${k}`);
    }
    assert.equal(terug.datumTekst, data.datumTekst, `${id}: datumTekst`);
    assert.deepEqual(terug.reserveren.diensten, data.reserveren.diensten, `${id}: diensten`);
    assert.equal(terug.reserveren.guestplanService, data.reserveren.guestplanService, `${id}: guestplan`);
    assert.deepEqual(terug.feiten, data.feiten, `${id}: feiten`);
    assert.equal(terug.prijsWaarde ?? null, data.prijsWaarde ?? null, `${id}: prijsWaarde`);
  }
});

test('controle: verplichte velden en duidelijke meldingen', () => {
  const leeg = controleer(nieuwItem(), { vandaag: '2026-12-16' });
  assert.deepEqual(Object.keys(leeg.fouten).sort(), ['datum', 'kort', 'titel']);
  const f = { ...nieuwItem(), titel: 'Test', datum: '2026-12-20', einddatum: '2026-12-19', kort: 'Iets.', tijd: '25:00' };
  const c = controleer(f, { vandaag: '2026-12-16' });
  assert.match(c.fouten.einddatum, /vóór/);
  assert.match(c.fouten.tijd, /20:00/);
  const voorbij = controleer({ ...nieuwItem(), titel: 'T', datum: '2026-12-01', kort: 'K' }, { vandaag: '2026-12-16' });
  assert.equal(Object.keys(voorbij.fouten).length, 0);
  assert.match(voorbij.waarschuwingen[0], /voorbij/);
  const code = controleer({ ...nieuwItem(), titel: 'T', datum: '2026-12-20', kort: 'K', reserveren: { guestplanService: 'ab' } });
  assert.ok(code.fouten.guestplanService);
  const upload = controleer({ ...nieuwItem(), titel: 'T', datum: '2026-12-20', kort: 'K', afbeelding: 'upload:agenda/x' });
  assert.ok(upload.fouten.afbeeldingAlt);
});

test('naar de site: teamvelden (_notitie) gaan er nooit mee, onbruikbare items vallen af', () => {
  const opslag = naarOpslag({ ...nieuwItem(), titel: 'Proeverij', datum: '2027-02-12', tijd: '20:00', kort: 'Bier proeven.', _notitie: 'Alleen voor ons' });
  assert.equal(opslag._notitie, 'Alleen voor ons');
  const site = naarSite('proeverij-2027', opslag);
  assert.equal(site._notitie, undefined);
  assert.equal(site.start, '2027-02-12T20:00');
  assert.equal(site.datumTekst, 'Vrijdag 12 februari 2027, aanvang 20.00 uur');
  assert.equal(naarSite('Fout ID', opslag), null);
  const { data, notitie } = splitsNotitie(opslag);
  assert.equal(notitie, 'Alleen voor ons');
  assert.equal(JSON.stringify(data).includes('Alleen voor ons'), false, 'notitie niet in de openbare data');
  assert.equal(naarSite('zonder-datum', { titel: 'X', kort: 'Y' }), null);
});

test('controle: extra reserveerknoppen en eigen lijstje', () => {
  const basis = { ...nieuwItem(), titel: 'T', datum: '2027-01-20', kort: 'K' };
  assert.deepEqual(controleer(basis).fouten, {});
  const zonderCode = controleer({ ...basis, reserveren: { diensten: [{ label: 'Reserveer zaterdag', service: '' }] } });
  assert.match(zonderCode.fouten.diensten, /Guestplan-code/);
  const zonderTekst = controleer({ ...basis, reserveren: { diensten: [{ label: ' ', service: 'EqvgKbP' }] } });
  assert.match(zonderTekst.fouten.diensten, /tekst/);
  const goed = controleer({ ...basis, reserveren: { diensten: [{ label: 'Reserveer zaterdag', service: 'EqvgKbP' }, { label: '', service: '' }] } });
  assert.equal(goed.fouten.diensten, undefined);
  // Met eigen knoppen staat het losse codeveld er niet: een foutje daarin mag het opslaan dan niet tegenhouden
  assert.equal(controleer({ ...basis, reserveren: { guestplanService: 'ab', diensten: [{ label: 'Reserveer zaterdag', service: 'EqvgKbP' }] } }).fouten.guestplanService, undefined);
  assert.ok(controleer({ ...basis, reserveren: { guestplanService: 'ab', diensten: [{ label: '', service: '' }] } }).fouten.guestplanService);
  assert.match(controleer({ ...basis, feiten: [['Wijnen', '']] }).fouten.feiten, /beide vakjes/);
  assert.equal(controleer({ ...basis, feiten: [['', ''], ['Wijnen', '6']] }).fouten.feiten, undefined);
});

test('één dag uitverkocht: de naam van die dag staat erbij, zonder het woord Reserveer', () => {
  assert.equal(dagUitverkocht({ label: 'Reserveer zaterdagavond' }), 'Zaterdagavond: uitverkocht');
  assert.equal(dagUitverkocht({ kort: 'zo 7 maart', label: 'Reserveer zondagmiddag' }), 'Zo 7 maart: uitverkocht');
  assert.equal(dagUitverkocht({ label: 'Reserveer' }), 'Reserveer: uitverkocht');
  assert.equal(dagUitverkocht({}), 'Uitverkocht');
  assert.equal(dagUitverkocht(), 'Uitverkocht');
});

test('agenda: is er nog één eigen reserveerknop over, dan opent die zijn eigen reservering', () => {
  const lees = (f) => JSON.parse(fs.readFileSync(new URL(`../../data/${f}.json`, import.meta.url), 'utf8'));
  const ctx = { site: lees('site'), integraties: lees('integraties'), basisUrl: 'https://voorbeeld.nl' };
  const e = { id: 'x', titel: 'Proefavond', kort: 'Proeven.', start: '2027-03-06T20:00', datumTekst: 'Zaterdag 6 maart 2027' };
  const code = (reserveren) => [...String(agendaRij(ctx, { ...e, reserveren: { verplicht: true, ...reserveren } })).matchAll(/data-service="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(code({ guestplanService: 'oudecode' }), ['oudecode']);
  assert.deepEqual(code({ guestplanService: 'oudecode', diensten: [{ label: 'Reserveer zaterdagavond', service: 'abcdefg' }] }), ['abcdefg']);
  assert.deepEqual(code({ diensten: [{ label: 'Reserveer zaterdagavond', service: 'abcdefg' }, { label: 'Reserveer zondagmiddag', service: 'hijklmn' }] }), ['abcdefg', 'hijklmn']);
  const over = String(agendaRij(ctx, { ...e, reserveren: { verplicht: true, diensten: [{ label: 'Reserveer zondagmiddag', service: 'hijklmn' }] } }));
  assert.match(over, />Reserveer zondagmiddag</, 'de eigen tekst staat op de knop, zodat je ziet welke dag nog kan');
});

test('losse dagen met elk een eigen knop: de tijd van de eerste dag staat niet in de datumregel', () => {
  const twee = [{ label: 'Reserveer zaterdagavond', service: 'EqvgKbP' }, { label: 'Reserveer zondagmiddag', service: '9CeSB8Z' }];
  const met = (diensten) => naarOpslag({ ...nieuwItem(), titel: 'High Wine', kort: 'K', datum: '2027-11-06', tijd: '20:00', einddatum: '2027-11-07', reserveren: { verplicht: true, diensten } });
  assert.equal(met(twee).datumTekst, 'Zaterdag 6 & zondag 7 november 2027');
  assert.equal(met(twee).start, '2027-11-06T20:00');
  assert.equal(met([]).datumTekst, 'Zaterdag 6 & zondag 7 november 2027, aanvang 20.00 uur');
  assert.equal(naarFormulier(met(twee)).datumTekst, undefined, 'de automatische regel telt niet als eigen tekst');
});

test('kopie: waarschuwt voor de oude datum in de tekst en voor de oude Guestplan-code', () => {
  const oud = { titel: 'Wine in Bloom', kort: 'Vijf wijnen.', start: '2027-03-06T20:00', eind: '2027-03-07T16:00', reserveren: { verplicht: true, guestplanService: 'abcdefg', diensten: [{ label: 'Reserveer zaterdagavond', service: 'EqvgKbP' }, { label: 'Reserveer zondagmiddag', service: '9CeSB8Z' }] } };
  const kopie = { ...naarFormulier(oud), datum: '2027-11-06', einddatum: '2027-11-07', feiten: [['Zaterdag 6 maart', 'Aanvang 20.00 uur'], ['Zondag 7 maart', 'Aanvang 12.00 uur']] };
  const w = kopieWaarschuwingen(oud, kopie);
  assert.equal(w.length, 2);
  assert.match(w[0], /nog 6 maart en 7 maart/);
  assert.match(w[1], /Guestplan-code is nog die van het vorige evenement/);
  // Alles aangepast: niets te melden. 16 maart is een andere dag dan 6 maart, en de losse code telt niet mee naast eigen knoppen
  assert.deepEqual(kopieWaarschuwingen(oud, { ...kopie, feiten: [['Zaterdag 6 november', 'Bestellen kan vanaf 16 maart']], reserveren: { verplicht: true, guestplanService: 'abcdefg', diensten: [{ label: 'Reserveer zaterdag', service: 'nieuwe1' }] } }), []);
  // Een jaar later op dezelfde dagen, en gewoon binnenlopen: de tekst klopt en er zijn geen codes
  assert.deepEqual(kopieWaarschuwingen(oud, { ...kopie, datum: '2028-03-06', einddatum: '2028-03-07', reserveren: { verplicht: false, guestplanService: 'abcdefg' } }), []);
  assert.deepEqual(kopieWaarschuwingen({ start: '2027-01-01' }, nieuwItem()), []);
});

test('van twee dagen terug naar één: geen eindtijd die vóór de begintijd ligt', () => {
  const f = naarFormulier({ titel: 'T', kort: 'K', start: '2027-03-06T20:00', eind: '2027-03-07T16:00' });
  assert.equal(naarOpslag(f).eind, '2027-03-07T16:00');
  assert.equal(naarOpslag({ ...f, einddatum: '' }).eind, undefined);
  assert.equal(naarOpslag({ ...f, einddatum: '', eindtijd: '23:30' }).eind, '2027-03-06T23:30');
});

test('voor Google: losse dagen zijn geen evenement dat de hele nacht doorgaat, en de brouwerij staat in de naam', () => {
  const ctx = { site: JSON.parse(fs.readFileSync(new URL('../../data/site.json', import.meta.url), 'utf8')), basisUrl: 'https://voorbeeld.nl' };
  const dag = { id: 'x', titel: 'Proefavond', kort: 'Proeven.', start: '2027-03-06T20:00', eind: '2027-03-07T16:00' };
  const keuze = { diensten: [{ label: 'Reserveer zaterdagavond', service: 'abcdefg' }, { label: 'Reserveer zondagmiddag', service: 'hijklmn' }] };
  const kies = evenementJsonLd(ctx, { ...dag, reserveren: keuze });
  assert.deepEqual([kies.startDate, kies.endDate], ['2027-03-06', '2027-03-07']);
  // Eén avond met twee tijden, of één evenement van twee dagen: daar kloppen de tijden wel
  const avond = evenementJsonLd(ctx, { ...dag, eind: '2027-03-06T23:30', reserveren: keuze });
  assert.deepEqual([avond.startDate, avond.endDate], ['2027-03-06T20:00:00+01:00', '2027-03-06T23:30:00+01:00']);
  assert.equal(evenementJsonLd(ctx, dag).endDate, '2027-03-07T16:00:00+01:00');
  assert.equal(evenementJsonLd(ctx, { ...dag, titel: 'Beermonday', brouwerij: 'REX' }).name, 'Beermonday: REX');
  assert.equal(evenementJsonLd(ctx, { ...dag, titel: 'Beermonday' }).name, 'Beermonday');
});

test('titel van een evenement noemt alle dagen, niet alleen de eerste', () => {
  assert.equal(dagenTekst({ start: '2027-03-06T20:00', eind: '2027-03-07T15:30' }), '6 en 7 maart 2027');
  assert.equal(dagenTekst({ start: '2026-12-25', eind: '2026-12-26' }), '25 en 26 december 2026');
  assert.equal(dagenTekst({ start: '2027-02-27', eind: '2027-03-01' }), '27 februari t/m 1 maart 2027');
  assert.equal(dagenTekst({ start: '2027-02-06T20:00', eind: '2027-02-07T01:00' }), 'zaterdag 6 februari'); // na middernacht: dezelfde avond
  assert.equal(dagenTekst({ start: '2027-02-06T20:00', eind: '2027-02-06T23:00' }), 'zaterdag 6 februari');
  assert.equal(dagenTekst({ start: '2027-02-06', eind: '2027-02-08', eindOnbekend: true }), 'zaterdag 6 februari');
  // Zoeken en delen (WhatsApp): de dag staat in de paginatitel zolang dat past
  assert.equal(passendeTitel('Live muziek met The Miners', 'vrijdag 1 januari'), 'Live muziek met The Miners · vrijdag 1 januari');
  assert.equal(passendeTitel('Live muziek met een heel erg lange bandnaam', 'vrijdag 1 januari'), 'Live muziek met een heel erg lange bandnaam');
});

test('gewoon binnenlopen: alleen als er echt niets te reserveren valt', () => {
  const uitBeheer = (reserveren) => naarOpslag({ ...nieuwItem(), titel: 'Live muziek', datum: '2027-01-01', kort: 'Kom langs.', reserveren });
  assert.equal(isBinnenlopen(uitBeheer({ verplicht: false })), true);
  assert.equal(isBinnenlopen(uitBeheer({ verplicht: true })), false);
  assert.equal(isBinnenlopen(uitBeheer({ verplicht: false, guestplanService: 'EqvgKbP' })), false, 'reserveren mag, dus de knop blijft');
  assert.equal(isBinnenlopen({ ...uitBeheer({ verplicht: false }), uitverkocht: true }), false);
});
