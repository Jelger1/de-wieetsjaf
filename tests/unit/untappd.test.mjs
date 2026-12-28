// De bierkaart: van Untappd naar onze server (api/lib/untappd.mjs, functions/api/bierkaart.js) en van daar naar de pagina
// (js/lib/bier-regels.js, js/lib/bier-html.js). Untappd wordt hier altijd nagebootst.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root } from '../../src/lib/html.mjs';
import { bierkaart, antwoordVoor, isIngesteld, leesConfig } from '../../api/lib/untappd.mjs';
import { menuUitUntappd, controleerBierkaart, bierenVoorSite, afdrukVan, dag, stijlNaam, maatNaam, plaatsNaam, abvTekst } from '../../js/lib/bier-regels.js';
import { tapRijen, fridgeGroepen, groepId } from '../../js/lib/bier-html.js';

const ENV = { UNTAPPD_API_EMAIL: 'a@voorbeeld.nl', UNTAPPD_API_TOKEN: 'GEHEIM-TOKEN', UNTAPPD_LOCATION_ID: '22030' };
const bier = (id, name, extra = {}) => ({ untappd_id: id, name, brewery: 'Brouwerij Test', brewery_location: 'Heerlen, Limburg', brewery_country: 'Netherlands', style: 'IPA - New England / Hazy', abv: '6.5', created_at: '2026-01-10T12:00:00Z', containers: [], ...extra });
const TAP = { id: 1, name: 'Tap bieren', updated_at: '2026-12-28T13:00:00Z', sections: [{ name: 'Tap', items: [
  bier(11, 'Tweede', { tap_number: '10' }), bier(12, 'Eerste', { tap_number: '2', created_at: '2026-12-27T12:00:00Z' }),
  bier(13, 'Pils', { tap_number: '12' }), bier(13, 'Pils', { tap_number: '13' }), bier(14, 'Vierde', { tap_number: '3' }),
] }] };
const FRIDGE = { id: 2, name: 'Fridge', updated_at: '2026-12-18T13:00:00Z', sections: [
  { name: 'Ipa', items: [bier(21, 'Zomer', { containers: [{ price: '7.5', currency: 'EUR', container_size: { name: '330ml Can' } }] }), bier(22, 'Aap')] },
  { name: 'Leeg', items: [] }, { name: 'Alleen voor ons', public: false, items: [bier(23, 'Geheim')] },
] };
const LIJST = [{ id: 1, updated_at: 'a', position: 1 }, { id: 2, updated_at: 'b', position: 0 }, { id: 3, updated_at: 'c', position: 2, draft: true }, { id: 4, updated_at: 'd', position: 3, unpublished: true }];

/** Bootst Untappd na; geeft terug welke adressen er opgevraagd zijn */
function nepUntappd(t, { lijst = LIJST, fout = null, leeg = [] } = {}) {
  const gevraagd = [];
  t.mock.method(globalThis, 'fetch', async (url, opties) => {
    gevraagd.push(String(url).replace('https://business.untappd.com/api/v1/', '').replace(/&source_name=.*/, ''));
    assert.equal(opties.headers.Authorization, `Basic ${btoa('a@voorbeeld.nl:GEHEIM-TOKEN')}`);
    if (fout) return new Response('nee', { status: fout });
    if (String(url).includes('/locations/')) return Response.json({ menus: lijst });
    const menu = String(url).includes('/menus/1?') ? TAP : FRIDGE;
    return Response.json({ menu: leeg.includes(menu.id) ? { ...menu, sections: [] } : menu });
  });
  return gevraagd;
}
const geheugen = () => { const m = new Map(); return { lees: async (k) => m.get(k) ?? null, schrijf: async (k, tekst) => { m.set(k, tekst); } }; };

test('Untappd: alleen wat gepubliceerd is, op volgorde, en de sleutel komt nooit mee naar buiten', async (t) => {
  const gevraagd = nepUntappd(t);
  const uit = await bierkaart({ env: ENV });
  assert.equal(uit.status, 'ok');
  assert.deepEqual(gevraagd, ['locations/22030/menus', 'menus/2?full=true', 'menus/1?full=true'], 'een concept of een menu dat niet openbaar is, halen we niet eens op');
  assert.deepEqual(uit.menus.map((m) => m.naam), ['Fridge', 'Tap bieren']);
  assert.doesNotMatch(JSON.stringify(uit), /GEHEIM|voorbeeld\.nl|Alleen voor ons|Leeg/);
  assert.equal(uit.afdruk, afdrukVan(uit.menus));
});

