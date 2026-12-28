import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fmtPrijs, prijsVeld, leesPrijs, introPlankje, gerechtNaarOpslag, groepNaarOpslag, controleerGerecht, controleerGroep, groepNaarSite, zelfdeGerecht, zelfdePrijs, prijsTekst, verschilMenu } from '../../js/lib/menu-regels.js';
import { vegVan } from '../../src/templates/componenten.mjs';

test('prijs lezen: alles wat iemand redelijkerwijs intikt', () => {
  for (const [in_, uit] of [['16,50', 16.5], ['16.5', 16.5], ['€ 16,50', 16.5], ['15,-', 15], ['15,--', 15], ['15', 15], [' 7,5 ', 7.5]]) assert.equal(leesPrijs(in_), uit, in_);
  assert.equal(leesPrijs(''), null);
  for (const mis of ['gratis', '16,500', '1.250,00', '-5', '16,50 p.p.']) assert.ok(Number.isNaN(leesPrijs(mis)), mis);
});

test('prijs tonen: op de kaart en in een invulveld', () => {
  assert.equal(fmtPrijs(15), '15,-');
  assert.equal(fmtPrijs(16.5), '16,50');
  assert.equal(fmtPrijs(null), '');
  assert.equal(fmtPrijs(NaN), '');
  assert.equal(prijsVeld(15), '15,00');
  assert.equal(prijsTekst({ prijzen: [{ label: 'klein', prijs: 12 }, { label: 'normaal', prijs: 16.5 }] }), 'klein 12,- · normaal 16,50');
  assert.equal(prijsTekst({ toeslag: 0.5 }), 'toeslag +0,50');
  // heen en terug
  for (const n of [0.5, 5.5, 15, 22.5, 109.95]) assert.equal(leesPrijs(prijsVeld(n)), n);
});

test('lunchplankje: de tekst volgt de prijzen', () => {
  const g = groepNaarOpslag({ titel: 'Lunchplankje', intro: 'oude tekst 1,00', prijzen: [{ label: '3 gerechten', prijs: 17.5 }, { label: 'extra gerecht', prijs: 6 }], items: [] });
  assert.equal(g.intro, 'Kies 3 gerechten voor 17,50. Extra gerecht 6,00.');
  assert.equal(introPlankje([]), '');
});

test('gerecht opslaan: vaste vorm, zonder lege velden', () => {
  assert.deepEqual(gerechtNaarOpslag({ naam: '  Soep  van  de dag ', omschrijving: ' ', prijs: 7.5, veg: '', favoriet: false, streek: true, tip: '', verborgen: false }), { naam: 'Soep van de dag', prijs: 7.5, streek: true });
  assert.deepEqual(gerechtNaarOpslag({ naam: 'Saté', prijzen: [{ label: 'klein', prijs: 12 }, { label: '', prijs: null }], prijs: 9 }), { naam: 'Saté', prijzen: [{ label: 'klein', prijs: 12 }] });
});

test('controle van een gerecht', () => {
  assert.deepEqual(Object.keys(controleerGerecht(gerechtNaarOpslag({ naam: '', prijs: NaN })).fouten).sort(), ['naam', 'prijs']);
  assert.ok(controleerGerecht({ naam: 'Soep' }).waarschuwingen[0].includes('geen prijs'));
  assert.ok(controleerGerecht({ naam: 'Mojito' }, { een: 'drankje' }).waarschuwingen[0].includes('het drankje'));
  assert.equal(controleerGerecht({ naam: 'Soep' }, { plankje: true }).waarschuwingen.length, 0);
  assert.ok(controleerGerecht({ naam: 'Soep', omschrijving: 'x'.repeat(261), prijs: 5 }).fouten.omschrijving.includes('261'));
  assert.ok(controleerGerecht({ naam: 'Soep', prijzen: [{ label: '', prijs: 5 }] }).fouten.prijzen);
  assert.ok(controleerGerecht({ naam: 'Soep', prijzen: [{ label: 'klein', prijs: NaN }] }).fouten.prijzen);
  assert.ok(controleerGerecht({ naam: 'Soep', prijs: 0 }).fouten.prijs);
  assert.ok(controleerGerecht({ naam: 'Soep', prijs: 5000 }).fouten.prijs);
});

