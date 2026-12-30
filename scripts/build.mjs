// Bouwt de complete statische site naar dist/.
// Gebruik:  node scripts/build.mjs               (lokaal, noindex)
//           node scripts/build.mjs --productie  (SITE_URL uit env, indexeerbaar)
//           node scripts/build.mjs --inhoud     (inhoud uit het beheer: agenda, Beermonday, arrangementen, menukaart, openingstijden, en de bieren uit Untappd; eerst node scripts/inhoud-ophalen.mjs)
// Zonder --inhoud komt alles uit data/*.json (vast en voorspelbaar: zo draaien de tests).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { root, leesJson, registreerBeelden } from '../src/lib/html.mjs';
import { nuInKerkrade, fmtBereik, terugkerendeData } from '../js/modules/tijden.js';
import { groepNaarSite } from '../js/lib/menu-regels.js';
import { samenvoegen, uitBestand, CHEFSMENU_ID, arrPad } from '../js/lib/arrangement-regels.js';
import { controleerBierkaart, bierenVoorSite } from '../js/lib/bier-regels.js';
import { MAKER } from '../src/templates/layout.mjs';
import { metPrinsen } from '../src/lib/proef.mjs';
import { ROUTEMAP, wandelroutes } from '../src/lib/wandelroute.mjs';

const args = new Set(process.argv.slice(2));
const productie = args.has('--productie') || process.env.SITE_ENV === 'productie';

const DOEL = path.join(root, 'dist');
// Eerst in een tijdelijke map bouwen en pas aan het eind wisselen: zo is dist/ nooit half gevuld
const DIST = path.join(root, `.dist-bouw-${process.pid}`);
const waarschuwingen = [];
const t0 = Date.now();

