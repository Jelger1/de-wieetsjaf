import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { maakDatumTekst, prijsWaardeUit, maakId, naarFormulier, naarOpslag, controleer, restanten, verkeerdeDagen, naarSite, nieuwItem, splitsNotitie, dagUitverkocht } from '../../js/lib/agenda-regels.js';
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

const high = { titel: 'Wine in Bloom', kort: 'Vijf wijnen.', start: '2027-03-06T20:00', eind: '2027-03-07T16:00', reserveren: { verplicht: true, guestplanService: 'abcdefg', diensten: [{ label: 'Reserveer zaterdagavond', service: 'EqvgKbP' }, { label: 'Reserveer zondagmiddag', service: 'hijklmn' }] } };
const bron = { id: 'wine-in-bloom-2027', data: high };
const kopie = { ...naarFormulier(high), datum: '2027-11-06', einddatum: '2027-11-07', feiten: [['Zaterdag 6 maart', 'Aanvang 20.00 uur'], ['Zondag 7 maart', 'Aanvang 12.00 uur']] };
const schoon = { ...kopie, feiten: [['Zaterdag 6 november', 'Bestellen kan vanaf 16 maart']], reserveren: { verplicht: true, guestplanService: 'abcdefg', diensten: [{ label: 'Reserveer zaterdag', service: 'nieuwe1' }] } };

test('kopie: de oude datum in de tekst en de oude Guestplan-codes worden gemeld', () => {
  const w = restanten(kopie, { bron, anderen: [bron] });
  assert.deepEqual(w, [
    'In de tekst staat nog ‘6 maart’ en ‘7 maart’, bij: Eigen ‘in het kort’-lijstje. Klopt dat nog?',
    'De Guestplan-codes EqvgKbP en hijklmn zijn van ‘Wine in Bloom’ (6 maart 2027). Wie op de reserveerknop klikt, komt dus daar uit.',
  ]);
  // Alles aangepast: niets te melden. 16 maart is een andere dag dan 6 maart, en de losse code telt niet mee naast eigen knoppen
  assert.deepEqual(restanten(schoon, { bron, anderen: [bron] }), []);
  // Zijn die knoppen weg, dan telt de oude losse code weer wel: bij een kopie, en ook later als hij al op de site staat
  const zonderKnoppen = { ...schoon, reserveren: { verplicht: true, guestplanService: 'abcdefg', diensten: [] } };
  assert.match(restanten(zonderKnoppen, { bron, anderen: [bron] })[0], /^De Guestplan-code abcdefg is van ‘Wine in Bloom’/);
  assert.match(restanten(zonderKnoppen, { oud: naarOpslag(schoon), anderen: [bron], wasOpSite: true })[0], /^De Guestplan-code abcdefg is van/);
  // Een jaar later op dezelfde dagen, en gewoon binnenlopen: de datum klopt en er zijn geen codes. Alleen de weekdag is anders
  assert.deepEqual(restanten({ ...kopie, datum: '2028-03-06', einddatum: '2028-03-07', reserveren: { verplicht: false, guestplanService: 'abcdefg' } }, { bron }), [
    'In de tekst staat ‘zaterdag 6 maart’, maar 6 maart 2028 is een maandag.',
    'In de tekst staat ‘zondag 7 maart’, maar 7 maart 2028 is een dinsdag.',
  ]);
  // Zonder begindatum of met een kapotte rij erbij: opslaan mag er nooit op vastlopen
  assert.deepEqual(restanten(nieuwItem(), { bron: { data: { titel: 'X' } }, anderen: [{ data: {} }] }), []);
});