test('naar de site: verborgen gerechten weg, foute gegevens geweigerd', () => {
  const g = { titel: 'Soepen', items: [{ naam: 'Uiensoep', prijs: 7.5 }, { naam: 'Tomatensoep', prijs: 7, verborgen: true }] };
  assert.deepEqual(groepNaarSite(g), { titel: 'Soepen', items: [{ naam: 'Uiensoep', prijs: 7.5 }] });
  assert.equal(groepNaarSite({ titel: '', items: [] }), null);
  assert.equal(groepNaarSite({ titel: 'Soepen' }), null);
  assert.equal(groepNaarSite({ titel: 'Soepen', items: [{ naam: 'Uiensoep', prijs: 'zeven' }] }), null);
  assert.ok(controleerGroep({ titel: 'x'.repeat(41), items: [] }).fouten.titel);
});

test('elke groep van de menukaart en de drankenkaart overleeft opslaan en publiceren ongewijzigd', () => {
  const van = (f) => JSON.parse(fs.readFileSync(f, 'utf8')).kaarten.flatMap((k) => k.groepen).filter((g) => !g.ref);
  const eten = van('data/menukaart.json'); const drinken = van('data/drankenkaart.json');
  assert.deepEqual([eten.length, drinken.length], [17, 14]);
  const groepen = [...eten, ...drinken];
  assert.equal(new Set(groepen.map((g) => g.id)).size, groepen.length); // elke groep heeft een eigen rij in het beheer
  for (const g of groepen) {
    const site = groepNaarSite(groepNaarOpslag(g));
    assert.ok(site, g.id);
    assert.equal(site.items.length, g.items.length, g.id);
    site.items.forEach((i, n) => {
      assert.equal(i.naam, g.items[n].naam);
      assert.ok(zelfdePrijs(i, g.items[n]), i.naam);
      assert.equal(i.omschrijving || '', g.items[n].omschrijving || '');
    });
    if (g.intro) assert.equal(site.intro, g.intro, g.id);
  }
});

test('de drankenkaart: elk drankje heeft een prijs, wijn per glas en per fles', () => {
  const kaart = JSON.parse(fs.readFileSync('data/drankenkaart.json', 'utf8'));
  const drankjes = kaart.kaarten.flatMap((k) => k.groepen).flatMap((g) => g.items.map((i) => ({ ...i, groep: g.id })));
  assert.equal(drankjes.length, 63);
  for (const d of drankjes) assert.ok(d.prijs > 0 || (d.prijzen || []).every((p) => p.prijs > 0 && p.label), d.naam);
  for (const d of drankjes.filter((x) => ['wijn-wit', 'wijn-rood'].includes(x.groep))) assert.deepEqual(d.prijzen.map((p) => p.label), ['glas', 'fles'], d.naam);
});

test('hetzelfde gerecht bij lunch en diner', () => {
  assert.ok(zelfdeGerecht('De Wieëtsjaf burger', 'Wieëtsjaf Burger'));
  assert.ok(!zelfdeGerecht('Saté van kip', 'Saté van varkenshaas'));
});

test('wat is er veranderd', () => {
  const g = { titel: 'Soepen', items: [{ naam: 'Uiensoep', prijs: 7.5 }, { naam: 'Tomatensoep', prijs: 7 }] };
  const met = (f) => { const k = structuredClone(g); f(k); return verschilMenu(g, k); };
  assert.equal(met((k) => { k.items[0].prijs = 8; }), 'Uiensoep: 7,50 → 8,-');
  assert.equal(met((k) => { k.items[1].verborgen = true; }), 'Tomatensoep: van de kaart');
  assert.equal(met((k) => { k.items.push({ naam: 'Bospaddenstoelensoep', prijs: 8 }); }), 'nieuw: Bospaddenstoelensoep');
  assert.equal(met((k) => { k.items.pop(); }), 'weg: Tomatensoep');
  assert.equal(met((k) => { k.items[1].naam = 'Pomodori'; }), 'Tomatensoep → Pomodori');
  assert.equal(met((k) => { k.items.reverse(); }), 'volgorde');
  assert.equal(met((k) => { k.titel = 'Soep'; }), 'tekst bij de groep');
  assert.equal(met(() => {}), '');
});

test('vegetarisch teken: uit het beheer, of vanzelf als de naam het al zegt', () => {
  assert.equal(vegVan({ naam: 'Brieloempia', veg: 'V' }), 'V');
  assert.equal(vegVan({ naam: 'Eggs Benedict', veg: 'V*' }), 'V*');
  for (const naam of ['Vega club sandwich', 'Vegetarische bitterballen', 'Burger (vegan)']) assert.equal(vegVan({ naam }), 'V', naam);
  for (const naam of ['Club sandwich', 'Gestoomde zeewolf']) assert.equal(vegVan({ naam }), '', naam);
});
