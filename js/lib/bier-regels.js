// Regels voor de bierkaart. De zaak houdt de tap en de fridge bij in Untappd; hier staat hoe die lijst op de site komt.
// Gedeeld door de serverfunctie (api/lib/untappd.mjs), het ophalen bij de bouw (scripts/inhoud-ophalen.mjs), de pagina's, het
// bijwerken in de browser (js/modules/bierkaart.js) en de tests. Geen afhankelijkheden, geen DOM.
//
// Vorm (data/bierkaart.json, en /bierkaart.json op de site):
//   { opgehaald, afdruk, menus: [{ naam, bijgewerkt, groepen: [{ naam, uitleg?, bieren: [bier] }] }] }
//   bier: { id?, tap?, naam, brouwerij?, plaats?, land?, stijl?, abv?, prijzen?: [{ maat, prijs }], sinds? }

export const NIEUW_DAGEN = 14;

/** Tekst van buiten: zonder html en stuurtekens, en niet langer dan nodig */
export function schoonTekst(v, max = 120) {
  if (v == null) return '';
  const s = String(v);
  // eslint-disable-next-line no-control-regex
  if (!/[<\u0000-\u001f\u007f]|[^\S ]| {2}|^ | $/.test(s)) return s.slice(0, max); // bijna altijd is er niets op te schonen
  // eslint-disable-next-line no-control-regex
  return s.replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
/** '서울브루어리ㅣSEOUL BREWERY' → 'SEOUL BREWERY': ons lettertype heeft alleen Latijnse letters. Staat er niets anders, dan blijft het zo. */
const latijn = (s) => {
  // Gewone letters herkennen we zonder de tabellen van alle schriften: die laden kost meer rekentijd dan de rest samen
  const gewoon = /^[\u0020-\u024f‐-―‘-”…™]*$/.test(s);
  const kort = (gewoon ? s : s.replace(/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]+/gu, '').replace(/\s+/g, ' ')).replace(/^[\s|ㅣ/·-]+|[\s|ㅣ/·-]+$/g, '');
  return (gewoon ? /[A-Za-zÀ-ÖØ-öø-ɏ]{2}/ : /\p{Script=Latin}{2}/u).test(kort) ? kort : s;
};
const getal = (v, min, max) => {
  const n = typeof v === 'string' && v.trim() ? Number(v.replace(',', '.')) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : null;
};
/** De zomertijd begint en eindigt op de laatste zondag van maart en oktober, om 01.00 uur UTC */
const laatsteZondag = (jaar, maand) => { const d = new Date(Date.UTC(jaar, maand + 1, 0, 1)); return d.setUTCDate(d.getUTCDate() - d.getUTCDay()); };
/** De datum in Kerkrade, als JJJJ-MM-DD. Zelf uitgerekend: Intl.DateTimeFormat starten kost al de helft van de 10 ms die de gratis server per vraag krijgt. */
export function dag(v) {
  const t = Date.parse(v);
  if (!t) return '';
  const jaar = new Date(t).getUTCFullYear();
  const zomer = t >= laatsteZondag(jaar, 2) && t < laatsteZondag(jaar, 9);
  return new Date(t + (zomer ? 2 : 1) * 36e5).toISOString().slice(0, 10);
}
/** Alleen velden met een waarde */
const gevuld = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)));

function bierUitUntappd(x) {
  const naam = latijn(schoonTekst(x?.name));
  if (!naam || x.hidden === true) return null;
  const prijzen = (Array.isArray(x.containers) ? x.containers : [])
    .filter((c) => !c?.currency || c.currency === 'EUR')
    .map((c) => ({ maat: schoonTekst(c?.container_size?.name || c?.name, 40), prijs: getal(c?.price, 0.01, 500) }))
    .filter((c) => c.prijs != null).slice(0, 4);
  return gevuld({
    id: Number.isInteger(x.untappd_id) && x.untappd_id > 0 ? x.untappd_id : null,
    tap: schoonTekst(x.tap_number, 6),
    naam,
    brouwerij: latijn(schoonTekst(x.brewery)),
    plaats: schoonTekst(x.brewery_location, 80),
    land: schoonTekst(x.brewery_country, 40),
    stijl: schoonTekst(x.style, 80),
    // 0 betekent in Untappd vaak 'niet ingevuld'. Dan geldt het percentage dat Untappd zelf kent; weet die het ook niet, dan zeggen we niets
    abv: getal(x.abv, 0.1, 80) ?? getal(x.original_abv, 0.1, 80),
    prijzen,
    sinds: dag(x.created_at),
  });
}

