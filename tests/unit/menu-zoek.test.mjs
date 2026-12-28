import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseer, zoekwoorden, zonderVulling, vraagOver, past, BIJ_ONDERDEEL } from '../../js/lib/menu-zoek.js';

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

test('zoeken op de bierkaart zoals je het zegt', () => {
  const v = (vraag, tekst, kaart = 'bier') => zonderVulling(zoekwoorden(vraag), kaart).every((w) => past(w, normaliseer(tekst)));
  assert.ok(v('bier van La Trappe', 'La Trappe Blond') && v('iets met vis', 'Gerookte zalm') && v('glas water', 'Sourcy blauw of rood'));
  assert.ok(v('alcoholvrije bieren', BIJ_ONDERDEEL['g-alcoholarm-alcoholvrij']) && v('wat is er op tap', `Pilsener tap ${BIJ_ONDERDEEL.tap}`));
  for (const [vraag, tekst] of [["ipa's", 'Hazy IPA'], ['trippel', 'Westmalle Tripel'], ['tripple', 'Westmalle Tripel'], ['guiness', 'Guinness Draught'], ['weizenbier', 'Donkere weizen'],
    ['kerstbier', 'Gordon Xmas'], ['kerst', 'Delirium Noël'], ['pilsje', 'Pils'], ['donkere bieren', 'Donker'], ['gueuze', 'Geuze'], ['zware bieren', 'Quadrupel'],
    ['trappistenbier', 'trappist'], ['bokbieren', 'Bokbier'], ['witbieren', 'Witbier'], ['blikje', 'blik'], ['frambozenbier', 'Rubus Framboise'], ['999', 'Year 2 - 999g/L']]) assert.ok(v(vraag, tekst), vraag);
  assert.ok(v('kers', 'Kriek met kersen') && !v('kers', 'Gordon Xmas'));
  assert.ok(v('tap 1', 'tap 1') && !v('tap 1', 'tap 12') && v('rochefort 10', 'Trappistes Rochefort 10') && !v('tap', 'Aventinus (TAP06)'));
  // Typ je alleen zo'n gewoon woord, dan zoek je daarop. En op de menukaart brengt 'lekker bier' je nog steeds naar de drankenkaart
  assert.deepEqual([['bier'], ['een', 'biertje'], ['iets', 'met', 'vis']].map((w) => zonderVulling(w, 'bier')), [['bier'], ['biertje'], ['vis']]);
  // Op de drankenkaart is 'bier' juist wat je zoekt: geen cola en mocktails, maar de weg naar de bierkaart
  assert.deepEqual(zonderVulling(['alcoholvrij', 'bier'], 'drankje'), ['alcoholvrij', 'bier']);
  assert.ok(v('fles rode wijn', `Merlot ${BIJ_ONDERDEEL['g-wijn-rood']}`, 'drankje') && v('cocktail zonder alcohol', BIJ_ONDERDEEL.mocktails, 'drankje'));
  assert.equal(vraagOver(zoekwoorden('lekker bier')), 'drank');
});
