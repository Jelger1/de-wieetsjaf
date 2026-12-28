import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseer, zoekwoorden, zonderVulling, vraagOver, zoektAnders, huisbieren, isEis, mistHuisbier, past, ZEEVRUCHT, BIJ_ONDERDEEL } from '../../js/lib/menu-zoek.js';
import { bierenVoorSite } from '../../js/lib/bier-regels.js';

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
  assert.ok(v('alcoholvrije bieren', BIJ_ONDERDEEL['g-alcoholarm-alcoholvrij']) && v('laag alcohol', BIJ_ONDERDEEL['g-alcoholarm-alcoholvrij']) && v('wat is er op tap', `Pilsener tap ${BIJ_ONDERDEEL.tap}`));
  for (const [vraag, tekst] of [["ipa's", 'Hazy IPA'], ['trippel', 'Westmalle Tripel'], ['tripple', 'Westmalle Tripel'], ['guiness', 'Guinness Draught'], ['weizenbier', 'Donkere weizen'],
    ['kerstbier', 'Gordon Xmas'], ['kerst', 'Delirium Noël'], ['pilsje', 'Pils'], ['donkere bieren', 'Donker'], ['gueuze', 'Geuze'], ['kwadrupel', 'Quadrupel'], ['dubbele ipa', 'Double IPA'], ['witbiertje', 'Witbier'], ['la trape', 'La Trappe Blond'], ['nummer 12', 'tap 12'],
    ['trappistenbier', 'trappist'], ['bokbieren', 'Bokbier'], ['witbieren', 'Witbier'], ['blikje', 'blik'], ['frambozenbier', 'Rubus Framboise'], ['999', 'Year 2 - 999g/L']]) assert.ok(v(vraag, tekst), vraag);
  assert.ok(v('kers', 'Kriek met kersen') && !v('kers', 'Gordon Xmas'));
  assert.ok(v('tap 1', 'tap 1') && !v('tap 1', 'tap 12') && v('rochefort 10', 'Trappistes Rochefort 10') && !v('tap', 'Aventinus (TAP06)'));
  // 'Bier' op de bierkaart is alles wat er staat. En op de menukaart brengt 'lekker bier' je nog steeds naar de drankenkaart
  assert.deepEqual([['bier'], ['een', 'biertje'], ['iets', 'met', 'vis']].map((w) => zonderVulling(w, 'bier')), [[], [], ['vis']]);
  // Op de drankenkaart is 'bier' juist wat je zoekt: geen cola en mocktails, maar de weg naar de bierkaart
  assert.deepEqual(zonderVulling(['alcoholvrij', 'bier'], 'drankje'), ['alcoholvrij', 'bier']);
  assert.ok(v('fles rode wijn', `Merlot ${BIJ_ONDERDEEL['g-wijn-rood']}`, 'drankje') && v('cocktail zonder alcohol', BIJ_ONDERDEEL.mocktails, 'drankje'));
  assert.equal(vraagOver(zoekwoorden('lekker bier')), 'drank');
});

test('zwaar, donker en fruitig hangen aan het bier zelf, dus ook op de tap', () => {
  const tap = [['Zwaargewicht', 'Stout - Smoked', 12.5], ['Vruchtje', 'Fruit Beer', 3.5], ['Wolk', 'Stout - White / Golden', 7.9], ['Acht', 'Belgian Blonde', 8]].map(([naam, stijl, abv], i) => ({ naam, stijl, abv, tap: String(i + 1) }));
  const l = bierenVoorSite({ menus: [{ naam: 'Tap', groepen: [{ naam: 'Tap', bieren: tap }] }, { naam: 'Fridge', groepen: [{ naam: 'Dubbel', bieren: [{ naam: 'Pater', stijl: 'Belgian Dubbel', abv: 7 }] }] }] }, { vandaag: '2026-12-28' });
  const vindt = (w) => [...l.tap.bieren, ...l.fridge.groepen[0].bieren].filter((b) => past(w, normaliseer(b.zoek))).map((b) => b.naam);
  assert.deepEqual([vindt('zwaar'), vindt('zware'), vindt('donker'), vindt('donkere'), vindt('fruitig')], [['Zwaargewicht', 'Acht'], ['Zwaargewicht', 'Acht'], ['Zwaargewicht', 'Pater'], ['Zwaargewicht', 'Pater'], ['Vruchtje']]);
});