// ------------------------------------------------------------ Context
const site = leesJson('data/site.json');
// Een proefbouw laat ook zien wat nog niet live mag (src/lib/proef.mjs). Is er een adres opgegeven, dan komt de bouw online:
// dan alleen als er ook om gevraagd is (PROEF=1, zie scripts/cloudflare-test.mjs).
const proef = !productie && (!process.env.SITE_URL || process.env.PROEF === '1');
const basisUrl = (process.env.SITE_URL || (productie ? site.url : 'http://localhost:4321')).replace(/\/$/, '');
const integraties = leesJson('data/integraties.json');
// Meta Pixel: alleen samen met de cookiemelding (het script laadt pas na toestemming, zie js/meta-pixel.js).
const metaPixel = integraties.metaPixel?.actief && integraties.metaPixel.id ? integraties.metaPixel : null;
if (metaPixel && !integraties.consent?.actief) { console.error('Weigering: de Meta Pixel staat aan, maar de cookiemelding (consent.actief) niet.'); process.exit(1); }
const tijden = leesJson('data/openingstijden.json');
const menu = leesJson('data/menukaart.json');
const dranken = leesJson('data/drankenkaart.json');
const agenda = leesJson('data/agenda.json');
const evBestand = agenda.evenementen;
// Inhoud uit het beheer (/beheer/), opgehaald door scripts/inhoud-ophalen.mjs. Staat iets daar (nog) niet in, dan geldt het databestand.
const metInhoud = args.has('--inhoud') || process.env.INHOUD === 'beheer';
const INHOUD = path.join(root, '.cache/inhoud');
let inhoud = null;
if (metInhoud) {
  if (!fs.existsSync(path.join(INHOUD, 'agenda.json'))) { console.error('Weigering: --inhoud zonder opgehaalde inhoud. Draai eerst node scripts/inhoud-ophalen.mjs.'); process.exit(1); }
  inhoud = JSON.parse(fs.readFileSync(path.join(INHOUD, 'agenda.json'), 'utf8'));
  agenda.evenementen = inhoud.evenementen;
  registreerBeelden(inhoud.beelden);
  // Beermonday: tekst, tijd en edities uit het beheer; de video's en de regel (eerste maandag) uit data/agenda.json
  if (inhoud.beermonday) Object.assign(agenda.terugkerend.find((t) => t.id === 'beermonday'), inhoud.beermonday);
  else waarschuwingen.push('Beermonday staat niet in het beheer; data/agenda.json gebruikt.');
  if (inhoud.openingstijden) Object.assign(tijden, inhoud.openingstijden);
  else waarschuwingen.push('openingstijden staan niet in het beheer; data/openingstijden.json gebruikt.');
  // Menukaart en drankenkaart: gerechten, drankjes en teksten per groep uit het beheer; de indeling en stijl blijven uit data/
  let anders = false;
  for (const [bestand, kaart] of [['menukaart', menu], ['drankenkaart', dranken]]) for (const g of kaart.kaarten.flatMap((k) => k.groepen).filter((x) => !x.ref)) {
    const nieuw = inhoud.menukaart?.[g.id];
    if (!nieuw) { waarschuwingen.push(`menukaart: groep '${g.id}' staat niet in het beheer; data/${bestand}.json gebruikt.`); continue; }
    if (kaart === menu && JSON.stringify(nieuw) !== JSON.stringify(groepNaarSite(g))) anders = true;
    for (const k of ['titel', 'intro', 'noot', 'prijzen', 'items']) if (nieuw[k] === undefined) delete g[k]; else g[k] = nieuw[k];
  }
  // De pdf is de papieren kaart waar data/menukaart.json van is overgenomen. Wijkt de kaart op de site af, dan zou de
  // pdf oude gerechten of prijzen tonen: dan geen downloadlink (printen kan altijd).
  if (anders && menu.pdf?.pad) { menu.pdf = null; waarschuwingen.push('menukaart: aangepast in het beheer, dus de link naar de oude pdf staat niet op de site.'); }
}
// Interne notities ('_let_op') horen niet op de site; de tijden bij Lunch, Diner … staan bij de openingstijden
for (const k of ['zaak', 'keuken', 'kaarten']) tijden[k] = Object.fromEntries(Object.entries(tijden[k]).filter(([n]) => !n.startsWith('_')));
for (const k of menu.kaarten) k.tijden = tijden.kaarten[k.id] ? fmtBereik(tijden.kaarten[k.id]) : null;
const vandaag = process.env.BOUWDATUM || nuInKerkrade().iso;
// Arrangementen: met --inhoud precies wat in het beheer op de site staat (net als de agenda); de vormgeving van de
// gondelpagina (kop, video, foto's) komt altijd uit data/arrangementen.json.
const arrBestand = leesJson('data/arrangementen.json').items;
const alleArrangementen = samenvoegen(arrBestand, inhoud?.arrangementen ?? arrBestand.filter((a) => a.actief !== false).map(uitBestand));
const speciaal = alleArrangementen.filter((a) => !a.tot || a.tot >= vandaag || a.archiveren);
// Het Chefsmenu hoort bij de menukaart, niet tussen de arrangementen. 'speciaal' is alles bij elkaar.
const chefsmenu = speciaal.find((a) => a.id === CHEFSMENU_ID && (!a.tot || a.tot >= vandaag)) || null;
const arrangementen = speciaal.filter((a) => a.id !== CHEFSMENU_ID);
const beermonday = terugkerendeData(agenda.terugkerend.find((t) => t.id === 'beermonday'), vandaag, 1).length > 0;
// Links die iemand in het beheer invult, kunnen naar een arrangement of evenement gaan dat intussen van de site is
const linkBestaat = (href) => {
  const [, soort, id] = String(href || '').match(/^\/(arrangementen|agenda)\/([^/#]+)/) || [];
  if (!id) return Boolean(href);
  if (soort === 'arrangementen') return speciaal.some((a) => a.id === id);
  return id === 'beermonday' ? beermonday : agenda.evenementen.some((e) => e.id === id && (e.eindOnbekend ? e.start : (e.eind || e.start)).slice(0, 10) >= vandaag);
};

// De bieren van de tap en uit de fridge: met --inhoud zoals ze net zijn opgehaald (Untappd), anders de lijst in data/. De etiketten
// van de tapbieren staan ernaast als <Untappd-id>.jpg.
const bierMap = inhoud && fs.existsSync(path.join(INHOUD, 'bierkaart.json')) ? INHOUD : path.join(root, 'data');
if (inhoud && bierMap !== INHOUD) waarschuwingen.push('bierkaart: niets opgehaald uit Untappd; data/bierkaart.json gebruikt (kan een oude lijst zijn).');
const bierkaart = controleerBierkaart(JSON.parse(fs.readFileSync(path.join(bierMap, 'bierkaart.json'), 'utf8')));
if (!bierkaart) { console.error('Weigering: de bierkaart klopt niet (geen tap of geen fridge).'); process.exit(1); }
const etiketMap = path.join(bierMap, 'bier-labels');
const etiketten = new Set((fs.existsSync(etiketMap) ? fs.readdirSync(etiketMap) : []).map((f) => /^(\d+)\.jpg$/.exec(f)?.[1]).filter(Boolean));
const bieren = { ...bierenVoorSite(bierkaart, { vandaag }), afdruk: bierkaart.afdruk, etiketten };

for (const [k, v] of Object.entries(site.juridisch)) if (!k.startsWith('_') && v == null) waarschuwingen.push(`site.json: juridisch.${k} is nog leeg (wettelijk verplicht op de website, zie docs/04-juridische-audit.md).`);
if (!menu.allergenen.geverifieerd) waarschuwingen.push('menukaart.json: allergenen nog niet geverifieerd door de keuken; site toont alleen de algemene melding.');

// Klein inline-script, vóór het tekenen:
//  1. .js op <html> (voorkomt verspringen van de navigatie);
//  2. .is-terug tijdens de overgang als je teruggaat, zodat het vel eraf schuift in plaats van erop (css/layout.css). Dat
//     moet bekend zijn voor het eerste beeld, dus niet pas in js/main.js. Kent een browser de geschiedenis van dit tabblad
//     niet (oudere Safari), dan is een pagina die hij had onthouden en opnieuw toont, er een waar je naar teruggaat.
const inlineScript = `(h=>{h.classList.add('js');let eerder;addEventListener('pagereveal',e=>{const a=window.navigation&&navigation.activation,terug=a?a.navigationType==='traverse'&&a.from&&a.entry.index<a.from.index:eerder;eerder=true;if(!e.viewTransition)return;h.classList.toggle('is-terug',Boolean(terug));e.viewTransition.finished.finally(()=>h.classList.remove('is-terug'))})})(document.documentElement)`;
// Volgende pagina alvast ophalen zodra je een link aanwijst of aantikt. Alleen de pagina zelf: er wordt niets uitgevoerd of
// meegeteld in de bezoekcijfers. Browsers die dit niet kennen, slaan het over.
const vooruit = JSON.stringify({ prefetch: [{
  where: { and: [
    { href_matches: '/*' },
    { not: { href_matches: ['/beheer/*', '/assets/*', '/nieuwsbrief/*'] } },
    { not: { selector_matches: '[data-reserveer], [data-foto], [target=_blank], [download]' } },
  ] },
  eagerness: 'moderate',
}] });
const inlineHashes = [inlineScript, vooruit].map((s) => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`).join(' ');

// ---------------------------------------------------------------- CSS
const CSS_VOLGORDE = ['css/tokens.css', 'css/base.css', 'css/layout.css', 'css/components.css', ...fs.readdirSync(path.join(root, 'css/pages')).sort().map((f) => `css/pages/${f}`)];
// De gescheurde rand van het nieuwe vel (overgang tussen pagina's, css/layout.css) als lijn in de stylesheet. Als plaatje
// werd hij pas opgehaald als de overgang al liep, en tot hij er is, is het hele vel onzichtbaar. Op een smal scherm loopt
// de rand buiten beeld door: in elkaar gedrukt worden de rafels naalden.
const velRand = () => {
  const [, breed, hoog] = /viewBox="0 0 (\d+) (\d+)"/.exec(scheur).map(Number);
  const punten = [...scheur.matchAll(/L([\d.]+) ([\d.]+)/g)].slice(0, -1); // het laatste punt is de hoek rechtsonder
  const rand = punten.map(([, x, y]) => `calc(var(--vel-breed) * ${Number((x / breed).toFixed(4))}) ${Number(((y / hoog) * 22).toFixed(1))}px`);
  return `:root { --vel-breed: max(100%, 60rem); --vel-rand: polygon(${rand.join(', ')}, var(--vel-breed) 100%, 0 100%); }`;
};
const scheur = fs.readFileSync(path.join(root, 'assets/brand/scheur-boven.svg'), 'utf8');
const cssBron = CSS_VOLGORDE.map((f) => `/* ${f} */\n${fs.readFileSync(path.join(root, f), 'utf8')}`).join('\n') + `\n${velRand()}`;
// De minify is bewust eenvoudig; schrijf declaraties als 'kleur: waarde' (geen spatie vóór de dubbele punt).
// Tekst tussen aanhalingstekens blijft precies zoals hij is: in content: ": " hoort die spatie erbij.
const minify = (s) => s
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split(/("[^"]*"|'[^']*')/)
  .map((deel, i) => (i % 2 ? deel : deel
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    // Bij ':' alleen de spatie erná weghalen: '.donker :focus-visible' (elk element bínnen .donker) is iets
    // anders dan '.donker:focus-visible' (.donker zelf)
    .replace(/:\s+/g, ':')
    .replace(/;}/g, '}')))
  .join('')
  .trim();
const css = minify(cssBron);

const jsBestanden = fs.readdirSync(path.join(root, 'js'), { recursive: true }).map(String).filter((f) => f.endsWith('.js')).sort().map((f) => `js/${f.replace(/\\/g, '/')}`);
const versie = crypto.createHash('sha1').update(css + jsBestanden.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('') + JSON.stringify(integraties)).digest('hex').slice(0, 10);

const ctx = { site, basisUrl, integraties, tijden, menu, dranken, agenda, arrangementen, chefsmenu, speciaal, beermonday, linkBestaat, bieren, vandaag, productie, proef, versie, inlineScript, vooruit, metaPixel };

// ------------------------------------------------------------- Uitvoer
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
process.on('exit', () => fs.rmSync(DIST, { recursive: true, force: true }));
const schrijf = (rel, inhoud) => { const p = path.join(DIST, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, inhoud); };
const kopieerMap = (van, naar) => fs.cpSync(path.join(root, van), path.join(DIST, naar), { recursive: true });

schrijf('css/site.css', css);
// Beheer (/beheer/): eigen stylesheet, zodat de site zelf er niets van hoeft te laden
schrijf('css/beheer.css', minify(['css/tokens.css', 'css/base.css', 'css/beheer.css'].map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n')));
kopieerMap('js', 'js');
// Versie aan relatieve imports hangen, zodat browsers na een update geen oude modules gebruiken
for (const f of fs.readdirSync(path.join(DIST, 'js'), { recursive: true }).filter((x) => String(x).endsWith('.js') && !/vendor/.test(String(x)))) {
  const p = path.join(DIST, 'js', String(f));
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/(from\s+|import\()(['"])(\.{1,2}\/[^'"?]+\.js)\2/g, `$1$2$3?v=${versie}$2`));
}
kopieerMap('assets/fonts', 'assets/fonts');
kopieerMap('assets/images', 'assets/images');
kopieerMap('assets/360', 'assets/360');
if (inhoud && fs.existsSync(path.join(INHOUD, 'beelden'))) fs.cpSync(path.join(INHOUD, 'beelden'), path.join(DIST, 'assets/images/beheer'), { recursive: true });
// Voor het beheer: welke versie van elk item staat online ('Staat online' na opslaan) en of er iets veranderd is
schrijf('inhoud-status.json', JSON.stringify(inhoud
  ? { bron: 'beheer', vingerafdruk: inhoud.vingerafdruk, bier: bieren.afdruk, opgehaald: inhoud.opgehaald, gebouwd: new Date().toISOString(), items: inhoud.status }
  : { bron: 'bestand', vingerafdruk: null, bier: bieren.afdruk, gebouwd: new Date().toISOString(), items: {} }));
// De bierkaart zoals hij nu op de site staat: vangnet voor de volgende bouw als Untappd dan niet te bereiken is
schrijf('bierkaart.json', JSON.stringify(bierkaart));
fs.mkdirSync(path.join(DIST, 'assets/bier'), { recursive: true });
for (const id of etiketten) fs.copyFileSync(path.join(etiketMap, `${id}.jpg`), path.join(DIST, 'assets/bier', `${id}.jpg`));
kopieerMap('assets/brand', 'assets/brand');
if (fs.existsSync(path.join(root, 'assets/og'))) kopieerMap('assets/og', 'assets/og');
// Staat de prinsenmuur uit (data/prinsen.json), dan zijn de portretten ook niet meer via hun eigen adres te openen
if (!metPrinsen(ctx)) for (const p of ['assets/images/prinsen', 'assets/og/og-prinsen.jpg']) fs.rmSync(path.join(DIST, p), { recursive: true, force: true });
// Downloads. Een papieren kaart die niet (meer) op /menukaart/ staat, is ook via zijn oude adres niet te openen: daar
// kunnen prijzen of allergenen op staan die niet kloppen. Dat adres gaat naar de menukaart (zie de redirects hieronder).
const oudePdfs = [];
for (const f of fs.existsSync(path.join(root, 'assets/downloads')) ? fs.readdirSync(path.join(root, 'assets/downloads')) : []) {
  const pad = `/assets/downloads/${f}`;
  if (/^menukaart.*\.pdf$/i.test(f) && pad !== menu.pdf?.pad) { oudePdfs.push(pad); continue; }
  fs.mkdirSync(path.join(DIST, 'assets/downloads'), { recursive: true });
  fs.copyFileSync(path.join(root, pad), path.join(DIST, pad));
}
if (fs.existsSync(path.join(root, 'assets/video'))) kopieerMap('assets/video', 'assets/video');
// Uitgeschreven wandelroutes: kaart en pdf, alleen in een lokale proefbouw (src/lib/wandelroute.mjs)
const routes = wandelroutes(ctx);
for (const r of routes) {
  fs.mkdirSync(path.join(DIST, 'assets/wandelen'), { recursive: true });
  for (const [van, naar] of [['-kaart.avif', '.avif'], ['-kaart.webp', '.webp'], ['.pdf', '.pdf']]) {
    const bron = path.join(root, ROUTEMAP, `${r.nummer}${van}`);
    if (fs.existsSync(bron)) fs.copyFileSync(bron, path.join(DIST, 'assets/wandelen', `${r.slug}${naar}`));
  }
}
for (const f of ['favicon.ico', 'site.webmanifest']) if (fs.existsSync(path.join(root, 'assets/brand', f))) fs.copyFileSync(path.join(root, 'assets/brand', f), path.join(DIST, f));

// -------------------------------------------------------------- Pagina's
// Scheidingspunt: ' · ' tussen korte gegevens wordt overal hetzelfde ronde puntje dat meeschaalt met de tekst (.punt).
// Alleen in zichtbare tekst in <body>: niet in attributen, <title>, scripts (JSON-LD), <style>, <textarea> of <option>.
// Het puntje plakt aan het woord ervoor (&nbsp;), zodat een regel nooit met een puntje begint.
// In dezelfde stap: wat bij elkaar hoort, komt niet over twee regels. Dat zijn ons telefoonnummer, een tijd of aantal
// met zijn eenheid ('19.00 uur'), een dag met zijn maand ('7 maart') en 's avonds.
const telefoonHeel = site.telefoon.weergave.replace(/ /g, '&nbsp;');
const bijElkaar = (t) => t
  .replace(/ · /g, '&nbsp;<span class="punt" aria-hidden="true"></span> ')
  .split(site.telefoon.weergave).join(telefoonHeel)
  .replace(/(\d) (?=(?:uur|minuten|p\.p\.|januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december)(?![a-z]))/g, '$1&nbsp;')
  .replace(/(^|[\s(])’s (?=[a-z])/gi, '$1’s&nbsp;');
// Een woord met een koppelteken blijft heel, anders staat er 'een walk-' en op de volgende regel 'in fridge'. Niet in een
// knop: dat is een flexbak, en daar valt de spatie naast zo'n woord weg.
const heel = (t, tag = '') => (/\bclass="[^"]*\bknop\b/.test(tag) ? t : t.replace(/(?<![\w-])(walk-in|e-mail[a-z]*|QR-code)(?![\w-])/gi, '<span class="heel">$1</span>'));
function punten(html) {
  const i = html.indexOf('<body');
  if (i < 0) return html;
  const delen = html.slice(i).split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<textarea[\s\S]*?<\/textarea>|<option[\s\S]*?<\/option>|<[^>]+>)/);
  return html.slice(0, i) + delen.map((d, n) => (n % 2 ? d : heel(bijElkaar(d), delen[n - 1]))).join('');
}
const paginas = [];
// Pagina's buiten de sitemap die wel een geldig doel voor een redirect zijn (zoals /werken-bij/ zonder vacature).
const extraDoelen = [];
for (const bestand of fs.readdirSync(path.join(root, 'src/pages')).filter((f) => f.endsWith('.mjs')).sort()) {
  const mod = await import(pathToFileURL(path.join(root, 'src/pages', bestand)).href);
  const resultaten = [];
  if (mod.default) resultaten.push(...[].concat(await mod.default(ctx)));
  // Modules kunnen ook meerdere pagina's teruggeven: [{ pad, html }]
  if (mod.paginas) resultaten.push(...(await mod.paginas(ctx)));
  for (const r of resultaten) {
    const item = typeof r === 'string' ? { pad: bestand === 'home.mjs' ? '/' : `/${bestand.replace('.mjs', '')}/`, html: r } : r;
    const rel = item.bestand || (item.pad === '/' ? 'index.html' : `${item.pad.replace(/^\//, '')}index.html`);
    schrijf(rel, punten(item.html));
    if (!item.geenSitemap) paginas.push(item.pad);
    else if (item.redirectDoel) extraDoelen.push(item.pad);
  }
}

// --------------------------------------------------------- SEO-bestanden
schrijf('robots.txt', productie
  ? `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /beheer/\n\nSitemap: ${basisUrl}/sitemap.xml\n`
  : 'User-agent: *\nDisallow: /\n');
schrijf('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paginas.filter((p) => p !== '/404/').map((p) => `  <url><loc>${basisUrl}${p}</loc><lastmod>${vandaag}</lastmod></url>`).join('\n')}\n</urlset>\n`);

// Wie de site gemaakt heeft (gelinkt vanuit de <head> van elke pagina, zie layout.mjs)
schrijf('humans.txt', `/* TEAM */
    Opdrachtgever: ${site.naam}
    Site: ${site.url}
    Locatie: ${site.adres.straat}, ${site.adres.plaats}

    Ontwerp en realisatie: ${MAKER.naam} (${MAKER.persoon})
    Site: ${MAKER.url.replace(/\/$/, '')}
    Locatie: Kerkrade
${[...new Map(agenda.terugkerend.flatMap((t) => t.videos ?? []).filter((v) => v.maker).map((v) => [v.maker.naam, v.maker])).values()]
    .map((m) => `\n    Video's: ${m.naam}${m.url ? `\n    Site: ${m.url.replace(/\/$/, '')}` : ''}\n`).join('')}
/* SITE */
    Taal: Nederlands
    Techniek: HTML, CSS, JavaScript (zonder framework), Node.js-bouwscript, Cloudflare Pages Functions
    Lettertypen: Bebas Neue, Hanken Grotesk
`);

// Redirects (Cloudflare Pages / Netlify-formaat)
const redirects = leesJson('data/redirects.json');
const berichten = fs.existsSync(path.join(root, 'data/redirects-berichten.json')) ? leesJson('data/redirects-berichten.json').regels : [];
// Vangnet: een redirect mag nooit naar een pagina wijzen die (inmiddels) niet meer gebouwd wordt, zoals een
// verlopen arrangement of evenement. Dan gaat hij naar de dichtstbijzijnde bovenliggende pagina die wel bestaat.
// Een redirect vanaf een pad dat zelf een pagina is, vervalt (anders is die pagina onbereikbaar of ontstaat een lus).
const bestaat = new Set([...paginas, ...extraDoelen, '/sitemap.xml']);
const naarBestaand = (doel) => {
  if (!doel.startsWith('/')) return doel;
  const [pad] = doel.split('#');
  if (bestaat.has(pad)) return doel;
  const delen = pad.split('/').filter(Boolean);
  while (delen.length) {
    delen.pop();
    const p = `/${delen.join('/')}${delen.length ? '/' : ''}`;
    if (bestaat.has(p)) return p;
  }
  return '/';
};
const redirectRegels = [];
for (const r of [...redirects.regels, ...berichten]) {
  if (bestaat.has(r.van)) { waarschuwingen.push(`redirect ${r.van} vervalt: dat pad is een pagina.`); continue; }
  // Cloudflare stuurt ook door als er op dat adres een pagina staat. Een regel met een sterretje boven een pagina vervalt dus.
  const onder = r.van.includes('*') && [...bestaat].find((p) => p.startsWith(r.van.split('*')[0]));
  if (onder) { waarschuwingen.push(`redirect ${r.van} vervalt: daaronder valt de pagina ${onder}.`); continue; }
  const naar = naarBestaand(r.naar);
  if (naar !== r.naar) waarschuwingen.push(`redirect ${r.van}: doel ${r.naar} bestaat niet (meer), nu naar ${naar}.`);
  redirectRegels.push(`${r.van} ${naar} ${r.code || 301}`);
}
// Een arrangement dat van de site is (voorbij of uitgezet): bezoekers met een oude link naar het overzicht (het Chefsmenu: naar
// de menukaart). Tijdelijk
// (302), want volgend jaar kan hetzelfde adres weer een pagina zijn.
const alVan = new Set(redirectRegels.map((r) => r.split(' ')[0]));
for (const id of new Set([...arrBestand, ...alleArrangementen].map((a) => a.id))) {
  const pad = arrPad(id);
  if (!bestaat.has(pad) && !alVan.has(pad)) redirectRegels.push(`${pad} ${pad.replace(`${id}/`, '')} 302`);
}
// Hetzelfde voor een evenement dat voorbij is of van de site is gehaald.
for (const id of new Set([...evBestand, ...agenda.evenementen].map((e) => e.id))) {
  const pad = `/agenda/${id}/`;
  if (!bestaat.has(pad) && !alVan.has(pad)) redirectRegels.push(`${pad} /agenda/ 302`);
}
if (!beermonday) redirectRegels.push('/agenda/beermonday/ /agenda/ 302');
for (const pad of oudePdfs) redirectRegels.push(`${pad} /menukaart/ 302`); // tijdelijk: hij kan onder dezelfde naam terugkomen
// Cloudflare vergelijkt het pad letterlijk: '/lunch/' vangt '/lunch' niet. WordPress stuurde adressen zonder slash
// zelf door, en op QR-codes en drukwerk staat vaak de korte vorm. Dus ook elke regel zonder de slash aan het eind
// (ruim onder de grens van 2.000 vaste regels van Cloudflare Pages).
const vanAl = new Set(redirectRegels.map((r) => r.split(' ')[0]));
for (const regel of [...redirectRegels]) {
  const [van, ...rest] = regel.split(' ');
  const kort = van.replace(/\/$/, '');
  if (van.length > 1 && van.endsWith('/') && !van.includes('*') && !vanAl.has(kort)) {
    redirectRegels.push(`${kort} ${rest.join(' ')}`);
    vanAl.add(kort);
  }
}
// Vaste regels eerst, regels met * of :naam (dynamisch) als laatste. Cloudflare telt elke regel die ná een
// dynamische regel staat als dynamisch, en daarvan mogen er maar 100 zijn: de rest negeert hij zonder melding
// (zo werkten op 16-12-2026 alle regels na regel 427 niet). Bovendien wint de bovenste regel, dus
// /category/beermonday moet vóór /category/* staan.
const dynamisch = (regel) => /[*]|\/:[A-Za-z]/.test(regel.split(' ')[0]);
const geordend = [...redirectRegels.filter((r) => !dynamisch(r)), ...redirectRegels.filter(dynamisch)];
if (geordend.filter(dynamisch).length > 100 || geordend.length > 2100) waarschuwingen.push('_redirects: meer regels dan Cloudflare Pages toestaat (2.000 vast, 100 dynamisch).');
schrijf('_redirects', `${geordend.join('\n')}\n`);

// Beveiligingsheaders
const csp = [
  "default-src 'self'",
  `script-src 'self' ${inlineHashes} https://cdn.guestplan.com https://challenges.cloudflare.com https://js.stripe.com${integraties.bezoekcijfers?.token ? ' https://static.cloudflareinsights.com' : ''}${metaPixel ? ' https://connect.facebook.net' : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:", // blob: is het voorbeeld van een foto die je in het beheer uitkiest (js/beheer/foto.js)
  "font-src 'self' data:",
  `connect-src 'self' ${leesJson('data/supabase.json').url} https://etender-connect.com https://api.guestplan.com https://widget.guestplan.com https://cdn.guestplan.com https://pm.guestplan.app https://*.stripe.com${integraties.bezoekcijfers?.token ? ' https://cloudflareinsights.com' : ''}${metaPixel ? ' https://connect.facebook.net https://www.facebook.com' : ''}`,
  "frame-src https://widget.guestplan.com https://guestplan.io https://challenges.cloudflare.com https://js.stripe.com https://m.stripe.network https://hooks.stripe.com https://service2.loyaltyinabox.com",
  "form-action 'self' https:",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  'upgrade-insecure-requests',
].join('; ');
// Cache: css en js hebben ?v=<versie> in de URL, dus die mogen een jaar vast blijven staan; lettertypes ook.
// Foto's, video's en downloads niet: die krijgen bij vervangen vaak dezelfde bestandsnaam (afbeeldingen.py maakt
// naam-breedte.avif), dus een week, en daarna haalt de browser op de achtergrond de nieuwe versie.
// Geen overlappende regels: Cloudflare voegt dubbele koppen samen met een komma.
// HSTS alleen op de echte site, zonder includeSubDomains: mail.wieetsjaf.nl e.d. hoeven geen https-website te hebben.
// In productie krijgen de pages.dev-adressen apart noindex (regels met een domein gelden alleen voor dat domein).
schrijf('_headers', `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Frame-Options: SAMEORIGIN
${productie ? '  Strict-Transport-Security: max-age=31536000\n' : '  X-Robots-Tag: noindex, nofollow\n'}
${routes.map((r) => `/wandelen/${r.slug}/*
  ! Permissions-Policy
  Permissions-Policy: camera=(), microphone=(), geolocation=(self)
`).join('')}/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable
${['images', '360', 'video', 'downloads', 'brand', 'og', 'bier'].map((m) => `/assets/${m}/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400`).join('\n')}
/css/*
  Cache-Control: public, max-age=31536000, immutable
/js/*
  Cache-Control: public, max-age=31536000, immutable
/api/*
  X-Robots-Tag: noindex
/bierkaart.json
  X-Robots-Tag: noindex
/beheer/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
/humans.txt
  Content-Type: text/plain; charset=utf-8
${productie ? `# Dezelfde site blijft ook op wieetsjaf.pages.dev staan: die kopie hoort niet in Google.
https://:project.pages.dev/*
  X-Robots-Tag: noindex, nofollow
https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex, nofollow
` : ''}`);

// ------------------------------------------------- Submap (GitHub Pages)
// Staat de site niet in de hoofdmap van een domein, maar in een submap (SITE_URL met een pad, zoals
// https://jelger1.github.io/de-wieetsjaf), dan krijgen alle root-relatieve paden die submap als voorvoegsel.
const basisPad = new URL(basisUrl).pathname.replace(/\/$/, '');
if (basisPad) {
  const pre = (u) => (u.startsWith('/') && !u.startsWith('//') && !u.startsWith(`${basisPad}/`) ? basisPad + u : u);
  const herschrijf = (s) => s
    .replace(/\b(href|src|action|poster|src-webm|src-mp4)="(\/[^"]*)"/g, (_, a, u) => `${a}="${pre(u)}"`)
    .replace(/\b(srcset|imagesrcset)="([^"]*)"/g, (_, a, v) => `${a}="${v.split(',').map((d) => pre(d.trim())).join(', ')}"`)
    .replace(/url\((["']?)(\/[^)"']*)\1\)/g, (_, q, u) => `url(${q}${pre(u)}${q})`)
    .replace(/"(start_url|src|apiPad)":\s*"(\/[^"]*)"/g, (_, k, u) => `"${k}":"${pre(u)}"`)
    .replace(/(['"])\/api\//g, `$1${basisPad}/api/`);
  for (const f of fs.readdirSync(DIST, { recursive: true }).map(String).filter((x) => /\.(html|css|js|webmanifest)$/.test(x) && !/vendor/.test(x))) {
    const p = path.join(DIST, f);
    fs.writeFileSync(p, herschrijf(fs.readFileSync(p, 'utf8')));
  }
}

// ------------------------------------------------------------ Wisselen
const oud = `${DOEL}-oud-${process.pid}`;
for (let poging = 0; ; poging++) {
  try {
    if (fs.existsSync(DOEL)) fs.renameSync(DOEL, oud);
    fs.renameSync(DIST, DOEL);
    break;
  } catch (e) {
    if (poging <= 20) { await new Promise((r) => setTimeout(r, 150)); continue; }
    // Windows weigert een map te hernoemen zolang een ander programma er een bestand uit open heeft
    // (bijvoorbeeld een verkenner of een video die nog laadt). Dan de nieuwe bouw eroverheen kopiëren.
    if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code) || !fs.existsSync(DOEL) || fs.existsSync(oud)) throw e;
    console.warn(`dist/ is in gebruik (${e.code}); de nieuwe bouw wordt eroverheen gekopieerd.`);
    fs.cpSync(DIST, DOEL, { recursive: true, force: true });
    fs.rmSync(DIST, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    break;
  }
}
fs.rmSync(oud, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });

// ------------------------------------------------------------- Verslag
const grootte = (rel) => (fs.statSync(path.join(DOEL, rel)).size / 1024).toFixed(1);
console.log(`Gebouwd in ${Date.now() - t0} ms → dist/ (${productie ? 'PRODUCTIE' : 'lokaal'})`);
console.log(`  ${paginas.length} pagina's · css ${grootte('css/site.css')} kB · versie ${versie} · basis-URL ${basisUrl}`);
for (const w of waarschuwingen) console.log(`  ! ${w}`);
