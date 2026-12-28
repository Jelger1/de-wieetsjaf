// Zoeken op de menukaart, de drankenkaart en de bierkaart. Gasten tikken vaak een ander woord in dan er op de kaart staat ('patat',
// 'kindermenu', 'spa'), of ze zoeken iets waar de kaart geen antwoord op geeft: allergenen, of op de menukaart een drankje.
// Zonder DOM, dus los te testen.

/** Kleine letters, zonder accenten en apostrofs: tosti's vind je ook met 'tostis' en andersom. */
export const normaliseer = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’‘]/g, '').replace(/ß/g, 'ss');
/** Een paar woorden die samen één ding zeggen, ook in het Duits en Engels */
const ZONDER = '\\b(?:zonder|geen|ohne|kein|keinen?|no|without)';
const VLEES = '(?:vlees|fleisch|meat)', VIS = '(?:vis|fisch|fish)', EN = '(?:en|of|und|oder|and|or)(?: (?:geen|kein|keinen|no))?';
const SAMEN = [
  [`${ZONDER} al[ck]ohol|\\b(?:al[ck]ohol (?:vrije?|arme?|frei|free)|non alcoholic)`, 'alcoholvrij'],
  [`\\b(?:vleesvrije?|vleeslo(?:os|ze)|fleischlos|fleischfrei|meat-?(?:less|free)|veg[aei]tar[a-z]*)`, 'vegetarisch'], // ook 'vegatarisch' en 'vegetariër'
  ['\\bplant based', 'plant-based'],
  [`${ZONDER} (?:suiker|zucker|sugar)`, 'suikervrij'], // op de drankenkaart staat 'suiker' juist bij wat erin zit
  ['\\bhot chocolate', 'warme chocomel'],
  ['\\b(?:house beers?|hausbier)', 'huisbier'],
  ['\\b(?:koffie met melk|kaffee mit milch|coffee with milk)', 'koffie verkeerd'],
  ['\\bice cream', 'ijs'],
  ['\\beggs? benedict', 'benedict'], // een gerecht, geen allergie
  ['\\bop op', 'op=op'],
  ['\\b(\\d+(?:[.,]\\d+)?) (?:procent|prozent|percent)', '$1%'],
].map(([een, ander]) => [new RegExp(`(?:${een})(?= |$)`), ander]);
// 'Zonder vlees' is vegetarisch, en 'soep zonder vlees' een vegetarische soep. Staat er iets achter ('geen vlees of kaas'), dan mag
// dat er ook niet in. Dat weet het zoekvak niet: de zin blijft dan staan en krijgt de uitleg over allergie en dieet
const ZONDER_VLEES = new RegExp(`${ZONDER} (?:${VLEES}(?: ${EN} ${VIS})?|${VIS} ${EN} ${VLEES})(?= |$)(.*)`);
const isVulling = (w) => VULLING.includes(w) || VULLING_PER_KAART.gerecht.includes(nl(w));
/** Leestekens om een woord heen tellen niet mee: 'tripel?' is gewoon tripel. Alleen in '7,5%' zegt het teken iets. */
export function zoekwoorden(s) {
  const los = normaliseer(s).replace(/(\d)\s+%/g, '$1%').split(/[\s|]+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, '').replace(/([^\d])%+$/, '$1')).filter(Boolean);
  const zin = los.join(' ').replace(ZONDER_VLEES, (heel, rest) => (rest.split(' ').filter(Boolean).every(isVulling) ? `vegetarisch${rest}` : heel));
  return SAMEN.reduce((z, [een, ander]) => z.replace(een, ander), zin).split(' ').filter(Boolean);
}
/** 'Iets met vis', 'wat kost': deze woorden zeggen niet wat je zoekt. Typ je alleen zo'n woord, dan telt het wel. */
const VULLING = ('van voor de het een uit op in met en iets wat welk welke alle soort soorten is zijn er nu te per ook nog zit zitten staat heb hebt heeft hebben je jij u ik ben bent we wij wil willen mag mogen kan kun kunnen eet lust graag aub alstublieft bij jullie vandaag hoe hoeveel kost kosten duur prijs prijzen'
  + ' lekker lekkere goed goede glas glaasje kop kopje opties optie ich bin esse im ein eine einen mit und gibt es haben sie was ist das der die vom bitte please i im am can eat options the a an with and any do you have some what are there of for on').split(' ');