test('Untappd: is er niets veranderd, dan halen we de bieren niet opnieuw op; anders meteen alleen het menu dat veranderd is', async (t) => {
  const lijst = structuredClone(LIJST);
  const gevraagd = nepUntappd(t, { lijst });
  const bewaar = geheugen(); const nu = Date.now();
  const eerst = await bierkaart({ env: ENV, bewaar, nu });
  assert.deepEqual(await bierkaart({ env: ENV, bewaar, nu }), eerst);
  assert.equal(gevraagd.length, 4, 'de tweede keer alleen de korte vraag');
  lijst[0].updated_at = 'later';
  await bierkaart({ env: ENV, bewaar });
  assert.deepEqual(gevraagd.slice(4), ['locations/22030/menus', 'menus/1?full=true'], 'wisselt er iets op de tap, dan blijft de grote fridge liggen');
});

test('Untappd: staat er iets kapots in wat we bewaard hebben, dan halen we het gewoon opnieuw op', async (t) => {
  nepUntappd(t);
  for (const lees of [async () => '{half', async () => null, async () => { throw new Error('stuk'); }]) {
    const uit = await bierkaart({ env: ENV, bewaar: { lees, schrijf: async () => { throw new Error('vol'); } } });
    assert.deepEqual([uit.status, uit.menus.length], ['ok', 2]);
  }
});

test('Untappd: komt een menu ineens leeg terug, dan onthouden we dat maar een minuut', async (t) => {
  nepUntappd(t, { leeg: [2] });
  const seconden = {};
  const uit = await bierkaart({ env: ENV, bewaar: { lees: async () => null, schrijf: async (k, _tekst, s) => { seconden[k.split('-')[1]] = s; } } });
  assert.deepEqual(uit.menus.map((m) => m.naam), ['Tap bieren']);
  assert.equal(seconden[2], 60);
  assert.ok(seconden[1] > 600);
});

test('de datum van een bier is die in Kerkrade, ook rond middernacht en bij zomertijd', () => {
  const zo = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' });
  for (const t of ['2026-12-28T22:59:59Z', '2026-12-28T23:00:00Z', '2027-03-28T00:59:00Z', '2027-03-28T01:00:00Z', '2027-06-30T21:59:00Z', '2027-06-30T22:00:00Z', '2027-10-31T00:30:00Z', '2027-10-31T23:00:00Z', '2027-12-31T23:30:00Z']) assert.equal(dag(t), zo.format(new Date(t)), t);
  for (const t of [null, undefined, '', 'gisteren']) assert.equal(dag(t), '');
});

test('Untappd: zonder instellingen of bij een storing een nette melding zonder details', async (t) => {
  assert.deepEqual(await bierkaart({ env: {} }), { status: 'niet-ingesteld' });
  assert.equal(isIngesteld(leesConfig({ ...ENV, UNTAPPD_LOCATION_ID: 'abc' })), false);
  nepUntappd(t, { fout: 401 });
  assert.deepEqual(await bierkaart({ env: ENV }), { status: 'fout', reden: 'geen toegang' });
  t.mock.restoreAll();
  nepUntappd(t, { fout: 500 });
  assert.deepEqual(await bierkaart({ env: ENV }), { status: 'fout', reden: 'storing' });
  t.mock.restoreAll();
  t.mock.method(globalThis, 'fetch', async () => Response.json({ menus: [] }));
  assert.deepEqual(await bierkaart({ env: ENV }), { status: 'leeg' });
});

test('/api/bierkaart: hoeveel mensen er ook kijken, hooguit één vraag per minuut naar Untappd', async (t) => {
  const gevraagd = nepUntappd(t);
  const { onRequestGet, onRequest } = await import('../../functions/api/bierkaart.js');
  const vraag = (q = '') => onRequestGet({ env: ENV, request: new Request(`https://www.wieetsjaf.nl/api/bierkaart${q}`) });
  const r = await vraag();
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  const alles = await r.json();
  assert.ok(controleerBierkaart(alles), 'de lijst komt door dezelfde controle als op de pagina');
  assert.deepEqual(await (await vraag(`?heb=${alles.afdruk}`)).json(), { status: 'ok', afdruk: alles.afdruk, zelfde: true }, 'heb je hem al, dan sturen we hem niet nog eens');
  assert.equal((await (await vraag('?heb=oud')).json()).menus.length, 2);
  assert.equal(gevraagd.length, 3);
  assert.equal(onRequest().status, 405);
  assert.deepEqual(antwoordVoor({ status: 'fout' }, 'x'), { status: 'fout' });
});