/** Eén menu uit Untappd (GET /menus/<id>?full=true) naar onze eigen vorm */
export function menuUitUntappd(json) {
  const m = json?.menu ?? json;
  if (!m || !Array.isArray(m.sections)) throw new Error('Onverwacht antwoord van Untappd: geen menu met secties.');
  return {
    naam: schoonTekst(m.name, 80),
    bijgewerkt: dag(m.updated_at),
    groepen: m.sections.filter((s) => s && s.public !== false)
      .map((s) => ({ ...gevuld({ naam: schoonTekst(s.name, 60) || 'Bieren', uitleg: schoonTekst(s.description, 160) }), bieren: (Array.isArray(s.items) ? s.items : []).map(bierUitUntappd).filter(Boolean) }))
      .filter((g) => g.bieren.length),
  };
}

/** Korte vingerafdruk van de lijst: verandert er iets in Untappd, dan verandert deze ook (en wordt de site opnieuw gebouwd) */
export function afdrukVan(menus) {
  const s = JSON.stringify(menus);
  let a = 0xdeadbeef; let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i += 1) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return [b, a].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('');
}

/** Klopt de vorm, en staan er bieren op de tap én in de fridge? Zo niet: null, en dan blijft de vorige lijst staan. */
export function controleerBierkaart(d) {
  const goed = d && Array.isArray(d.menus) && d.menus.every((m) => Array.isArray(m?.groepen) && m.groepen.every((g) => typeof g?.naam === 'string' && Array.isArray(g.bieren)
    && g.bieren.every((b) => typeof b?.naam === 'string' && b.naam && (b.prijzen == null || (Array.isArray(b.prijzen) && b.prijzen.every((p) => typeof p?.prijs === 'number'))))));
  if (!goed || !d.menus.some(isTapMenu) || !d.menus.some((m) => !isTapMenu(m) && m.groepen.length)) return null;
  return { opgehaald: d.opgehaald, afdruk: afdrukVan(d.menus), menus: d.menus };
}

/** Het menu van de bar: daar hebben de meeste bieren een tapnummer. Eén vergissing in de fridge maakt daar dus nog geen tap van. */
export const isTapMenu = (m) => {
  const bieren = m.groepen.flatMap((g) => g.bieren);
  return bieren.filter((b) => b.tap).length > bieren.length / 2;
};

// ------------------------------------------------------------------------------------------------ zoals het op de site staat
const LANDEN = { Netherlands: '', Belgium: 'België', Germany: 'Duitsland', Luxembourg: 'Luxemburg', France: 'Frankrijk', Scotland: 'Schotland', England: 'Engeland', Ireland: 'Ierland', 'Northern Ireland': 'Noord-Ierland', Estonia: 'Estland', Latvia: 'Letland', Lithuania: 'Litouwen', Sweden: 'Zweden', Norway: 'Noorwegen', Denmark: 'Denemarken', Iceland: 'IJsland', Hungary: 'Hongarije', Austria: 'Oostenrijk', Switzerland: 'Zwitserland', 'Czech Republic': 'Tsjechië', Czechia: 'Tsjechië', Slovakia: 'Slowakije', Slovenia: 'Slovenië', Croatia: 'Kroatië', Poland: 'Polen', Romania: 'Roemenië', Bulgaria: 'Bulgarije', Greece: 'Griekenland', Ukraine: 'Oekraïne', Spain: 'Spanje', Italy: 'Italië', 'United States': 'Verenigde Staten', Brazil: 'Brazilië', Australia: 'Australië', 'New Zealand': 'Nieuw-Zeeland', 'South Korea': 'Zuid-Korea', 'South Africa': 'Zuid-Afrika' };