/** Op de bierkaart is alles bier. Op de drankenkaart juist niet: 'alcoholvrij bier' vindt daar niets, en dan wijzen we naar de bierkaart. */
const VULLING_PER_KAART = {
  bier: ['bier', 'bieren', 'biertje', 'biertjes', 'speciaalbier', 'speciaalbieren', 'speciaalbiertje', 'bierkaart', 'kaart', 'alcohol', 'alcoholpercentage', 'nummer'],
  drankje: ['fles', 'flesje', 'flessen', 'drank', 'dranken', 'drankje', 'drankjes', 'drinken', 'drankenkaart', 'kaart'],
  gerecht: ['gerecht', 'gerechten', 'eten', 'menu', 'menukaart', 'kaart', 'dag'], // soep van de dag
};
const NIET_ALLES = new Set(['nummer', 'fles', 'flesje', 'flessen', 'dag']);
/** kaart: 'bier', 'drankje' of 'gerecht' (data-een op het zoekvak) */
export function zonderVulling(woorden, kaart) {
  if (zonderIets(woorden, kaart)) return [woorden.join(' ')];
  const eigen = VULLING_PER_KAART[kaart] || [];
  const rest = woorden.filter((w) => !VULLING.includes(w) && !eigen.includes(nl(w)));
  if (rest.length || woorden.length < 2 && !eigen.includes(nl(woorden[0]))) return rest.length ? rest : woorden;
  // Alleen zulke woorden: 'drankjes', 'wat voor bier is er' en 'iets te eten' zijn de hele kaart, met 'fles' of 'nummer' zoek je daarop
  const van = woorden.filter((w) => eigen.includes(nl(w)));
  return van.some((w) => !NIET_ALLES.has(nl(w))) ? [] : van.slice(-1);
}

/** Woorden bij een heel onderdeel van de kaart: het id van de kaart ('kids') of van het kopje ('g-vlees'). */
export const BIJ_ONDERDEEL = {
  // drankenkaart
  winter: 'seizoen',
  'g-speciale-koffies': 'koffie met alcohol',
  fris: 'frisdrank limonade alcoholvrij alcoholvrije zonder kinderen kids',
  bier: 'bieren biertje speciaalbier alcohol',
  wijn: 'wijnen wijntje alcohol',
  cocktails: 'alcohol',
  'g-wijn-aperitief': 'bubbels mousserend prosecco champagne',
  'g-wijn-wit': 'witte wijn',
  'g-wijn-rood': 'rode wijn',
  mocktails: 'alcoholvrij alcoholvrije cocktails zonder',
  // bierkaart (de kopjes komen uit Untappd)
  tap: 'bieren biertjes speciaalbieren tapbier kraan vers van het vat',
  fridge: 'bieren biertjes speciaalbieren walk-in koelkast',
  'g-laatste-kans': 'op = op op=op',
  'g-sours': 'zuur zure',
  'g-wit-weizen': 'witbier tarwebier',
  'g-stout-porter': 'donker zwart',
  'g-barrel-aged': 'vatgerijpt whisky',
  'g-kriek-fruitbier': 'kersen kersenbier fruitig zoet',
  'g-om-te-delen': 'grote fles',
  'g-alcoholarm-alcoholvrij': 'alcoholvrije alcoholarme zonder weinig laag lage alcohol licht lichte nul',
  // menukaart
  kids: 'kinderen kindermenu kidsmenu kinderkaart',
  desserts: 'toetjes nagerechten',
  borrel: 'borrelhapjes snacks',
  'g-vlees': 'hoofdgerechten vleesgerechten',
  'g-vis': 'hoofdgerechten',
  'g-vegetarisch': 'hoofdgerechten',
  'g-specials': 'hoofdgerechten',
};