test('eerst als concept bewaard: de vraag over de code komt pas als hij online gaat, en dan ook zonder dat we de bron nog weten', () => {
  assert.deepEqual(restanten(kopie, { bron, anderen: [bron], opSite: false }), ['In de tekst staat nog ‘6 maart’ en ‘7 maart’, bij: Eigen ‘in het kort’-lijstje. Klopt dat nog?']);
  const concept = { oud: naarOpslag(kopie), anderen: [bron] };
  assert.equal(restanten(kopie, { ...concept, opSite: false }).length, 0);
  assert.equal(restanten(kopie, concept).length, 2);
  // Ook met een nieuwe titel en nieuwe codes: de korte tekst is nog dezelfde
  const andereNaam = { ...kopie, titel: 'Autumn High Wine', reserveren: schoon.reserveren };
  assert.match(restanten(andereNaam, concept).join(), /nog ‘6 maart’ en ‘7 maart’/);
  // Zelfs aan de losse code die nog achter de eigen knoppen zit, herken je de kopie. Een evenement dat er niet op lijkt telt niet mee, en een latere editie ook niet
  const anders = { ...andereNaam, kort: 'Iets heel anders.' };
  assert.equal(restanten(anders, concept).length, 1);
  assert.deepEqual(restanten({ ...anders, reserveren: { verplicht: true, diensten: schoon.reserveren.diensten } }, concept), []);
  assert.deepEqual(restanten({ ...schoon, datum: '2027-02-06', einddatum: '', feiten: [], kort: 'Eerste keer. De volgende is op 6 maart.' }, { anderen: [bron] }), []);
  // Staat hij al online en verandert er niets aan de datum of de code, dan is er niets te vragen
  assert.deepEqual(restanten(kopie, { ...concept, wasOpSite: true }), []);
});

test('kopie voor volgend jaar: het oude jaar in de tekst, de link naar de oude pagina en de verkeerde weekdag', () => {
  const kerst = { titel: 'Kerst 2026', kort: 'Zes gangen.', omschrijving: 'Schuif aan voor het kerstmenu 2026 op vrijdag 25 & zaterdag 26 december.', start: '2026-12-25T18:00', eind: '2026-12-26', link: '/arrangementen/kerstmenu-2026/', reserveren: { verplicht: true, guestplanService: '4MgTmJ4' } };
  const f = { ...naarFormulier(kerst), titel: 'Kerst 2027', datum: '2027-12-25', einddatum: '2027-12-26', reserveren: { verplicht: true, guestplanService: 'nieuwe1' } };
  const verwacht = [
    'In de tekst staat nog ‘2026’, bij: Uitgebreide tekst. Klopt dat nog?',
    'In de tekst staat ‘vrijdag 25 december’, maar 25 december 2027 is een zaterdag.',
    'In de tekst staat ‘zaterdag 26 december’, maar 26 december 2027 is een zondag.',
    'De extra knop gaat nog naar een pagina van 2026: /arrangementen/kerstmenu-2026/',
  ];
  assert.deepEqual(restanten(f, { bron: { data: kerst }, anderen: [{ data: kerst }] }), verwacht);
  assert.deepEqual(restanten(f, { anderen: [{ data: kerst }] }), verwacht, 'na het bewaren als concept: Kerst 2026 en Kerst 2027 horen bij elkaar');
  assert.deepEqual(restanten(naarFormulier(kerst)), []);
  // De weekdag: één keer vragen is genoeg, en nog één keer als hij op de site komt
  const later = { ...f, omschrijving: 'Schuif aan op vrijdag 25 december.' };
  const samen = { oud: naarOpslag(later) };
  assert.equal(restanten(later, { opSite: false }).length, 1);
  assert.equal(restanten({ ...later, prijs: '€ 80 p.p.' }, { ...samen, opSite: false }).length, 0);
  assert.equal(restanten(later, samen).length, 1);
  assert.equal(restanten({ ...later, prijs: '€ 80 p.p.' }, { ...samen, wasOpSite: true }).length, 0);
  assert.equal(restanten({ ...later, kort: 'Ook op zaterdag 26 december.' }, { ...samen, wasOpSite: true }).length, 1);
});