// Untappd schrijft stijlen als 'IPA - New England / Hazy'. Op de kaart staat hoe je het aan de bar zegt: 'Hazy IPA'.
const STIJLEN = {
  'Belgian Blonde': 'Blond', 'Blonde / Golden Ale - Belgian Blonde / Golden': 'Blond', 'Blonde / Golden Ale - Other': 'Blond', 'Blonde / Golden Ale - American': 'Blond', 'Blonde / Golden Ale - English': 'Blond',
  'Belgian Dubbel': 'Dubbel', 'Belgian Tripel': 'Tripel', 'Belgian Quadrupel': 'Quadrupel', 'Belgian Enkel / Patersbier': 'Patersbier',
  'Belgian Strong Golden Ale': 'Sterk blond', 'Belgian Strong Dark Ale': 'Sterk donker', 'Brown Ale - Belgian': 'Bruin', 'Brown Ale - Other': 'Bruin', 'Dark Ale': 'Donker', 'Strong Ale - Other': 'Sterk bier',
  'Bock - Single / Traditional': 'Bokbier', 'Bock - Hell / Maibock / Lentebock': 'Lentebok', 'Bock - Weizendoppelbock': 'Weizenbok', 'Bock - Weizenbock': 'Weizenbok', 'Bock - Doppelbock': 'Dubbelbok', 'Bock - Eisbock (Traditional)': 'IJsbok', 'Bock - Eisbock': 'IJsbok',
  'IPA - New England / Hazy': 'Hazy IPA', 'IPA - Imperial / Double New England / Hazy': 'Hazy double IPA', 'IPA - Session New England / Hazy': 'Hazy session IPA', 'IPA - Triple New England / Hazy': 'Hazy triple IPA', 'IPA - Imperial / Double': 'Double IPA', 'IPA - Belgian': 'Belgische IPA', 'IPA - Fruited': 'IPA met fruit',
  'Pale Ale - New England / Hazy': 'Hazy pale ale', 'Pale Ale - Fruited': 'Pale ale met fruit',
  'Pilsner - Other': 'Pils', 'Pilsner - German': 'Duits pils', 'Pilsner - Czech / Bohemian': 'Tsjechisch pils', 'Pilsner - Italian': 'Italiaans pils', 'Lager - Pale': 'Lager', 'Lager - Dark': 'Donkere lager', 'Lager - Helles': 'Helles',
  'Wheat Beer - Hefeweizen': 'Weizen', 'Wheat Beer - Hefeweizen Light / Leicht': 'Weizen', 'Wheat Beer - Kristallweizen': 'Kristalweizen', 'Wheat Beer - Dunkelweizen': 'Donkere weizen', 'Wheat Beer - Hopfenweisse': 'Hopfenweisse', 'Wheat Beer - Witbier / Blanche': 'Witbier', 'Wheat Beer - Other': 'Tarwebier', 'Wheat Beer - Fruited': 'Witbier met fruit',
  'Lambic - Kriek': 'Kriek', 'Lambic - Gueuze': 'Geuze', 'Lambic - Framboise': 'Frambozenlambiek', 'Lambic - Fruit': 'Fruitlambiek', 'Lambic - Faro': 'Faro', 'Lambic - Other': 'Lambiek', 'Lambic - Traditional': 'Lambiek',
  'Sour - Flanders Red Ale': 'Vlaams roodbruin', 'Sour - Flanders Oud Bruin': 'Oud bruin', 'Sour - Fruited': 'Sour met fruit', 'Sour - Fruited Berliner Weisse': 'Berliner Weisse met fruit', 'Sour - Berliner Weisse': 'Berliner Weisse', 'Sour - Fruited Gose': 'Gose met fruit', 'Sour - Traditional Gose': 'Gose', 'Sour - Other Gose': 'Gose', 'Sour - Smoothie / Pastry': 'Smoothie sour',
  'Stout - Irish Dry': 'Irish stout', 'Stout - Coffee': 'Koffiestout', 'Stout - Smoked': 'Gerookte stout', 'Stout - Foreign / Export': 'Export stout', 'Stout - Imperial / Double': 'Imperial stout', 'Stout - Imperial / Double Oatmeal': 'Imperial oatmeal stout', 'Stout - Imperial / Double Pastry': 'Imperial pastry stout', 'Stout - Imperial / Double Coffee': 'Imperial koffiestout', 'Stout - Imperial / Double Milk': 'Imperial milk stout', 'Stout - Milk / Sweet': 'Milk stout', 'Stout - White / Golden': 'White stout',
  'Porter - Smoked': 'Gerookte porter', 'Porter - Coffee': 'Koffieporter', 'Porter - Imperial / Double': 'Imperial porter',
  'Red Ale - American Amber / Red': 'Amber', 'Red Ale - Irish': 'Irish red ale', 'Farmhouse Ale - Saison': 'Saison', 'Strong Ale - English': 'Strong ale', 'Strong Ale - American': 'Strong ale', 'Scotch Ale / Wee Heavy': 'Scotch ale',
  'Barleywine - American': 'Barley wine', 'Barleywine - English': 'Barley wine', 'Barleywine - Other': 'Barley wine', 'Winter Ale': 'Winterbier', 'Winter Warmer': 'Winterbier',
  'Fruit Beer': 'Fruitbier', 'Honey Beer': 'Honingbier', 'Rye Beer': 'Roggebier', 'Spiced / Herbed Beer': 'Kruidenbier', 'Smoked Beer': 'Rookbier', 'Table Beer': 'Tafelbier', 'Pumpkin / Yam Beer': 'Pompoenbier', 'Shandy / Radler': 'Radler', 'Freeze-Distilled Beer': '', 'Mead - Braggot': 'Bier met honing',
  Other: '',
};
/** 'IPA - Other' → 'IPA' · 'Porter - Baltic' → 'Baltic porter' · 'Cider - Other Fruit' → 'Cider' */
export function stijlNaam(stijl = '') {
  if (stijl in STIJLEN) return STIJLEN[stijl];
  const [soort, ...rest] = stijl.split(' - ');
  const variant = rest.join(' ').split(' / ')[0];
  if (!variant || /^other\b/i.test(variant)) return soort.split(' / ')[0];
  return `${variant} ${/^IPA$/.test(soort) ? soort : soort.split(' / ')[0].toLowerCase()}`;
}
const PLAATSEN = { Bruxelles: 'Brussel', Brussels: 'Brussel', Mouscron: 'Moeskroen', Liège: 'Luik', Namur: 'Namen', Bruges: 'Brugge', Ghent: 'Gent', Antwerp: 'Antwerpen', Munich: 'München', Cologne: 'Keulen', Copenhagen: 'Kopenhagen', København: 'Kopenhagen', Berlin: 'Berlijn', London: 'Londen', Budapest: 'Boedapest', Prague: 'Praag', Paris: 'Parijs' };
/** 'Haarlem, Noord-Holland' → 'Haarlem' · 'Melle, Vlaams Gewest' + Belgium → 'Melle, België'. De abdij Rolduc ligt in Kerkrade. */
export function plaatsNaam({ plaats = '', land = '', brouwerij = '' }) {
  const kort = plaats.split(',')[0].trim();
  const plek = /\brolduc\b/i.test(brouwerij) ? 'Kerkrade' : PLAATSEN[kort] || kort;
  return [plek, LANDEN[land] ?? land].filter(Boolean).join(', ');
}
/** '330ml Bottle' → 'fles 33 cl' · '440ml Can' → 'blik 44 cl' */
export function maatNaam(maat = '') {
  const m = /^(\d+(?:[.,]\d+)?)\s*(ml|cl|l)\b\s*(.*)$/i.exec(maat.trim());
  if (!m) return maat;
  const cl = Number(m[1].replace(',', '.')) * { ml: 0.1, cl: 1, l: 100 }[m[2].toLowerCase()];
  const soort = /bottle|fles/i.test(m[3]) ? 'fles ' : /\bcan\b|blik/i.test(m[3]) ? 'blik ' : '';
  return `${soort}${String(Math.round(cl * 10) / 10).replace('.', ',')} cl`;
}
/** Ons eigen bier. Stijl en percentage zoals de zaak ze heeft vastgesteld (docs/01); in Untappd staat Fusion nog op 7,4%. */
export const SANCTUS = [
  { id: 'fusion', naam: 'Sanctus Fusion', stijl: 'IPA', abv: '7,5%', smaak: 'Citrus, hop en tropisch fruit' },
  { id: 'mordax', naam: 'Sanctus Mordax', stijl: 'Belgian Blond', abv: '6,5%', smaak: 'Vlierbloesem en szechuanpeper: licht, fris en tintelend' },
  { id: 'equinox', naam: 'Sanctus Equinox', stijl: 'Brown IPA', abv: '8%', smaak: 'Donker, zacht en hoppig. Mout en hop in balans, zoals dag en nacht' },
];
export const abvTekst = (n) => (n ? `${String(n).replace('.', ',')}%` : '');
const groepNaam = (naam) => naam.replace(/\bipa\b/gi, 'IPA');