test('zoeken zoals je het zegt: leestekens, twee woorden die samen iets zeggen, en de hele kaart', () => {
  const z = (vraag, kaart) => zonderVulling(zoekwoorden(vraag), kaart);
  assert.deepEqual(zoekwoorden('Tripel? (blond), 7-Up & 0,0%! 8 % of 10 procent 100%? %'), ['tripel', 'blond', '7-up', '0,0%', '8%', 'of', '10%', '100%']);
  assert.deepEqual([z('drankjes zonder alcohol', 'drankje'), z('alcohol vrij bier', 'bier'), z('iets zonder vlees', 'gerecht'), z('soep van de dag', 'gerecht')], [['alcoholvrij'], ['alcoholvrij'], ['vegetarisch'], ['soep']]);
  assert.deepEqual(z('zonder constructor', 'bier'), ['zonder', 'constructor']);
  // 'Iets te drinken' op de drankenkaart is alles wat er staat. Op de menukaart zoek je dan een drankje
  assert.deepEqual([z('iets te drinken', 'drankje'), z('gerechten', 'gerecht'), z('', 'gerecht'), z('iets te drinken', 'gerecht')], [[], [], [], ['drinken']]);
  assert.equal(vraagOver(zoekwoorden('iets zonder alcohol')), 'drank');
  // Een woord dat toevallig in een ander woord zit
  assert.ok(p('alcohol', BIJ_ONDERDEEL.wijn) && !p('alcohol', BIJ_ONDERDEEL.fris) && !p('alcohol', BIJ_ONDERDEEL.mocktails));
  assert.ok(p('vat', BIJ_ONDERDEEL.tap) && !p('vat', BIJ_ONDERDEEL['g-barrel-aged']));
  assert.ok(p('op', BIJ_ONDERDEEL['g-laatste-kans']) && !p('op', 'Opera Fantastico'));
  assert.ok(!p('dubbel', 'Double IPA') && !p('streek', 'lokaal') && !p('broodje', 'Kaasplateau met brood'));
  for (const w of ['muntthee', 'gemberthee']) assert.ok(p(w, 'Verse thee Gember of munt') && p(w, 'Verse gember & munt thee') && !p(w, 'Ginger Beer Fizz met gember & munt'), w);
  for (const [w, t] of [['zoervleis', 'Limburgs zuurvlees'], ['zoervleisj', 'Limburgs zuurvlees'], ['biefstukje', 'Risotto met biefstukpuntjes'], ['ijsje', 'Crème brûlée met vanille-ijs'], ['frites', 'Portie friet'], ['wodka', 'Vodka, limoen'], ['gluhwijn', 'Glühwein'], ['paddestoelen', 'Gnocchi met paddenstoelen']]) assert.ok(p(w, t), w);
});

test('bierkaart: zoek je iets anders dan bier, of een Sanctus die niet op de tap zit', () => {
  const anders = (vraag) => zoektAnders(zoekwoorden(vraag));
  assert.deepEqual(['een glas cola', 'Rotwein', 'wijn', 'bier met koffie', 'koffie stout', 'water worlds', 'barley wine', 'tripel', ''].map(anders), [true, true, true, false, false, false, false, false, false]);
  const mist = (vraag, tap = ['sanctus fusion', 'sanctus equinox']) => mistHuisbier(huisbieren(zoekwoorden(vraag)), (w) => tap.some((t) => past(w, t)));
  // Alleen van een bier dat er echt niet op staat, zeggen we dat, en dan met de naam erbij
  for (const w of ['mordax', 'sanctus mordax', 'mord', 'fusion of mordax', 'zit de Mordax op tap?']) assert.equal(mist(w), 'Sanctus Mordax zit', w);
  for (const w of ['sanctus', 'sanctus fles', 'wat kost sanctus fusion', 'fusion en equinox', 'sanctus-fusion', 'qqqq', '']) assert.equal(mist(w), '', w);
  assert.deepEqual([mist('sanctus', []), mist('fusion, mordax en equinox', []), mist('sanctus mordax en equinox', [])], ['Ons eigen bier zit', 'Sanctus Fusion, Sanctus Mordax en Sanctus Equinox zitten', 'Sanctus Mordax en Sanctus Equinox zitten']);
  assert.deepEqual([huisbieren(['sanktus']), huisbieren(['san']), huisbieren(['fus'])], [['sanctus'], [], []]);
  assert.ok(past('fusion|equinox', 'sanctus equinox') && !past('fusion|equinox', 'sanctus mordax'));
});