/** Kerkrade ligt tegen Duitsland aan. Tikt een gast een van deze woorden, dan telt het Nederlandse woord ook. */
const VERTAAL = new Map(Object.entries({
  suppe: 'soep', fisch: 'vis', lachs: 'zalm', forelle: 'forel', hahnchen: 'kip', huhn: 'kip', ente: 'eend', rind: 'rund', rindfleisch: 'rund', schwein: 'varken', schweinefleisch: 'varken', fleisch: 'vlees',
  salat: 'salade', brot: 'brood', kase: 'kaas', kartoffel: 'aardappel', kartoffeln: 'aardappel', pommes: 'friet', pilze: 'paddenstoel', gemuse: 'groente', eis: 'ijs', nachtisch: 'dessert', nachspeise: 'dessert', vorspeise: 'voorgerecht',
  vorspeisen: 'voorgerecht', hauptgericht: 'hoofdgerechten', hauptgerichte: 'hoofdgerechten', essen: 'eten', speisekarte: 'menukaart', getranke: 'dranken', getrank: 'drankje', trinken: 'drinken',
  kaffee: 'koffie', tee: 'thee', wasser: 'water', saft: 'sap', apfelsaft: 'appelsap', orangensaft: 'sinaasappelsap', wein: 'wijn', weine: 'wijn', rotwein: 'rode wijn', weisswein: 'witte wijn', sekt: 'bubbels', kakao: 'chocomel',
  alkohol: 'alcohol', alkoholfrei: 'alcoholvrij', alkoholfreies: 'alcoholvrij', alkoholfreie: 'alcoholvrij', dunkel: 'donker', dunkles: 'donker', starkbier: 'zwaar', kirschbier: 'kriek', fassbier: 'tap', fass: 'tap',
  soup: 'soep', fish: 'vis', salmon: 'zalm', trout: 'forel', chicken: 'kip', duck: 'eend', shrimp: 'garnalen', shrimps: 'garnalen', prawns: 'garnalen', garnelen: 'garnalen', beef: 'rund', pork: 'varken', meat: 'vlees', salad: 'salade', bread: 'brood', cheese: 'kaas', potato: 'aardappel', potatoes: 'aardappel',
  fries: 'friet', mushroom: 'paddenstoel', mushrooms: 'paddenstoel', icecream: 'ijs', croquette: 'kroket', croquettes: 'kroket', krokette: 'kroket', starter: 'voorgerecht', starters: 'voorgerecht', mains: 'hoofdgerechten', children: 'kinderen', food: 'eten',
  drink: 'drankje', drinks: 'drankjes', coffee: 'koffie', tea: 'thee', juice: 'sap', wine: 'wijn', wines: 'wijn', red: 'rode', white: 'witte', sparkling: 'bubbels', hot: 'warme',
  beer: 'bier', beers: 'bieren', dark: 'donker', strong: 'zwaar', zwaarste: 'zwaar', zwaarder: 'zwaar', zwaardere: 'zwaar', sterkste: 'zwaar', sterker: 'zwaar', strongest: 'zwaar', hoog: 'zwaar', hoge: 'zwaar', donkerste: 'donker', donkerder: 'donker', fruity: 'fruitig', cherry: 'kriek', draft: 'tap', draught: 'tap', 'alcohol-free': 'alcoholvrij', 'non-alcoholic': 'alcoholvrij', nonalcoholic: 'alcoholvrij',
  dutch: 'nederlandse', german: 'duitse', deutsche: 'duitse', deutsches: 'duitse', belgian: 'belgische', sanktus: 'sanctus', fussion: 'fusion', equinix: 'equinox', mordex: 'mordax', seafood: 'zeevruchten', meeresfruchte: 'zeevruchten', dish: 'gerecht', dishes: 'gerechten', options: 'gerechten', gericht: 'gerecht', gerichte: 'gerechten',
  pistachio: 'pistache', pistazien: 'pistache', celeriac: 'knolselderij', knollensellerie: 'knolselderij', pinienkerne: 'pijnboom', pekannusse: 'pecan', scallops: 'coquille',
}));
const nl = (w) => VERTAAL.get(w) || w;