/** 'Belgisch bier': het land staat er als 'België', en bij Nederland staat er niets */
const UIT = { Netherlands: 'nederlandse', Belgium: 'belgische', Germany: 'duitse', England: 'engelse', Scotland: 'schotse', Ireland: 'ierse', 'United States': 'amerikaanse', France: 'franse', Italy: 'italiaanse', Spain: 'spaanse', Sweden: 'zweedse', Norway: 'noorse', Denmark: 'deense', Poland: 'poolse', 'Czech Republic': 'tsjechische', Czechia: 'tsjechische', Austria: 'oostenrijkse', Hungary: 'hongaarse', Luxembourg: 'luxemburgse' };
const TRAPPIST = /\b(la trappe|rochefort|westmalle|orval|chimay|zundert|tre fontane|tynt meadow)\b/i;
// Wie 'donker', 'fruitig' of 'zwaar' intypt, bedoelt het bier zelf. Op de tap staan geen kopjes, dus dat hangt aan de stijl en het percentage
const DONKER = /stout|porter|dubbel|quadrupel|brown|dark|dunkel|schwarz|oud bruin|scotch|doppelbock|bock - single/i;
const FRUITIG = /fruit|kriek|framboise|smoothie/i;
/** Wat iemand intypt om dit bier te vinden, en wat er niet letterlijk bij staat */
const zoekwoorden = (b) => [b.stijl, DONKER.test(b.stijl) && !/white|golden/i.test(b.stijl) && 'donker', FRUITIG.test(b.stijl) && 'fruitig', b.abv >= 8 && 'zwaar zware sterke', /^sour|lambic/i.test(b.stijl) && 'zuur', TRAPPIST.test(`${b.naam} ${b.brouwerij}`) && 'trappist', /\bcan\b/i.test(b.prijzen?.[0]?.maat) && 'blik', /bottle/i.test(b.prijzen?.[0]?.maat) && 'fles', /limburg/i.test(b.plaats) && 'limburgs lokaal', UIT[b.land]].filter(Boolean).join(' ');

