import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseer, zoekwoorden, vraagOver, past } from '../../js/lib/menu-zoek.js';

const p = (woord, tekst) => past(normaliseer(woord), normaliseer(tekst));

test('zoeken: accenten, apostrofs en meervoud maken niet uit', () => {
  assert.equal(normaliseer('Crème brûlée'), 'creme brulee');
  assert.ok(p("tosti's", 'Ham & kaas Tosti’s Lunch'));
  assert.ok(p('tostis', 'Ham & kaas Tosti’s Lunch'));
  assert.ok(p('burgers', 'Miniburger'));
  assert.deepEqual(zoekwoorden('  Kaas  ham '), ['kaas', 'ham']);
});

test('zoeken: woorden die gasten gebruiken maar die niet op de kaart staan', () => {
  assert.ok(p('hamburger', 'De Wieëtsjaf burger'));
  assert.ok(p('hambur', 'De Wieëtsjaf burger')); // tijdens het typen al
  assert.ok(p('patat', 'Portie friet'));
  assert.ok(p('vis', 'Gerookte heilbot'));
  assert.ok(p('visgerecht', 'Focaccia gerookte zalm'));
  assert.ok(p('ijs', 'roomijs van speculaas'));
  assert.ok(p('borrelplank', 'Charcuterieplankje'));
  assert.ok(p('borrelplank', 'Gemengd bittergarnituur'));
});

test('zoeken: korte woorden passen alleen aan het begin van een woord', () => {
  assert.ok(!p('vis', 'Kip, crème van ansjovis'));
  assert.ok(!p('ui', 'Fruit'));
  assert.ok(p('ui', 'tomaat, kaas, ui, sla'));
  assert.ok(!p('cola', 'tomaat & rucola'));
  assert.ok(!p('hamburger', 'Ham & kaas'));
  assert.ok(!p('(', 'Salade')); // tekens uit een zoekpatroon doen geen kwaad
});

test('zoeken: allergie en drank worden herkend, gewone gerechten niet', () => {
  for (const w of ['pinda', 'pinda’s', 'noten', 'notenallergie', 'glutenvrij', 'lactose', 'melk', 'ei', 'vegan', 'allergie', 'schaaldieren', 'notenallergie', 'voedselallergie', 'lactose-intolerantie', 'hazelnoot', 'walnoten', 'pecannoten', 'cashewnoten', 'amandelen', 'pistachenoten', 'pijnboompitten', 'tarwe', 'eivrij', 'koemelk']) assert.equal(vraagOver(zoekwoorden(w)), 'allergie', w);
  for (const w of ['bier', 'wijn', 'cola', 'Sanctus', 'cocktails', 'rosé', 'alcoholvrij']) assert.equal(vraagOver(zoekwoorden(w)), 'drank', w);
  for (const w of ['vis', 'burger', 'eend', 'geitenkaas', 'biefstuk', 'soep', 'kids', 'vegetarisch', 'vega', 'ham', 'noodles', 'eiersalade', 'portie', 'rundercarpaccio', 'borrelplank', 'tartaar']) assert.equal(vraagOver(zoekwoorden(w)), '', w);
});

test('zoeken op de drankenkaart: thee is thee, en gin geen ginger ale', () => {
  assert.ok(p('thee', 'Verse gember & munt thee Warme dranken'));
  assert.ok(!p('thee', 'Espresso Warme dranken'));
  for (const naam of ['Espresso', 'Latte macchiato', 'Cappuccino of koffie verkeerd', 'Wiener melange']) assert.ok(p('koffie', naam), naam);
  for (const w of ['cappucino', 'capuccino', 'capucino', 'cappu']) assert.ok(p(w, 'Cappuccino of koffie verkeerd'), w);
  assert.ok(p('gin', 'Gin Fizz') && p('gin', 'Elderflower, gin, prosecco'));
  assert.ok(!p('gin', 'Ginger Ale Fizz') && p('ginger', 'Ginger Ale Fizz'));
  assert.ok(p('sap', 'Appelsap of jus d’orange') && p('sinaasappelsap', 'Appelsap of jus d’orange'));
  assert.ok(p('spa', 'Sourcy blauw of rood') && !p('spa', 'Spanish coffee'));
  for (const w of ['chocomelk', 'chocolademelk']) assert.ok(p(w, 'Warme Chocomel'), w);
  assert.ok(p('zero', 'Pepsi Cola') && p('whisky', 'Irish coffee Whiskey') && p('whiskey', 'Whisky sour'));
  // Op de menukaart krijg je bij deze woorden de weg naar de drankenkaart
  for (const w of ['pils', 'tripel', 'cappucino', 'sap', 'spa', 'thee']) assert.equal(vraagOver(zoekwoorden(w)), 'drank', w);
});