test('drie dagen achter elkaar: ook de middelste dag telt mee, bij het oude en het nieuwe evenement', () => {
  const drie = { titel: 'Volkstoneel', kort: 'Eten voor de voorstelling.', start: '2026-11-26T16:00', eind: '2026-11-28', omschrijving: 'Op 26, 27 en 28 november.' };
  const f = { ...naarFormulier(drie), datum: '2026-11-27', einddatum: '2026-11-29' };
  assert.deepEqual(restanten(f, { bron: { data: drie } }), ['In de tekst staat nog ‘26 november’, bij: Uitgebreide tekst. Klopt dat nog?']);
  assert.deepEqual(restanten({ ...f, datum: '2027-11-25', einddatum: '2027-11-27', omschrijving: 'Op 27 november is het vol.' }, { bron: { data: drie } }), []);
  assert.deepEqual(restanten({ ...f, datum: '2027-02-04', einddatum: '2027-02-06', omschrijving: 'Op 27 november is het vol.' }, { bron: { data: drie } }), ['In de tekst staat nog ‘27 november’, bij: Uitgebreide tekst. Klopt dat nog?']);
});

test('drie dagen of langer, een dag opgeschoven: de oude eerste of laatste dag valt dan in het midden', () => {
  const drie = { titel: 'Volkstoneel', kort: 'Vanaf 26 november: eten voor de voorstelling.', start: '2026-11-26T16:00', eind: '2026-11-28' };
  const f = { ...naarFormulier(drie), datum: '2027-11-25', einddatum: '2027-11-27' };
  const vraag = (d) => [`In de tekst staat nog ‘${d}’, bij: Korte tekst. Klopt dat nog?`];
  assert.deepEqual(restanten(f, { bron: { data: drie } }), vraag('26 november'));
  assert.deepEqual(restanten({ ...f, kort: 'Op 25, 26 en 27 november eten voor de voorstelling.' }, { bron: { data: drie } }), [], 'de nieuwe dagen staan er');
  assert.deepEqual(restanten({ ...f, datum: '2027-11-27', einddatum: '2027-11-29', kort: 'Tot en met 28 november.' }, { bron: { data: drie } }), vraag('28 november'));
  // Een hele zomer: ook dan telt de laatste dag
  const zomer = { titel: 'Zomerterras', kort: 'Tot en met 31 augustus.', start: '2027-06-01', eind: '2027-08-31' };
  assert.deepEqual(restanten({ ...naarFormulier(zomer), datum: '2028-06-01', einddatum: '2028-08-27' }, { bron: { data: zomer } }), vraag('31 augustus'));
  assert.deepEqual(restanten({ ...naarFormulier(zomer), datum: '2028-06-01', einddatum: '2028-08-31' }, { bron: { data: zomer } }), []);
});

test('een lege plek in een ander evenement houdt het opslaan niet tegen', () => {
  const kapot = { data: { titel: 'Oud', start: '2026-01-01', reserveren: { diensten: [null, { label: 'x', service: 'zzzzzz1' }] }, feiten: [null] } };
  const f = { ...naarFormulier(high), datum: '2027-11-06', einddatum: '2027-11-07', reserveren: { verplicht: true, diensten: [null, { label: 'Zaterdag', service: 'zzzzzz1' }] } };
  assert.match(restanten(f, { bron, anderen: [bron, kapot] }).join(' '), /De Guestplan-code zzzzzz1 is van ‘Oud’/);
});

test('een evenement naar een andere dag verzetten: staat de oude dag nog in de tekst, dan hoor je dat', () => {
  const data = { titel: 'Proefavond', kort: 'Proeven op zaterdag 6 maart.', start: '2027-03-06T20:00', reserveren: { verplicht: true, guestplanService: 'abcdefg' } };
  const samen = { oud: data, wasOpSite: true };
  assert.deepEqual(restanten(naarFormulier(data), samen), []);
  assert.deepEqual(restanten({ ...naarFormulier(data), datum: '2027-03-13' }, samen), ['In de tekst staat nog ‘6 maart’, bij: Korte tekst. Klopt dat nog?']);
});

