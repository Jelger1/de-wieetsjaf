import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { feestdagenIn, feestdagVoorstellen, tijdenNaarOpslag, controleerTijden, tijdenNaarSite, dagenLos, verschilTijden, plusDagen } from '../../js/lib/tijden-regels.js';
import { komendeAfwijkingen, kopAfwijkend } from '../../js/modules/tijden.js';

// Zonder de interne notities (_let_op, _uitleg): die horen niet in de database
const nu = () => JSON.parse(fs.readFileSync('data/openingstijden.json', 'utf8'), function (k, v) { return k.startsWith('_') ? undefined : v; });
const met = (f) => { const d = tijdenNaarOpslag(nu()); f(d); return d; };

test('feestdagen: Pasen, carnaval, Hemelvaart, Pinksteren en Koningsdag', () => {
  const dag = (jaar, label) => feestdagenIn(jaar).find((f) => f.label === label).datum;
  assert.equal(dag(2026, '1e paasdag'), '2026-04-05');
  assert.equal(dag(2027, '1e paasdag'), '2027-03-28');
  assert.equal(dag(2028, '1e paasdag'), '2028-04-16');
  assert.equal(dag(2027, 'Carnavalsmaandag'), '2027-02-08');
  assert.equal(dag(2027, 'Hemelvaartsdag'), '2027-05-06');
  assert.equal(dag(2027, '1e pinksterdag'), '2027-05-16');
  assert.equal(dag(2027, 'Koningsdag'), '2027-04-27');
  assert.equal(dag(2031, 'Koningsdag'), '2031-04-26'); // 27 april 2031 is een zondag
});

test('voorstellen: alleen komende dagen die nog niet zijn ingevuld, ook binnen een periode', () => {
  const v = feestdagVoorstellen('2026-12-24', [{ datum: '2026-12-24' }, { datum: '2026-12-25', eind: '2026-12-26' }], 3);
  assert.deepEqual(v.map((f) => f.label), ['Oudejaarsdag', 'Nieuwjaarsdag', 'Carnavalszondag']);
  assert.equal(v[1].datum, '2027-01-01');
});

test('de huidige tijden overleven opslaan en publiceren ongewijzigd', () => {
  const d = nu();
  const site = tijdenNaarSite(tijdenNaarOpslag(d));
  assert.deepEqual(site.zaak, d.zaak);
  assert.deepEqual(site.keuken, d.keuken);
  assert.deepEqual(site.kaarten, d.kaarten);
  assert.deepEqual(site.afwijkend.map((a) => [a.datum, a.label, a.zaak]), d.afwijkend.map((a) => [a.datum, a.label, a.zaak]));
});

test('controle van de vaste week', () => {
  assert.deepEqual(controleerTijden(met(() => {})).fouten, {});
  assert.ok(controleerTijden(met((d) => { d.zaak.ma = ['12:00', null]; })).fouten['zaak-ma-tot'].includes('beide tijden'));
  assert.ok(controleerTijden(met((d) => { d.zaak.ma = ['23:00', '12:00']; })).fouten['zaak-ma-tot'].includes('vóór'));
  assert.deepEqual(controleerTijden(met((d) => { d.zaak.vr = ['10:00', '00:00']; })).fouten, {}); // middernacht mag
  assert.deepEqual(controleerTijden(met((d) => { d.zaak.vr = ['10:00', '02:00']; })).fouten, {}); // na middernacht ook
  assert.ok(controleerTijden(met((d) => { d.keuken.di = ['11:00', '23:30']; d.zaak.di = ['11:00', '23:00']; })).waarschuwingen[0].includes('dinsdag'));
  assert.ok(controleerTijden(met((d) => { for (const k of Object.keys(d.zaak)) d.zaak[k] = null; })).fouten['zaak-ma-tot'].includes('Alle dagen'));
  assert.ok(controleerTijden(met((d) => { d.kaarten.lunch = ['11:00', null]; })).fouten['kaarten-lunch-tot']);
});

