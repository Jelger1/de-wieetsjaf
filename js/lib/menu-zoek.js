// Zoeken op de menukaart, de drankenkaart en de bierkaart. Gasten tikken vaak een ander woord in dan er op de kaart staat ('patat',
// 'kindermenu', 'spa'), of ze zoeken iets waar de kaart geen antwoord op geeft: allergenen, of op de menukaart een drankje.
// Zonder DOM, dus los te testen.

/** Kleine letters, zonder accenten en apostrofs: tosti's vind je ook met 'tostis' en andersom. */
export const normaliseer = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’‘]/g, '');
/** Leestekens om een woord heen tellen niet mee: 'tripel?' is gewoon tripel */
export const zoekwoorden = (s) => normaliseer(s).split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean);
/** 'Iets met vis', 'kopje koffie': deze woorden zeggen niet wat je zoekt. Typ je alleen zo'n woord, dan telt het wel. */
const VULLING = ['van', 'voor', 'de', 'het', 'een', 'uit', 'op', 'in', 'met', 'en', 'iets', 'wat', 'welk', 'welke', 'is', 'er', 'nu', 'te', 'per', 'zit', 'zitten', 'staat', 'hebben', 'jullie', 'lekker', 'lekkere', 'glas', 'glaasje', 'kop', 'kopje'];
/** Op de bierkaart is alles bier. Op de drankenkaart juist niet: 'alcoholvrij bier' vindt daar niets, en dan wijzen we naar de bierkaart. */
const VULLING_PER_KAART = {
  bier: ['bier', 'bieren', 'biertje', 'biertjes', 'speciaalbier', 'speciaalbieren', 'speciaalbiertje', 'nummer'],
  drankje: ['fles', 'flesje', 'flessen', 'drank', 'dranken', 'drankje', 'drankjes', 'drinken'],
  gerecht: ['gerecht', 'gerechten', 'eten', 'dag'], // soep van de dag
};
/** Alleen 'drankjes' of 'iets te eten' getypt: dat is de hele kaart */
const ALLES = new Set(['drank', 'dranken', 'drankje', 'drankjes', 'drinken', 'gerecht', 'gerechten', 'eten']);
/** Twee woorden die samen één ding zeggen */
const SAMEN = [[/\b(zonder alcohol|alcohol (vrije?|arme?))(?= |$)/, 'alcoholvrij'], [/\bzonder vlees(?= |$)/, 'vegetarisch']];
/** kaart: 'bier', 'drankje' of 'gerecht' (data-een op het zoekvak) */
export function zonderVulling(getypt, kaart) {
  const woorden = SAMEN.reduce((s, [samen, een]) => s.replace(samen, een), getypt.join(' ')).split(' ').filter(Boolean);
  const eigen = VULLING_PER_KAART[kaart] || [];
  const weg = new Set([...VULLING, ...eigen]);
  const rest = woorden.filter((w) => !weg.has(w));
  if (rest.length) return rest;
  return woorden.some((w) => ALLES.has(w) && eigen.includes(w)) ? [] : woorden.slice(-1);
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
  'g-alcoholarm-alcoholvrij': 'alcoholvrije alcoholarme zonder weinig laag lage alcohol licht lichte 0.0 0,0 nul',
  // menukaart
  kids: 'kinderen kindermenu kidsmenu kinderkaart',
  desserts: 'toetjes nagerechten',
  borrel: 'borrelhapjes snacks',
  'g-vlees': 'hoofdgerechten vleesgerechten',
  'g-vis': 'hoofdgerechten',
  'g-vegetarisch': 'hoofdgerechten',
  'g-specials': 'hoofdgerechten',
};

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
  rundvlees: ['runder', 'biefstuk', 'ossenhaas'],
  tournedos: ['ossenhaas'],
  eendenborst: ['eend'],
  ribbetjes: ['spareribs'],
  pizza: ['pinsa'],
  garnaal: ['garnalen', 'scampi'],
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
  '00': ['0.0'],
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
const ALLERGIE = new RegExp('allerg|intoleran|^(dieet|gluten|coeliak|lactose|melk|koemelk|zuivel|pinda|noot$|noten|nootjes|hazelno|walno|pecan|cashew|amandel|pistache|pijnboom'
  + '|tarwe|soja|soya|ei$|eieren|eivrij|schaaldier|schelpdier|weekdier|selder|mosterd|sesam|sulfiet|zwavel|lupine|histamine|vegan|plantaardig|halal)');
