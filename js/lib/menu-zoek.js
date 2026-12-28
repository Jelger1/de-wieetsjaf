// Zoeken op de menukaart, de drankenkaart en de bierkaart. Gasten tikken vaak een ander woord in dan er op de kaart staat ('patat',
// 'kindermenu', 'spa'), of ze zoeken iets waar de kaart geen antwoord op geeft: allergenen, of op de menukaart een drankje.
// Zonder DOM, dus los te testen.

/** Kleine letters, zonder accenten en apostrofs: tosti's vind je ook met 'tostis' en andersom. */
export const normaliseer = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’‘]/g, '');
export const zoekwoorden = (s) => normaliseer(s).split(/\s+/).filter(Boolean);
/** 'Iets met vis', 'kopje koffie': deze woorden zeggen niet wat je zoekt. Typ je alleen zo'n woord, dan telt het wel. */
const VULLING = ['van', 'de', 'het', 'een', 'uit', 'op', 'in', 'met', 'en', 'iets', 'wat', 'welke', 'is', 'er', 'per', 'glas', 'glaasje', 'kopje'];
/** Op de bierkaart is alles bier. Op de drankenkaart juist niet: 'alcoholvrij bier' vindt daar niets, en dan wijzen we naar de bierkaart. */
const VULLING_PER_KAART = { bier: ['bier', 'bieren', 'biertje', 'biertjes', 'speciaalbier'], drankje: ['fles'] };
/** kaart: 'bier', 'drankje' of 'gerecht' (data-een op het zoekvak) */
export function zonderVulling(woorden, kaart) {
  const weg = new Set([...VULLING, ...(VULLING_PER_KAART[kaart] || [])]);
  const rest = woorden.filter((w) => !weg.has(w));
  return rest.length ? rest : woorden.slice(-1);
}

/** Woorden bij een heel onderdeel van de kaart: het id van de kaart ('kids') of van het kopje ('g-vlees'). */
export const BIJ_ONDERDEEL = {
  // drankenkaart
  winter: 'seizoen',
  'g-speciale-koffies': 'koffie met alcohol',
  fris: 'frisdrank alcoholvrij alcoholvrije',
  bier: 'bieren biertje speciaalbier',
  wijn: 'wijnen wijntje',
  'g-wijn-aperitief': 'bubbels mousserend prosecco champagne',
  'g-wijn-wit': 'witte wijn',
  'g-wijn-rood': 'rode wijn',
  mocktails: 'alcoholvrij alcoholvrije cocktails zonder alcohol',
  // bierkaart (de kopjes komen uit Untappd)
  tap: 'bieren biertjes speciaalbieren tapbier vers van het vat',
  fridge: 'bieren biertjes speciaalbieren',
  'g-laatste-kans': 'op = op op=op',
  'g-sours': 'zuur zure',
  'g-wit-weizen': 'witbier tarwebier',
  'g-stout-porter': 'donker zwart',
  'g-barrel-aged': 'vatgerijpt whisky',
  'g-kriek-fruitbier': 'kersen kersenbier fruitig zoet',
  'g-om-te-delen': 'grote fles',
  'g-alcoholarm-alcoholvrij': 'alcoholvrije alcoholarme zonder alcohol 0.0 0,0 nul',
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
  patat: ['friet'],
  frietjes: ['friet'],
  kroketten: ['kroket'],
  kaasplank: ['kaasplateau'],
  ceasar: ['caesar'],
  cesar: ['caesar'],
  steak: ['biefstuk', 'ossenhaas'],
  vis: ['zalm', 'forel', 'tonijn', 'heilbot', 'zeewolf', 'scampi', 'garnalen', 'coquille'],
  ijs: ['roomijs'],
  borrelplank: ['charcuterie', 'bittergarnituur'],
  water: ['sourcy', 'pellegrino', 'karaf'],
  spa: ['sourcy', 'pellegrino'],
  sap: ['appelsap'],
  sinaasappelsap: ['jus dorange'],
  ijsthee: ['ice tea', 'peach tea'],
  icetea: ['ice tea', 'peach tea'],
  'ice-tea': ['ice tea', 'peach tea'],
  muntthee: ['munt thee'],
  gemberthee: ['gember & munt'],
  '7up': ['7-up'],
  sprite: ['7-up'],
  fanta: ['sisi'],
  coca: ['pepsi'],
  zero: ['pepsi'],
  light: ['pepsi'],
  sinas: ['sisi'],
  koffie: ['espresso', 'ristretto', 'doppio', 'cappuccino', 'melange', 'macchiato'],
  cappucino: ['cappuccino'], // zo tik je het al snel
  capuccino: ['cappuccino'],
  capucino: ['cappuccino'],
  chocolademelk: ['chocomel'],
  chocomelk: ['chocomel'],
  whisky: ['whiskey'],
  whiskey: ['whisky'],
  bubbels: ['spumante', 'cava', 'prosecco'],
  neipa: ['new england'],
  dipa: ['double ipa', 'double new england'],
  geuze: ['gueuze', 'lambiek'],
  gueuze: ['geuze', 'lambiek'],
  ipas: ['ipa'],
  pilsje: ['pils'],
  lokale: ['lokaal'],
  donkere: ['donker'],
  zwaar: ['sterk', 'quadrupel', 'imperial'],
  zware: ['sterk', 'quadrupel', 'imperial'],
  trappisten: ['trappist'],
  bockbier: ['bokbier'],
  frambo: ['framboos', 'framboise'],
  flesje: ['fles'],
  blikje: ['blik'],
  hoppig: ['ipa', 'hoppy'],
  trippel: ['tripel'],
  tripple: ['tripel'],
  guiness: ['guinness'],
  weizenbier: ['weizen'],
  weissbier: ['weizen'],
  kerst: ['christmas', 'xmas', 'noel', 'winterbier'],
};