test('een hele vraag intypen', () => {
  const z = (vraag, kaart) => zonderVulling(zoekwoorden(vraag), kaart);
  for (const w of ['wat voor bier is er', 'welke bieren hebben jullie?', 'alle bieren', 'what beers do you have', 'bierkaart']) assert.deepEqual(z(w, 'bier'), [], w);
  for (const w of ['menu', 'menu van de dag', 'gerecht van de dag', 'iets te eten', 'food', 'Speisekarte']) assert.deepEqual(z(w, 'gerecht'), [], w);
  assert.deepEqual([z('welke bieren zijn er op tap', 'bier'), z('wat is de soep vandaag?', 'gerecht'), z('kids menu', 'gerecht'), z('geen vlees', 'gerecht'), z('ohne Fleisch', 'gerecht')], [['tap'], ['soep'], ['kids'], ['vegetarisch'], ['vegetarisch']]);
  // Eén los woord telt altijd: misschien ben je nog aan het typen
  assert.deepEqual([z('van', 'bier'), z('fles', 'drankje'), z('nummer', 'bier'), z('van de', 'bier'), z('op = op', 'bier')], [['van'], ['fles'], ['nummer'], [], ['op=op']]);
  assert.ok(p('op=op', BIJ_ONDERDEEL['g-laatste-kans']));
  assert.ok(z('koffie met melk', 'drankje').every((w) => p(w, 'Cappuccino of koffie verkeerd')) && vraagOver(zoekwoorden('koffie met melk')) === 'drank');
  for (const w of ['warme chocolademelk', 'verse muntthee', 'een wit wijntje', 'ijsthee', 'coffee', 'Rotwein']) assert.equal(vraagOver(zoekwoorden(w)), 'drank', w);
});

test('een lange of rare invoer zet de pagina niet stil', () => {
  const t = performance.now();
  for (const w of ['je'.repeat(1500), 'jes'.repeat(1000), 'tje'.repeat(1000), '%'.repeat(3000), '(((('.repeat(700)]) for (const x of zonderVulling(zoekwoorden(w), 'bier')) for (let i = 0; i < 250; i += 1) past(x, 'sanctus equinox 8% tap 6');
  assert.ok(performance.now() - t < 500);
  assert.deepEqual([zoekwoorden('Eggs Benedict'), vraagOver(zoekwoorden('Eggs Benedict')), vraagOver(zoekwoorden('eggs'))], [['benedict'], '', 'allergie']);
});

test('een percentage is geen tapnummer', () => {
  const equinox = 'sanctus equinox 8% tap 6', rubio = 'vlierbeek rubio 5,8% tap 8', groep = BIJ_ONDERDEEL['g-alcoholarm-alcoholvrij'];
  assert.deepEqual([p('8%', equinox), p('8%', rubio), p('5.8%', rubio), p('8,0%', equinox), p('8', rubio), p('8', equinox), p('6', equinox), p('5', rubio)], [true, false, true, true, true, false, true, false]);
  for (const w of ['0%', '0,0%', '0.0', '00']) assert.deepEqual([p(w, `Bumper Blond ${groep}`), p(w, `Erdinger Alkoholfrei 0,5% ${groep}`), p(w, 'Pils 10% tap 10')], [true, false, false], w);
  assert.ok(p('alcoholvrij', `Erdinger Alkoholfrei 0,5% ${groep}`) && p('0.0%', 'Brand 0.0') && p('00', 'Heineken 0.0') && !p('0%', 'Year 10% tap 10') && !p('8%', 'Quadrupel 18%'));
});