function voorSite(b, grens) {
  const eigen = SANCTUS.find((s) => b.naam.toLowerCase().includes(s.naam.toLowerCase()));
  return {
    ...gevuld({ id: b.id, naam: b.naam, brouwerij: [b.brouwerij, plaatsNaam(b)].filter(Boolean).join(', '), stijl: eigen?.stijl ?? stijlNaam(b.stijl), abv: eigen?.abv ?? abvTekst(b.abv), zoek: zoekwoorden(b), prijzen: (b.prijzen || []).map((p) => ({ label: maatNaam(p.maat), prijs: p.prijs })) }),
    nieuw: Boolean(b.sinds && b.sinds > grens),
    huis: /\bsanctus\b/i.test(b.naam),
  };
}
const laatste = (menus) => menus.map((m) => m.bijgewerkt || '').sort().at(-1) || '';

/**
 * De lijst zoals de pagina's hem gebruiken: { tap: { bieren, bijgewerkt }, fridge: { groepen, aantal, bijgewerkt } }.
 * Hetzelfde bier op twee kranen staat er één keer (taps: ['12', '13']). Menu's en groepen houden de volgorde van Untappd.
 */
export function bierenVoorSite(d, { vandaag }) {
  const grens = new Date(Date.parse(`${vandaag}T12:00:00Z`) - NIEUW_DAGEN * 864e5).toISOString().slice(0, 10);
  const tapMenus = d.menus.filter(isTapMenu);
  const fridge = d.menus.filter((m) => !isTapMenu(m));
  const taps = new Map();
  for (const b of tapMenus.flatMap((m) => m.groepen).flatMap((g) => g.bieren)) {
    const sleutel = b.id || `${b.naam}|${b.brouwerij}`;
    const er = taps.get(sleutel);
    if (er) er.taps.push(b.tap); else taps.set(sleutel, { ...voorSite(b, grens), taps: [b.tap], sinds: b.sinds || '' });
  }
  const nr = (t) => (t && Number.isFinite(Number(t)) ? Number(t) : 1e6);
  const bieren = [...taps.values()].map((b) => ({ ...b, taps: b.taps.filter(Boolean).sort((x, y) => nr(x) - nr(y)) })).sort((a, b) => nr(a.taps[0]) - nr(b.taps[0]));
  const groepen = fridge.flatMap((m) => m.groepen).map((g) => ({ naam: groepNaam(g.naam), uitleg: g.uitleg || '', bieren: g.bieren.map((b) => voorSite(b, grens)).sort((a, b) => a.naam.localeCompare(b.naam, 'nl', { sensitivity: 'base', numeric: true })) }));
  // Zet iemand het hele menu opnieuw in Untappd, dan is ineens alles 'nieuw'. Dan zegt het woord niets meer.
  for (const lijst of [bieren, groepen.flatMap((g) => g.bieren)]) if (lijst.filter((b) => b.nieuw).length > lijst.length / 2) lijst.forEach((b) => { b.nieuw = false; });
  return {
    tap: { bieren, aantal: bieren.length, bijgewerkt: laatste(tapMenus) },
    fridge: { groepen, aantal: groepen.reduce((n, g) => n + g.bieren.length, 0), bijgewerkt: laatste(fridge) },
  };
}