const DRANK = new Set(['drank', 'dranken', 'drankje', 'drankjes', 'drinken', 'drankenkaart', 'alcohol', 'limonade', 'wodka', 'vodka', 'bier', 'bieren', 'biertje', 'biertjes', 'speciaalbier', 'bierkaart',
  'wijn', 'wijnen', 'wijnkaart', 'cocktail', 'cocktails', 'mocktail', 'mocktails', 'prosecco', 'champagne', 'gin', 'whisky', 'cola', 'fris', 'frisdrank',
  'rose', 'port', 'spritz', 'aperol', 'whiskey', 'rum', 'likeur', 'alcoholvrij', 'alcoholvrije', 'koffie', 'cappuccino', 'cappucino', 'capuccino', 'capucino',
  'espresso', 'thee', 'spa', 'sap', 'water', 'pils', 'pilsje', 'tripel', 'ipa', 'sanctus', 'mordax', 'equinox', 'fusion']);

/** 'allergie', 'drank' of '': gaat de zoekvraag over iets wat niet op de kaart staat? */
export function vraagOver(woorden) {
  if (woorden.some((w) => ALLERGIE.test(w))) return 'allergie';
  return woorden.some((w) => DRANK.has(w)) ? 'drank' : '';
}

// Op de bierkaart gaan deze woorden bijna altijd over een ander drankje, ook als er een bier met cola of koffie is
const GEEN_BIER = new Set(['cola', 'fris', 'frisdrank', 'limonade', 'wijn', 'wijnen', 'water', 'thee', 'koffie', 'cocktail', 'cocktails', 'mocktail', 'mocktails', 'prosecco', 'champagne', 'sap', 'spa']);
const HUISBIER = ['sanctus', 'fusion', 'mordax', 'equinox'];
/** 'elders' (zoekt een ander drankje), 'huisbier' (ons eigen bier, dat nu niet op de tap zit) of ''. gevonden: het aantal bieren in beeld */
export function bijBier(woorden, gevonden) {
  if (gevonden) return woorden.some((w) => GEEN_BIER.has(w)) && !woorden.some((w) => w.includes('bier')) ? 'elders' : '';
  return woorden.some((w) => w.length > 3 && HUISBIER.some((h) => h.startsWith(w))) ? 'huisbier' : '';
}

const veilig = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const beginVanWoord = (w, tekst) => new RegExp(`(^|[^a-z0-9])${veilig(w)}`).test(tekst);
// Deze woorden tellen alleen als heel woord: gin is geen ginger ale, spa geen Spanish coffee, sap geen saperavi, 'TAP05' niet van de tap,
// vatgerijpt niet van het vat, 'op = op' geen Opera en alcohol niet alcoholvrij
const HEEL = new Set(['gin', 'spa', 'sap', 'tap', 'vat', 'op', 'alcohol']);
const OOK_LIJST = Object.entries(OOK);
// Wie nog aan het typen is ('hambur'), vindt het ook al. Behalve hier: kers is fruit en geen begin van kerst, een dubbel geen
// double IPA, en vandeStreek een brouwerij
const GEEN_BEGIN = new Set(['kers', 'dubbel', 'streek']);
const heelWoord = (w, tekst) => new RegExp(`(^|[^a-z0-9])${veilig(w)}($|[^a-z0-9])`).test(tekst);

/** Past één zoekwoord bij de (genormaliseerde) tekst van een gerecht? */
export function past(woord, tekst) {
  // Een kort woord telt alleen aan het begin van een woord: 'vis' is geen ansjovis, 'ui' geen fruit. Ook 'cola' is geen rucola
  // Een getal is een tapnummer of hoort bij een naam: 'tap 1' is niet ook tap 12
  if (HEEL.has(woord) || /^\d{1,2}$/.test(woord)) { if (heelWoord(woord, tekst)) return true; }
  else if (woord.length <= 3 || DRANK.has(woord) ? beginVanWoord(woord, tekst) : tekst.includes(woord)) return true;
  if (woord.length > 4 && woord.endsWith('s') && tekst.includes(woord.slice(0, -1))) return true; // burgers → burger
  if (woord.length > 6 && woord.endsWith('en') && tekst.includes(woord.slice(0, -2))) return true; // bokbieren → bokbier
  const klein = woord.length > 5 && !woord.startsWith('broodje') && /^(.{4,}?)t?jes?$/.exec(woord)?.[1]; // witbiertje → witbier, biefstukje → biefstuk
  if (klein && past(klein, tekst)) return true;
  return OOK_LIJST.some(([sleutel, ook]) => (woord.startsWith(sleutel) || (woord.length > 3 && !GEEN_BEGIN.has(woord) && sleutel.startsWith(woord)))
    && ook.some((w) => tekst.includes(w)));
}