test('een bier uit Untappd: zonder html, met een echte prijs, en zonder 0% als het percentage niet is ingevuld', () => {
  const m = menuUitUntappd({ menu: { name: 'x', sections: [{ name: 'A', description: '75cl <b>flessen</b>', items: [
    bier(1, 'Los <script>alert(1)</script>bier', { abv: '0.0', brewery: '서울브루어리ㅣSEOUL BREWERY', containers: [{ price: '4.5', currency: 'EUR', container_size: { name: '250ml Bottle' } }, { price: '9', currency: 'USD' }, { price: '0' }] }),
    bier(2, 'Niet tonen', { hidden: true }), bier(null, 'Põhjala Öö'), { name: '  ' },
  ] }] } });
  const [g] = m.groepen;
  assert.equal(g.uitleg, '75cl flessen');
  assert.deepEqual(g.bieren.map((b) => b.naam), ['Los alert(1) bier', 'Põhjala Öö']);
  assert.deepEqual(g.bieren[0].prijzen, [{ maat: '250ml Bottle', prijs: 4.5 }]);
  assert.equal(g.bieren[0].abv, undefined);
  assert.equal(g.bieren[0].brouwerij, 'SEOUL BREWERY', 'ons lettertype heeft alleen Latijnse letters');
  assert.throws(() => menuUitUntappd({ error: 'x' }));
});

test('0% in het menu: dan het percentage dat Untappd zelf kent. Zoeken op fles en nieuw werkt, en zonder prijs staat dat er ook', () => {
  const fles = { containers: [{ price: '8.05', currency: 'EUR', container_size: { name: '330ml Bottle' } }] };
  const menu = menuUitUntappd({ menu: { name: 'Fridge', sections: [{ name: 'Ipa', items: [
    bier(31, 'Dipa', { abv: '0.0', original_abv: '8.5', ...fles }), bier(32, 'Onbekend', { abv: '0.0', original_abv: '0.0', containers: [] }),
    bier(33, 'Vers', { created_at: '2026-12-27T12:00:00Z', ...fles }),
  ] }] } });
  assert.deepEqual(menu.groepen[0].bieren.map((b) => b.abv).slice(0, 2), [8.5, undefined]);
  const { fridge } = bierenVoorSite({ menus: [menuUitUntappd({ menu: TAP }), menu] }, { vandaag: '2026-12-28' });
  const [dipa, onbekend, vers] = fridgeGroepen(fridge.groepen).split('<li ').slice(1);
  assert.match(dipa, /8,5%/);
  assert.match(dipa, /data-zoek="[^"]*fles/);
  assert.match(onbekend, /Vraag de prijs/);
  assert.doesNotMatch(dipa, /Vraag de prijs|data-zoek="[^"]*nieuw/);
  assert.match(vers, /data-zoek="[^"]*nieuw/);
});

test('klopt de lijst niet of is er een helft weg, dan gebruiken we hem niet', () => {
  const goed = { opgehaald: 'x', menus: [TAP, FRIDGE].map(menuUitUntappd) };
  assert.equal(controleerBierkaart(goed).afdruk, afdrukVan(goed.menus));
  for (const [wat, d] of Object.entries({ niets: null, leeg: { menus: [] }, 'alleen de tap': { menus: goed.menus.slice(0, 1) }, 'alleen de fridge': { menus: goed.menus.slice(1) }, 'verkeerde vorm': { menus: [{}] }, 'prijs als tekst': { menus: [goed.menus[0], { groepen: [{ naam: 'x', bieren: [{ naam: 'y', prijzen: [{ prijs: '7' }] }] }] }] } })) {
    assert.equal(controleerBierkaart(d), null, wat);
  }
});

test('op de site: tap op nummer, hetzelfde bier op twee kranen één keer, de fridge op alfabet', () => {
  const s = bierenVoorSite({ menus: [TAP, FRIDGE].map(menuUitUntappd) }, { vandaag: '2026-12-28' });
  assert.deepEqual(s.tap.bieren.map((b) => [b.naam, b.taps.join('+'), b.nieuw]), [['Eerste', '2', true], ['Vierde', '3', false], ['Tweede', '10', false], ['Pils', '12+13', false]]);
  assert.equal(s.tap.aantal, 5, 'vijf kranen, vier bieren');
  assert.equal(s.tap.bijgewerkt, '2026-12-28');
  assert.deepEqual(s.fridge.groepen.map((g) => [g.naam, g.bieren.map((b) => b.naam)]), [['IPA', ['Aap', 'Zomer']]]);
  assert.deepEqual(s.fridge.groepen[0].bieren[1].prijzen, [{ label: 'blik 33 cl', prijs: 7.5 }]);
  // Zet iemand alles opnieuw in Untappd, dan is niet ineens de hele kaart 'nieuw'
  const alles = bierenVoorSite({ menus: [TAP, FRIDGE].map(menuUitUntappd) }, { vandaag: '2026-01-12' });
  assert.ok(alles.tap.bieren.every((b) => !b.nieuw));
});