test('controle van afwijkende dagen: naam, datum, dubbel, periode en sluittijd', () => {
  const f = (afwijkend) => controleerTijden(met((d) => { d.afwijkend = afwijkend; })).fouten;
  assert.deepEqual(Object.keys(f([{ datum: '', label: '', zaak: null }])).sort(), ['afwijkend-0-datum', 'afwijkend-0-label']);
  assert.ok(f([{ datum: '2027-04-27', label: 'Koningsdag', zaak: null }, { datum: '2027-04-27', label: 'Nog eens', zaak: null }])['afwijkend-1-datum'].includes('Koningsdag'));
  assert.ok(f([{ datum: '2027-02-07', eind: '2027-02-10', label: 'Carnaval', zaak: null }, { datum: '2027-02-08', label: 'Maandag', zaak: null }])['afwijkend-1-datum']);
  assert.ok(f([{ datum: '2027-02-07', eind: '2027-06-07', label: 'Vakantie', zaak: null }])['afwijkend-0-eind']);
  assert.ok(f([{ datum: '2027-04-27', label: 'Koningsdag', zaak: ['18:00', '12:00'] }])['afwijkend-0-tot']);
  assert.deepEqual(f([{ datum: '2027-01-01', label: 'Nieuwjaarsdag', zaak: ['17:00', null] }]), {}); // eindtijd onbekend mag
});

test('periode: losse dagen op de site, één regel in het blok; kop past zich aan', () => {
  const d = met((x) => { x.afwijkend = [{ datum: '2027-07-30', eind: '2027-08-02', label: 'Vakantie', zaak: null }]; });
  const los = tijdenNaarSite(d).afwijkend;
  assert.deepEqual(los.map((a) => a.datum), ['2027-07-30', '2027-07-31', '2027-08-01', '2027-08-02']);
  assert.ok(los.every((a) => !('eind' in a)));
  const straks = komendeAfwijkingen({ afwijkend: los }, '2027-07-20', 30);
  assert.equal(straks.length, 1);
  assert.equal(straks[0].eind, '2027-08-02');
  assert.equal(typeof kopAfwijkend(straks), 'string');
  assert.equal(dagenLos([{ datum: '2027-01-01', eind: '2099-01-01', label: 'x' }]).length <= 64, true); // nooit eindeloos
});

test('opslaan: op datum, voorbije dagen weg, lege en onbekende velden weg', () => {
  const d = tijdenNaarOpslag({ afwijkend: [
    { datum: '2027-04-27', eind: '2027-04-27', label: ' Koningsdag ', zaak: ['12:00', ''], keuken: ['', ''], toelichting: '', icoon: 'maan', link: { href: '/x/', tekst: 'oud veld' } },
    { datum: '2026-12-20', label: 'Voorbij', zaak: null },
    { datum: '2026-12-23', eind: '2026-12-26', label: 'Loopt nog', zaak: null },
  ] }, { vandaag: '2026-12-24' });
  assert.deepEqual(d.afwijkend, [
    { datum: '2026-12-23', eind: '2026-12-26', label: 'Loopt nog', zaak: null },
    { datum: '2027-04-27', label: 'Koningsdag', zaak: ['12:00', null] },
  ]);
});

test('foute gegevens komen nooit op de site', () => {
  assert.equal(tijdenNaarSite(null), null);
  assert.equal(tijdenNaarSite({ zaak: {} }), null);
  assert.equal(tijdenNaarSite(met((d) => { d.zaak.ma = ['12:00', null]; })), null);
});

test('wat is er veranderd', () => {
  const a = met(() => {});
  const v = (f) => verschilTijden(a, met(f));
  assert.equal(v((d) => { d.zaak.ma = null; d.keuken.ma = null; }), 'maandag');
  assert.equal(v((d) => { for (const k of Object.keys(d.zaak)) d.zaak[k] = ['09:00', '23:00']; }), 'vaste tijden');
  assert.equal(v((d) => { d.afwijkend.push({ datum: '2027-04-27', label: 'Koningsdag', zaak: null }); }), 'Koningsdag');
  assert.equal(v((d) => { d.kaarten.lunch = ['11:00', '16:00']; }), 'tijden op de menukaart');
  assert.equal(v(() => {}), '');
  assert.equal(plusDagen('2026-12-31', 1), '2027-01-01');
});