/** Zoek je op het woord links, dan tellen ook gerechten met een van de woorden rechts. */
const OOK = {
  hamburger: ['burger'],
  cheeseburger: ['burger'],
  patat: ['friet'],
  frietjes: ['friet'],
  frites: ['friet'],
  kroketten: ['kroket'],
  kaasplank: ['kaasplateau'],
  vleesplank: ['charcuterie'],
  'ham-kaas': ['ham & kaas'],
  dagsoep: ['soep'],
  zoervl: ['zuurvlees'], // zoervleis, zoervleisj
  limburgse: ['limburgs', 'lokaal'],
  streekgerecht: ['lokaal'],
  streekbier: ['lokaal'],
  buurt: ['lokaal'],
  walnoot: ['walnoten'],
  rundvlees: ['runder', 'biefstuk', 'ossenhaas'],
  varkensvlees: ['varken'],
  kippenvlees: ['kip'],
  clubsandwich: ['club sandwich'],
  zeevruchten: ['scampi', 'garnalen', 'coquille'],
  tournedos: ['ossenhaas'],
  eendenborst: ['eend'],
  ribbetjes: ['spareribs'],
  pizza: ['pinsa'],
  garnaal: ['garnalen', 'scampi'],
  garnalen: ['scampi'],
  gamba: ['garnalen', 'scampi'],
  wijnkaart: ['wijnen'],
  champignon: ['paddenstoel'],
  paddestoel: ['paddenstoel'],
  frikandellen: ['frikandel'],
  stokbrood: ['butter & bread', 'desembolletje'],
  carpacio: ['carpaccio'], // zo tik je het al snel
  capaccio: ['carpaccio'],
  biterbal: ['bitterbal'],
  flamkuchen: ['flammkuchen'],
  gnochi: ['gnocchi'],
  sateh: ['sate'],
  ceasar: ['caesar'],
  cesar: ['caesar'],
  steak: ['biefstuk', 'ossenhaas'],
  vis: ['zalm', 'forel', 'tonijn', 'heilbot', 'zeewolf', 'scampi', 'garnalen', 'coquille'],
  ijs: ['roomijs'],
  ijsje: ['vanille-ijs', 'soorten ijs'],
  borrelplank: ['charcuterie', 'bittergarnituur'],
  water: ['sourcy', 'pellegrino', 'karaf'],
  bruisend: ['sourcy', 'pellegrino'],
  bruiswater: ['sourcy', 'pellegrino'],
  spa: ['sourcy', 'pellegrino'],
  sap: ['appelsap'],
  sinaasappelsap: ['jus dorange'],
  ijsthee: ['ice tea', 'peach tea'],
  icetea: ['ice tea', 'peach tea'],
  'ice-tea': ['ice tea', 'peach tea'],
  muntthee: ['munt thee', 'gember of munt'], // verse thee
  gemberthee: ['munt thee', 'gember of munt'],
  '7up': ['7-up'],
  seven: ['7-up'],
  bitterlemon: ['bitter lemon'],
  gingerbeer: ['ginger beer'],
  sprite: ['7-up'],
  fanta: ['sisi'],
  coca: ['pepsi'],
  zero: ['pepsi'],
  light: ['pepsi'],
  sinas: ['sisi'],
  koffie: ['espresso', 'ristretto', 'doppio', 'cappuccino', 'melange', 'macchiato'],
  gewone: ['koffie creme'],
  zwarte: ['koffie creme'],
  espresso: ['doppio', 'ristretto'],
  expresso: ['espresso', 'doppio', 'ristretto'],
  dopio: ['doppio'],
  cappucino: ['cappuccino'],
  cappucinno: ['cappuccino'],
  capuccino: ['cappuccino'],
  capucino: ['cappuccino'],
  kapucino: ['cappuccino'],
  machiato: ['macchiato'],
  ierse: ['irish'],
  italiaanse: ['italian'],
  spaanse: ['spanish'],
  franse: ['french'],
  gluhwijn: ['gluhwein'],
  gluwijn: ['gluhwein'],
  gluwein: ['gluhwein'],
  winterdrank: ['winter specials'],
  chocolademelk: ['chocomel'],
  chocomelk: ['chocomel'],
  wodka: ['vodka'],
  whisky: ['whiskey'],
  whiskey: ['whisky'],
  bubbels: ['spumante', 'cava', 'prosecco'],
  proseco: ['prosecco'],
  chardonay: ['chardonnay'],
  moijto: ['mojito'],
  neipa: ['new england'],
  dipa: ['double ipa', 'double new england'],
  geuze: ['gueuze', 'lambiek'],
  gueuze: ['geuze', 'lambiek'],
  ipas: ['ipa'],
  pilsje: ['pils'],
  lokale: ['lokaal'],
  donkere: ['donker'],
  donkerbier: ['donker'],
  bruine: ['bruin'],
  dubbelbier: ['dubbel'],
  dubbele: ['double', 'doppio'],
  quadruppel: ['quadrupel'],
  kwadrupel: ['quadrupel'],
  trappisten: ['trappist'],
  latrappe: ['la trappe'],
  trape: ['trappe'],
  duivel: ['duvel'],
  bockbier: ['bokbier'],
  herfstbok: ['bokbier'],
  kriekbier: ['kriek'],
  rookbier: ['gerookte', 'smoked'],
  nieuwste: ['nieuwe'],
  blikbier: ['blik'],
  // smaken staan op een etiket vaak in het Engels
  frambo: ['framboos', 'framboise', 'raspberry'],
  aardbei: ['strawberry'],
  perzik: ['peach'],
  citroen: ['lemon', 'limoncello'],
  limoen: ['lime'],
  passievrucht: ['passion'],
  ananas: ['pineapple'],
  kokos: ['coconut', 'coco'],
  flesje: ['fles'],
  flessen: ['fles'],
  blikje: ['blik'],
  hoppig: ['ipa', 'hoppy'],
  trippel: ['tripel'],
  tripple: ['tripel'],
  guiness: ['guinness'],
  weizenbier: ['weizen'],
  weissbier: ['weizen'],
  weissbeer: ['weizen'],
  ginnes: ['guinness'],
  kerst: ['christmas', 'xmas', 'noel', 'winterbier'],
};