test('twee dagen gekopieerd of verzet: de vraag of het aantal dagen klopt', () => {
  const vraag = (a, b) => [`Het aantal dagen is anders: eerst ${a}, nu ${b}. Klopt dat?`];
  const f = { ...naarFormulier(high), datum: '2027-11-06', reserveren: schoon.reserveren };
  assert.deepEqual(restanten(f, { bron, anderen: [bron] }), vraag(2, 1), 'kopie met alleen de eerste dag');
  assert.deepEqual(restanten({ ...f, einddatum: '2027-11-07' }, { bron, anderen: [bron] }), []);
  assert.deepEqual(restanten({ ...f, einddatum: '2027-11-08' }, { bron, anderen: [bron] }), [], 'zelf een laatste dag gekozen');
  const samen = { oud: high, wasOpSite: true };
  assert.deepEqual(restanten({ ...naarFormulier(high), datum: '2027-02-27', einddatum: '2027-03-01' }, samen), [], 'verzet, met een nieuwe laatste dag');
  assert.deepEqual(restanten({ ...naarFormulier(high), datum: '2027-02-27' }, samen), vraag(2, 9), 'vervroegd, en de laatste dag vergeten');
  assert.deepEqual(restanten({ ...naarFormulier(high), einddatum: '2027-03-08' }, samen), [], 'bewust een dag langer');
  assert.deepEqual(restanten({ ...nieuwItem(), titel: 'Wine in Bloom', datum: '2027-11-06', kort: 'Nieuw.' }, { anderen: [bron] }), [], 'geen kopie: niets te vergelijken');
});

test('het origineel krijgt geen vraag over zijn eigen kopie', () => {
  const origineel = { id: 'proefavond', aangemaakt_op: '2026-12-16T10:00:00Z', data: { titel: 'Proefavond', kort: 'Proeven.', start: '2027-03-06', reserveren: { verplicht: true, guestplanService: 'abcdefg' } } };
  const eigenKnoppen = { verplicht: true, guestplanService: 'abcdefg', diensten: [{ label: 'Reserveer', service: 'nieuwe1' }] }; // de oude code zit er nog achter
  const tweede = { id: 'proefavond-2', aangemaakt_op: '2026-12-27T15:00:00Z', data: { ...origineel.data, start: '2027-06-05', reserveren: eigenKnoppen } };
  const zet = (r) => [naarFormulier(r.data), { oud: r.data, sinds: r.aangemaakt_op }];
  const [f, stand] = zet(origineel);
  assert.deepEqual(restanten(f, { ...stand, anderen: [tweede] }), [], 'het origineel gaat weer online');
  // De kopie die online gaat met de code van het origineel, wel; en een code die je er net bij typt ook
  const [k, standK] = zet({ ...tweede, data: { ...tweede.data, reserveren: origineel.data.reserveren } });
  assert.deepEqual(restanten(k, { ...standK, anderen: [origineel] }), ['De Guestplan-code abcdefg is van ‘Proefavond’ (6 maart 2027). Wie op de reserveerknop klikt, komt dus daar uit.']);
  assert.match(restanten({ ...f, reserveren: { verplicht: true, guestplanService: 'nieuwe1' } }, { ...stand, wasOpSite: true, anderen: [tweede] }).join(), /nieuwe1 is van ‘Proefavond’ \(5 juni 2027\)/);
  // Staat de code op twee plekken, dan noemt de vraag de oudste: daar hoort hij thuis
  const derde = { ...nieuwItem(), titel: 'Iets anders', kort: 'Iets anders.', datum: '2027-09-04', reserveren: { verplicht: true, guestplanService: 'abcdefg' } };
  assert.match(restanten(derde, { anderen: [tweede, origineel] }).join(), /^De Guestplan-code abcdefg is van ‘Proefavond’ \(6 maart 2027\)/);
});