// Op de kaart staan geen allergenen. Wie op 'pinda' zoekt en 'geen gerechten gevonden' leest, kan denken dat er nergens
// pinda in zit. Bij deze woorden zeggen we dus wat het zoekvak wel en niet doet.
const ALLERGIE = new RegExp('allerg|intoleran|^(dieet|gluten|coeliak|lactose|melk|koemelk|zuivel|pinda|noot$|noten|nootjes|hazelno|walno|pecan|cashew|amandel|pistache|pijnboom'
  + '|tarwe|soja|soya|ei$|eieren|eivrij|schaaldier|schelpdier|weekdier|selder|mosterd|sesam|sulfiet|zwavel|lupine|histamine|vegan|plantaardig|halal)');
const DRANK = new Set(['drank', 'dranken', 'drankje', 'drankjes', 'drankenkaart', 'bier', 'bieren', 'biertje', 'biertjes', 'speciaalbier', 'bierkaart',
  'wijn', 'wijnen', 'wijnkaart', 'cocktail', 'cocktails', 'mocktail', 'mocktails', 'prosecco', 'champagne', 'gin', 'whisky', 'cola', 'fris', 'frisdrank',
  'rose', 'port', 'spritz', 'aperol', 'whiskey', 'rum', 'likeur', 'alcoholvrij', 'alcoholvrije', 'koffie', 'cappuccino', 'cappucino', 'capuccino', 'capucino',
  'espresso', 'thee', 'spa', 'sap', 'water', 'pils', 'pilsje', 'tripel', 'ipa', 'sanctus', 'mordax', 'equinox', 'fusion']);

/** 'allergie', 'drank' of '': gaat de zoekvraag over iets wat niet op de kaart staat? */
export function vraagOver(woorden) {
  if (woorden.some((w) => ALLERGIE.test(w))) return 'allergie';
  return woorden.some((w) => DRANK.has(w)) ? 'drank' : '';
}

const veilig = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const beginVanWoord = (w, tekst) => new RegExp(`(^|[^a-z0-9])${veilig(w)}`).test(tekst);
// Deze woorden tellen alleen als heel woord: gin is geen ginger ale, spa geen Spanish coffee, sap geen saperavi en 'TAP05' niet van de tap
const HEEL = new Set(['gin', 'spa', 'sap', 'tap']);
const heelWoord = (w, tekst) => new RegExp(`(^|[^a-z0-9])${veilig(w)}($|[^a-z0-9])`).test(tekst);

/** Past één zoekwoord bij de (genormaliseerde) tekst van een gerecht? */
export function past(woord, tekst) {
  // Een kort woord telt alleen aan het begin van een woord: 'vis' is geen ansjovis, 'ui' geen fruit. Ook 'cola' is geen rucola
  // Een getal is een tapnummer of hoort bij een naam: 'tap 1' is niet ook tap 12
  if (HEEL.has(woord) || /^\d{1,2}$/.test(woord)) { if (heelWoord(woord, tekst)) return true; }
  else if (woord.length <= 3 || DRANK.has(woord) ? beginVanWoord(woord, tekst) : tekst.includes(woord)) return true;
  if (woord.length > 4 && woord.endsWith('s') && tekst.includes(woord.slice(0, -1))) return true; // burgers → burger
  if (woord.length > 6 && woord.endsWith('en') && tekst.includes(woord.slice(0, -2))) return true; // bokbieren → bokbier
  // Wie nog aan het typen is ('hambur'), vindt het ook al. Behalve bij 'kers': dat is fruit, en geen begin van kerst
  return Object.entries(OOK).some(([sleutel, ook]) => (woord.startsWith(sleutel) || (woord.length > 3 && woord !== 'kers' && sleutel.startsWith(woord)))
    && ook.some((w) => tekst.includes(w)));
}