test('één tapnummer bij een fles maakt van de fridge nog geen tap', () => {
  const vergist = structuredClone(FRIDGE); vergist.sections[0].items[0].tap_number = '4';
  const uit = bierenVoorSite({ menus: [menuUitUntappd({ menu: TAP }), menuUitUntappd({ menu: vergist })] }, { vandaag: '2026-12-28' });
  assert.deepEqual([uit.tap.bieren.length, uit.fridge.aantal], [4, 2]);
});

test('ons eigen bier: overal hetzelfde percentage, ook als Untappd iets anders zegt', () => {
  const tap = menuUitUntappd({ name: 'Tap', sections: [{ name: 'T', items: [bier(1, 'Sanctus Fusion', { tap_number: '5', abv: '7.4', brewery: 'Brouwerij Rolduc', brewery_location: 'Alsdorf', brewery_country: 'Germany' })] }] });
  const [b] = bierenVoorSite({ menus: [tap] }, { vandaag: '2026-12-28' }).tap.bieren;
  assert.deepEqual([b.huis, b.abv, b.stijl], [true, '7,5%', 'IPA']);
  assert.match(b.brouwerij, /Kerkrade/);
});

test('stijl, maat, plaats en percentage zoals je het aan de bar zegt', () => {
  for (const [van, naar] of [['IPA - Imperial / Double New England / Hazy', 'Hazy double IPA'], ['IPA - Other', 'IPA'], ['Belgian Strong Golden Ale', 'Sterk blond'], ['Porter - Baltic', 'Baltic porter'], ['Cider - Other Fruit', 'Cider'], ['Other', ''], ['Freeze-Distilled Beer', ''], ['', '']]) assert.equal(stijlNaam(van), naar, van);
  for (const [van, naar] of [['330ml Bottle', 'fles 33 cl'], ['440ml Can', 'blik 44 cl'], ['375ml Bottle', 'fles 37,5 cl'], ['1L Draft', '100 cl'], ['Proeverij', 'Proeverij']]) assert.equal(maatNaam(van), naar, van);
  assert.equal(plaatsNaam({ plaats: 'Haarlem, Noord-Holland', land: 'Netherlands' }), 'Haarlem');
  assert.equal(plaatsNaam({ plaats: 'Bruxelles, Région', land: 'Belgium' }), 'Brussel, België');
  assert.equal(abvTekst(8.5), '8,5%');
});

test('de regels op de pagina: tekst van buiten wordt nooit html, en een etiket alleen als we het hebben', () => {
  const kwaad = { id: 7, naam: '<img src=x onerror=alert(1)>', brouwerij: '"><b>', zoek: '"', taps: ['1'], stijl: 'IPA' };
  assert.doesNotMatch(tapRijen([kwaad]), /<img|<b>/);
  assert.match(tapRijen([kwaad], new Set(['7'])), /src="\/assets\/bier\/7\.jpg"/);
  const groepen = [{ naam: 'Kriek & <i>Fruit</i>', uitleg: '', bieren: [kwaad] }, { naam: 'IPA', uitleg: '', bieren: [kwaad] }];
  assert.doesNotMatch(fridgeGroepen(groepen), /<img|<i>|undefined/);
  assert.equal((fridgeGroepen(groepen).match(/ open>/g) || []).length, 1, 'alleen de eerste staat open');
  assert.match(fridgeGroepen(groepen, new Set(['g-ipa'])), /id="g-ipa" open>/);
  assert.equal(groepId('Alcoholarm & Alcoholvrij'), 'g-alcoholarm-alcoholvrij');
});

test('de lijst in de repository is in orde (vangnet voor de bouw en de lokale preview)', () => {
  const d = JSON.parse(fs.readFileSync(path.join(root, 'data/bierkaart.json'), 'utf8'));
  assert.equal(controleerBierkaart(d)?.afdruk, d.afdruk);
  const s = bierenVoorSite(d, { vandaag: '2026-12-28' });
  assert.ok(s.tap.aantal >= 10 && s.fridge.aantal >= 100);
  const ids = s.fridge.groepen.map((g) => groepId(g.naam));
  assert.equal(new Set(ids).size, ids.length, 'elk kopje heeft een eigen adres');
  const html = tapRijen(s.tap.bieren) + fridgeGroepen(s.fridge.groepen);
  assert.doesNotMatch(html, /undefined|NaN|null/);
});