test('Duitse en Engelse gasten vinden de gewone woorden ook', () => {
  for (const [w, t] of [['Suppe', 'Tomatensoep'], ['Lachs', 'Focaccia gerookte zalm'], ['Hähnchen', 'Pasta kip'], ['Ente', 'Gebakken eend'], ['Käse', 'Kaasplateau'], ['Eis', 'roomijs van speculaas'], ['Kaffee', 'Cappuccino'], ['Rotwein', 'Merlot rode wijn'], ['Wein', 'Glühwein'], ['Weißwein', 'Riesling witte wijn'],
    ['Wasser', 'Sourcy blauw of rood'], ['alkoholfrei', BIJ_ONDERDEEL['g-alcoholarm-alcoholvrij']], ['dunkles', 'donker'], ['soup', 'Tomatensoep'], ['fish', 'Gerookte heilbot'], ['chicken', 'Pasta kip'], ['duck', 'Gebakken eend'], ['croquettes', 'Runderkroketje'], ['kroketten', 'Runderkroketje'], ['coffee', 'Espresso'], ['gambas', 'Salade scampi'], ['garnalen', 'Salade scampi']]) assert.ok(p(w, t), w);
  assert.ok(!p('Ente', 'Salade gegrilde groenten') && !p('Rind', 'Tamarinde') && p('ginger', 'Ginger Beer') && p('beer', 'Ginger Beer'));
  // Ook in het Duits en Engels hoort een allergie nooit 'niets gevonden' op te leveren
  for (const w of ('Nüsse Erdnuss Milch Milcheiweiß Laktose laktosefrei Eier Sellerie Senf Schwefeldioxid Unverträglichkeit Zöliakie nuts tree-nuts peanut milk dairy-free eggs shellfish molluscs celery mustard sulphites sulfites lupin coeliac'
    + ' glutenfrei gluten-free rogge gerst haver spelt Weizen Roggen Hafer Dinkel wheat rye barley oats aardnoten paranoot macadamia sulfiet kosher koosjer fodmap suikervrij diabetes zwanger').split(' ')) assert.equal(vraagOver(zoekwoorden(w)), 'allergie', w);
  // Maar op de bierkaart zoek je met die granen een biersoort, en wie een gerecht zoekt krijgt geen uitleg over allergenen
  for (const w of ['weizen', 'wheat beer', 'rye ipa', 'barley wine', 'tarwebier', 'milk stout', 'hazelnut stout', 'nut brown ale', 'No Worries', 'alkoholfrei']) assert.notEqual(vraagOver(zoekwoorden(w), 'bier'), 'allergie', w);
  for (const w of ['roggebrood', 'mosselen', 'inktvis', 'kreeft', 'shrimps', 'milchkaffee', 'milkshake', 'eiersalade', 'Eggs Benedict', 'zonder vlees', 'zonder alcohol', 'alcoholvrij', 'no']) assert.notEqual(vraagOver(zoekwoorden(w)), 'allergie', w);
});

test('wie iets niet mag eten, krijgt nooit juist die gerechten te zien', () => {
  const garnaal = 'salade scampi garnalen', vis = 'verse tonijnsalade gerookte zalm', kaas = 'kaasplateau noten';
  const vindt = (vraag, tekst) => zonderVulling(zoekwoorden(vraag), 'gerecht').every((w) => past(w, tekst));
  for (const [w, t] of [['garnalenvrij', garnaal], ['visvrij', vis], ['visvrije gerechten', vis], ['zonder vis', vis], ['geen garnalen', garnaal], ['ohne Fisch', vis], ['no cheese', kaas], ['cheese free', kaas], ['nut-free', kaas], ['notenvrij', kaas]]) {
    assert.equal(vraagOver(zoekwoorden(w)), 'allergie', w);
    assert.equal(vindt(w, t), false, w);
  }
  for (const w of ['mosselen', 'oesters', 'kreeft', 'krab', 'inktvis', 'lobster', 'squid']) assert.ok(ZEEVRUCHT.test(w), w);
  // Vegetarisch kan de kaart wel beantwoorden
  for (const w of ['vleesvrij', 'vegetariër', 'Vegetarier', 'fleischlos', 'meat-free', 'vegetarian options']) assert.deepEqual(zonderVulling(zoekwoorden(w), 'gerecht'), ['vegetarisch'], w);
});

test('een allergie of dieet krijgt altijd de uitleg, hoe je het ook tikt', () => {
  for (const w of ['nootje', 'eitje', 'pescotarisch', 'pescatarier', 'flexitariër', 'koolhydraatarm', 'low carb', 'keto', 'zoutarm', 'zoutloos', 'suikerarm', 'suikervrij', 'fructose', 'eiwit', 'kippenei', 'gelatine', 'islamitisch', 'Milchprodukte', 'celiakie', 'Zoeliakie', 'coliakie', 'coeliakie', 'coeliac', 'glutten', 'latose', 'intollerant', 'allegie', 'diet', 'plant based',
    'Eiern', 'Hühnerei', 'Getreide', 'zeevruchten', 'seafood', 'Meeresfrüchte', 'niks met vis', 'alles behalve vis', "I don't eat fish", "can't eat nuts"]) assert.equal(vraagOver(zoekwoorden(w)), 'allergie', w);
  for (const w of ['carbonara', 'koolvis', 'vette vis', 'zout', 'ketchup', 'latte', 'eigengemaakt', 'dieper', 'globe', 'pesto', 'celsius']) assert.notEqual(vraagOver(zoekwoorden(w)), 'allergie', w);
  assert.equal(vraagOver(zoekwoorden('diet coke'), 'drankje'), '');
  assert.ok(vraagOver(zoekwoorden('cola zonder suiker'), 'drankje') === 'allergie' && !p('suikervrij', 'Virgin Mojito Suiker, limoensap & soda'));
  // 'Garnalenallergie' begint met garnalen, maar is geen vraag naar garnalen
  for (const [w, t] of [['garnalenallergie', 'salade scampi garnalen'], ['visallergie', 'gerookte zalm vis'], ['vis-allergie', 'gerookte zalm vis'], ['notenallergie', 'kaasplateau noten'], ['lactose-intolerantie', 'lactose'], ['visloos', 'zalm vis'], ['visovergevoeligheid', 'zalm vis'], ['garnaalloos', 'scampi garnalen']]) {
    assert.equal(p(w, t), false, w);
    assert.equal(vraagOver(zoekwoorden(w)), 'allergie', w);
  }
  assert.equal(vraagOver(zoekwoorden('Zorgeloos'), 'bier'), ''); // zo kan een bier heten
});