// Op de kaart staan geen allergenen. Wie op 'pinda' zoekt en 'geen gerechten gevonden' leest, kan denken dat er nergens
// pinda in zit. Bij deze woorden zeggen we dus wat het zoekvak wel en niet doet.
const NAAR_ALLERGIE = 'all?erg|allegi|intoll?eran|overgevoelig'; // 'garnalenallergie'
const ALLERGIE = new RegExp(`${NAAR_ALLERGIE}|(zout|suiker|vet|koolhydra(at|ten)|eiwit)-?(arm|loos|vrij)|^(dieet|dietary|diat$|glut|[cz](oe|o|e)lia[ck]|unvertrag|la[ck]?to[sz]|melk|koemelk|kuhmilch|milch$|milch(eiw|prod)|dairy|zuivel`
  + '|pinda|aardno|noot$|nootjes?$|noten|hazelno|walno|paran|pecan|cashew|amandel|pistach|macadamia|pijnboom|nuss|erdnuss|haselnuss|walnuss|pekann|pistaz|pinien|schalenfr|mandeln?$'
  + '|tarwe(?!bier)|soja|soy|ei$|eitjes?$|eieren|eivrij|eiern?$|eiwit|kippenei|huhnerei|zeevrucht|seafood|meeresfr|schaaldier|schelpdier|weekdier|krebstier|krustentier|weichtier|crustacean|mollus|shellfish|(bleek|knol)?selder|(knollen)?sellerie|cele(ry|riac)'
  + '|mosterd|senf$|mustard|sesam|sulfi|sulph|zwavel|schwefel|lupin|histamin|fodmap|fru[ck]tos|gelatine|koolhydra|kohlenhydrat|keto|pes[ck]?[aeo]tar|flexitar|vegan|plantaardig|plant-based|pflanzlich|halal|haram|islam|kosher|koosjer|diabet|zwanger|schwanger|pregnan)');
/** Alleen bij de gerechten: op de bierkaart zijn weizen, rye en barley een soort bier, en 'diet' hoort daar bij cola */
const GRAAN = /^(roggen?|gerste?|haver|spelt|kamut|weizen|hafer|dinkel|wheat|rye|barley|oats?|graan|granen|getreide|diet|carbs?)$/;
/** Niet op de bierkaart: daar bestaan een milk stout en een nut brown ale */
const SMAAK = /^(milk|(tree-)?nuts?|peanuts?|hazelnuts?|walnuts?|almonds?|eggs?)$/;
/** 'Visvrij', 'eifrei', 'nut-free': daar horen nooit juist de gerechten met vis, ei of noten bij te staan */
const vrijVan = (w) => /..(vrije?|freie?s?|free)$/.test(w) && !/^al[ck]ohol/.test(w);
const loos = (w) => /..lo(os|ze)$/.test(w) && !/^al[ck]ohol/.test(w); // visloos
/** 'Zonder ui' op de menukaart: het zoekvak kent alleen de woorden op de kaart, niet wat er niet in zit */
const NIET = new Set(['zonder', 'geen', 'niet', 'ohne', 'kein', 'keine', 'keinen', 'nicht', 'no', 'not', 'without', 'dont', 'cant', 'except', 'niks', 'niets', 'behalve', 'vrij', 'frei', 'free']);
const zonderIets = (woorden, kaart) => kaart === 'gerecht' && woorden.length > 1 && woorden.some((w) => NIET.has(w));
/** Schaal- en weekdieren zijn een gerecht én een allergeen. Staat er niets van op de kaart, dan komt de uitleg over allergenen erbij */
export const ZEEVRUCHT = /^(kreeft|rivierkreeft|langoust|calamar|krab|mossel|oester|inktvis|octopus|krebs|muschel|auster|tintenfisch|crab|lobster|mussel|oyster|squid)/;
const DRANK = new Set(['drank', 'dranken', 'drankje', 'drankjes', 'drinken', 'drankenkaart', 'alcohol', 'limonade', 'wodka', 'vodka', 'bier', 'bieren', 'biertje', 'biertjes', 'speciaalbier', 'bierkaart',
  'chocolademelk', 'chocomelk', 'chocomel', 'muntthee', 'gemberthee', 'ijsthee', 'icetea', 'sinas', 'fanta', 'sprite', 'bubbels', 'gluhwijn', 'wijntje', 'wijntjes',
  'wijn', 'wijnen', 'wijnkaart', 'cocktail', 'cocktails', 'mocktail', 'mocktails', 'prosecco', 'champagne', 'gin', 'whisky', 'cola', 'fris', 'frisdrank',
  'rose', 'port', 'spritz', 'aperol', 'whiskey', 'rum', 'likeur', 'alcoholvrij', 'alcoholvrije', 'koffie', 'cappuccino', 'cappucino', 'capuccino', 'capucino',
  'espresso', 'thee', 'spa', 'sap', 'water', 'pils', 'pilsje', 'tripel', 'ipa', 'sanctus', 'mordax', 'equinox', 'fusion']);