test('rond de jaarwisseling staat het oude jaar er soms terecht', () => {
  const nieuwjaar = { titel: 'Nieuwjaar', kort: 'Muziek.', start: '2027-01-01', reserveren: { verplicht: false } };
  const f = { ...naarFormulier(nieuwjaar), datum: '2028-01-01' };
  const met = (omschrijving) => restanten({ ...f, omschrijving }, { bron: { data: nieuwjaar } });
  assert.deepEqual(met('Op 31 december 2027 zijn we dicht.'), []);
  assert.match(met('Dat was me wat, in 2027.').join(), /nog ‘2027’, bij: Uitgebreide tekst/);
  assert.match(met('Vrijdag 1 januari 2027 om 18.00 uur.').join(), /nog ‘2027’/);
  // Een datum van vóór het oude evenement hoort daar ook bij
  const november = { titel: 'Proeverij', kort: 'Proeven.', start: '2026-11-28', omschrijving: 'Reserveren kan tot 20 november 2026.', reserveren: { verplicht: false } };
  assert.match(restanten({ ...naarFormulier(november), datum: '2027-03-06' }, { bron: { data: november } }).join(), /nog ‘2026’/);
});

test('weekdag bij een datum: het jaar dat erbij staat telt, en anders de dichtstbijzijnde datum', () => {
  assert.deepEqual(verkeerdeDagen('Zaterdagavond 6 of zondagmiddag 7 maart 2027', '2027-03-06'), []);
  assert.deepEqual(verkeerdeDagen('Zaterdagavond 6 of zaterdagmiddag 7 maart', '2027-03-06'), ['In de tekst staat ‘zaterdag 7 maart’, maar 7 maart 2027 is een zondag.']);
  assert.deepEqual(verkeerdeDagen('Reserveren kan tot en met vrijdag 18 december 2026, of vrijdag 18 december', '2027-01-01'), []);
  assert.deepEqual(verkeerdeDagen('Sinds vrijdag 26 juni 2015. Zaterdag 20.00 uur, zondag 12 tot 16 uur. Zaterdag 6 personen in maart.', '2027-03-06'), []);
  assert.deepEqual(verkeerdeDagen('zondag 31 februari', '2027-03-06'), [], 'een dag die niet bestaat');
  assert.deepEqual(verkeerdeDagen('vrijdag 25 december', ''), []);
  // Twee weekdagen naast elkaar: welke dag bij welk getal hoort, is niet te zeggen. En een lijstje onder elkaar is geen datum
  for (const t of ['Zaterdag en zondag 28 en 29 november', 'Vrijdag- en zaterdagavond 27 en 28 november', 'Donderdag t/m zaterdag 26 t/m 28 november', 'Donderdag, vrijdag en zaterdag 26, 27 en 28 november', 'Open van woensdag t/m zondag\n28 november: feest', 'Zondag\n28 november', 'Zondagmenu 28 november ook op zaterdag']) {
    assert.deepEqual(verkeerdeDagen(t, '2026-11-28'), [], t);
  }
  assert.equal(verkeerdeDagen('Zaterdag 28 en zaterdag 29 november', '2026-11-28').length, 1);
  assert.deepEqual(verkeerdeDagen('Donderdag 31 en vrijdag 1 januari', '2026-12-31'), []);
  // Ver weg en zonder jaar: het kan ook dit jaar zijn. Vlak bij het evenement niet
  assert.deepEqual(verkeerdeDagen('De volgende is op zaterdag 9 oktober.', '2027-03-06'), []);
  assert.equal(verkeerdeDagen('Reserveren kan tot vrijdag 18 december.', '2027-12-25').length, 1);
  assert.deepEqual(verkeerdeDagen('vrijdag 25 december', '2027-12-25', ['25 december']), [], 'daar is al iets over gezegd');
});

test('de evenementen die er nu staan, geven geen vals alarm', () => {
  const nu = JSON.parse(fs.readFileSync(new URL('../../data/agenda.json', import.meta.url), 'utf8')).evenementen.map((data) => ({ id: data.id, data }));
  for (const r of nu) {
    const f = naarFormulier(r.data);
    assert.deepEqual(verkeerdeDagen([f.titel, f.kort, f.omschrijving, r.data.datumTekst, ...(f.feiten || []).flat()].join(' | '), f.datum), [], r.id);
    assert.deepEqual(restanten(f, { oud: r.data, anderen: nu.filter((x) => x !== r), wasOpSite: true }), [], r.id);
    assert.deepEqual(restanten(f, { oud: r.data, anderen: nu.filter((x) => x !== r) }), [], `${r.id} gaat online`);
  }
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