test('vegetarisch, hoe je het ook zegt', () => {
  for (const w of ['ik ben vegetarisch', 'ik ben vegetariër', 'wij zijn vegetariërs', 'ik eet geen vlees', 'vegetarische opties', 'I am vegetarian', 'ich bin Vegetarier', 'ich esse kein Fleisch', 'vegatarisch', 'vegitarisch', 'wat kan ik vegetarisch eten', 'zonder vlees en vis', 'geen vlees of vis', 'zonder vis en vlees', 'kein Fleisch und kein Fisch'])
    assert.deepEqual(zonderVulling(zoekwoorden(w), 'gerecht'), ['vegetarisch'], w);
  assert.deepEqual(zonderVulling(zoekwoorden('soep zonder vlees aub'), 'gerecht'), ['soep', 'vegetarisch']);
  // Wat na 'geen vlees' komt, mag er ook niet in: dan de uitleg, en nooit juist die gerechten
  for (const w of ['geen vlees of kaas', 'geen vlees, kaas', 'zonder vlees en kaas', 'ik eet geen vlees en kaas', 'no meat and cheese', 'kein Fleisch und Käse', 'geen vlees of vis of kaas', 'geen vlees en geen kaas', 'geen vis en vlees en kaas']) {
    assert.equal(vraagOver(zoekwoorden(w)), 'allergie', w);
    assert.equal(zonderVulling(zoekwoorden(w), 'gerecht').every((x) => past(x, 'vega club sandwich roomkaas vegetarische vega veggie')), false, w);
  }
  assert.ok(p('varkensvlees', 'Gegrilde varkenshaassaté') && p('kippenvlees', 'Pasta kip') && p('clubsandwich', 'Vega club sandwich') && p('zeevruchten', 'Gebakken coquille'));
});

test('ons eigen bier met een eis erbij', () => {
  for (const w of ['sanctus alcoholvrij', 'alcoholvrije sanctus', 'sanctus zonder alcohol', 'sanctus 0.0', 'Sanctus alkoholfrei', 'glutenvrije sanctus', 'sanctus zonder gluten', 'sanctus 5%', 'sanctus nul', 'sanctus zero', 'sanctus 0.5']) assert.equal(isEis(zoekwoorden(w)), true, w);
  for (const w of ['sanctus', 'mag ik een sanctus', 'sanctus op fles', 'sanctus fusion', 'sanctus tap 5']) assert.equal(isEis(zoekwoorden(w)), false, w);
  assert.deepEqual(['fussion', 'equinix', 'mordex'].map((w) => huisbieren([w])), [['fusion'], ['equinox'], ['mordax']]); // zo tik je het al snel
  // Het streepje dat we zelf gebruiken voor 'een van deze woorden' werkt niet vanuit het zoekvak
  assert.deepEqual([zoekwoorden('friet||burger'), zoekwoorden('|')], [['friet', 'burger'], []]);
});

test('nog meer gewone vragen', () => {
  const v = (vraag, tekst, kaart = 'bier') => zonderVulling(zoekwoorden(vraag), kaart).every((w) => past(w, normaliseer(tekst)));
  for (const w of ['zwaarste bier', 'wat is het zwaarste bier?', 'sterkste bier', 'hoog alcoholpercentage']) assert.ok(v(w, 'zwaar zware sterke'), w);
  for (const w of ['wij willen een ipa', 'can I have an ipa', 'ipa options please']) assert.deepEqual(zonderVulling(zoekwoorden(w), 'bier'), ['ipa'], w);
  assert.ok(v('hot chocolate', 'Warme Chocomel', 'drankje') && !p('wein', 'weinig alcohol') && p('wein', 'Glühwein') && v('german beer', 'duitse'));
  assert.deepEqual(zonderVulling(zoekwoorden('bier met alcohol'), 'bier'), []); // dat is de hele kaart, niet de alcoholvrije groep
});