/** 'allergie', 'drank' of '': gaat de zoekvraag over iets wat niet op de kaart staat? kaart: zie zonderVulling */
export function vraagOver(woorden, kaart = 'gerecht') {
  if (zonderIets(woorden, kaart) || woorden.some((w) => ALLERGIE.test(w) || vrijVan(w) || (kaart !== 'bier' && SMAAK.test(w)) || (kaart === 'gerecht' && (GRAAN.test(w) || loos(w))))) return 'allergie';
  return woorden.some((w) => nl(w).split(' ').some((x) => DRANK.has(x))) ? 'drank' : '';
}

// Op de bierkaart gaan deze woorden bijna altijd over een ander drankje, ook als er een bier met cola of koffie is
const GEEN_BIER = new Set(['cola', 'fris', 'frisdrank', 'limonade', 'wijn', 'wijnen', 'water', 'thee', 'koffie', 'cocktail', 'cocktails', 'mocktail', 'mocktails', 'prosecco', 'champagne', 'sap', 'spa']);
const HUISBIER = ['sanctus', 'fusion', 'mordax', 'equinox'];
/** Zoekt iemand op de bierkaart een ander drankje? 'Een glas cola' wel, 'koffie stout' en 'bier met koffie' niet: dat is echt een bier */
export function zoektAnders(woorden) {
  const over = zonderVulling(woorden, 'bier');
  return over.length > 0 && over.every((w) => nl(w).split(' ').some((x) => GEEN_BIER.has(x))) && !woorden.some((w) => nl(w).includes('bier'));
}
/** De namen van ons eigen bier in een zoekvraag: 'heb je Sanctus Mord' → ['sanctus', 'mordax'] */
export const huisbieren = (woorden) => HUISBIER.filter((h) => woorden.some((w) => nl(w).includes(h) || (w.length > 3 && h.startsWith(w))));
/** Alcoholvrij, glutenvrij of 5% is een eis: dan is een ander bier van ons geen antwoord */
export const isEis = (woorden) => vraagOver(woorden, 'bier') === 'allergie' || woorden.some((w) => /^al[ck]ohol-?(vrij|arm|frei|free)|^[\d.,]+%$|^0+([.,]\d+)?$|^(nul|zero)$/.test(nl(w)));
/** Welke daarvan niet op de lijst staan, als begin van een zin: 'Sanctus Mordax zit'. We noemen het bier, zodat de zin altijd klopt */
export function mistHuisbier(namen, opDeLijst) {
  const soorten = namen.filter((h) => h !== 'sanctus');
  if (!soorten.length) return namen.length && !opDeLijst('sanctus') ? 'Ons eigen bier zit' : '';
  const weg = soorten.filter((h) => !opDeLijst(h)).map((h) => `Sanctus ${h[0].toUpperCase()}${h.slice(1)}`);
  return weg.length ? `${weg.join(', ').replace(/, ([^,]*)$/, ' en $1')} ${weg.length > 1 ? 'zitten' : 'zit'}` : '';
}

const OVER_ALLERGIE = new RegExp(NAAR_ALLERGIE);
const veilig = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const beginVanWoord = (w, tekst) => new RegExp(`(^|[^a-z0-9])${veilig(w)}`).test(tekst);
// Deze woorden tellen alleen als heel woord: gin is geen ginger ale, spa geen Spanish coffee, sap geen saperavi, 'TAP05' niet van de tap,
// vatgerijpt niet van het vat, 'op = op' geen Opera en alcohol niet alcoholvrij. Ente is geen groente en Rind geen tamarinde
const HEEL = new Set(['gin', 'spa', 'sap', 'tap', 'vat', 'op', 'alcohol', 'ente', 'rind']);
const OOK_LIJST = Object.entries(OOK);
// Wie nog aan het typen is ('hambur'), vindt het ook al. Behalve hier: kers is fruit en geen begin van kerst, een dubbel geen
// double IPA, en vandeStreek een brouwerij
const GEEN_BEGIN = new Set(['kers', 'dubbel', 'streek']);
const heelWoord = (w, tekst) => new RegExp(`(^|[^a-z0-9])${veilig(w)}($|[^a-z0-9])`).test(tekst);
const losGetal = (w, tekst) => new RegExp(`(^|[^a-z0-9,.])${w}($|[^a-z0-9,.%])`).test(tekst);
/** '8%' is precies 8%: geen 5,8% en geen tap 8 */
function percentage(w, tekst) {
  const n = w.slice(0, -1).replace('.', ',').replace(/,0$/, '');
  return new RegExp(`(^|[^0-9,.])${n}%`).test(tekst);
}
/** 0.0, 0% en 'Heineken 00': het staat in de naam, of het is een alcoholvrij bier zonder een percentage als 0,5% erbij */
const nulProcent = (tekst) => /(^|[^0-9,.])0[.,]0+($|[^0-9])/.test(tekst) || (/alcoholarm/.test(tekst) && !/(^|[^0-9,.])0[.,]\d*[1-9]\d*%/.test(tekst));

/** Past één zoekwoord bij de (genormaliseerde) tekst van een gerecht? */
export function past(woord, tekst) {
  // Een kort woord telt alleen aan het begin van een woord: 'vis' is geen ansjovis, 'ui' geen fruit. Ook 'cola' is geen rucola
  // Een getal is een tapnummer of hoort bij een naam: 'tap 1' is niet ook tap 12
  if (woord.includes('|')) return woord.split('|').some((w) => past(w, tekst)); // een van deze woorden
  if (vrijVan(woord) || loos(woord) || OVER_ALLERGIE.test(woord)) return tekst.includes(woord);
  if (/^0+([.,]0+)?%?$/.test(woord)) return nulProcent(tekst);
  if (/^\d+([.,]\d+)?%$/.test(woord)) return percentage(woord, tekst);
  if (/^\d{1,2}$/.test(woord)) return losGetal(woord, tekst);
  const vertaald = VERTAAL.get(woord);
  if (HEEL.has(woord)) { if (heelWoord(woord, tekst)) return true; }
  else if (woord === 'wein') { if (/wein($|[^a-z])/.test(tekst)) return true; } // wel Glühwein, niet 'weinig alcohol'
  else if (woord.length <= 3 || DRANK.has(woord) ? beginVanWoord(woord, tekst) : tekst.includes(woord)) return true;
  if (vertaald && vertaald.split(' ').every((w) => past(w, tekst))) return true;
  if (woord.length > 4 && woord.endsWith('s') && tekst.includes(woord.slice(0, -1))) return true; // burgers → burger
  if (woord.length > 6 && woord.endsWith('en') && tekst.includes(woord.slice(0, -2))) return true; // bokbieren → bokbier
  const klein = woord.length > 5 && woord.length < 30 && !woord.startsWith('broodje') && /^(.{4,}?)t?jes?$/.exec(woord)?.[1]; // witbiertje → witbier, biefstukje → biefstuk
  if (klein && past(klein, tekst)) return true;
  return OOK_LIJST.some(([sleutel, ook]) => (woord.startsWith(sleutel) || (woord.length > 3 && !GEEN_BEGIN.has(woord) && sleutel.startsWith(woord)))
    && ook.some((w) => tekst.includes(w)));
}
