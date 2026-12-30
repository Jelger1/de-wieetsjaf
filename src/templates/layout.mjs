// Paginaschil: <head>, kop met navigatie, voet, mobiele actiebalk.
import { esc, html, icoon, picture, woordmerk } from '../lib/html.mjs';
import { WEEKVOLGORDE, DAGNAMEN, fmtBereik, komendeAfwijkingen, kopAfwijkend } from '../../js/modules/tijden.js';
import { keukenSamenvatting } from './componenten.mjs';
import { fotosKijker } from './fotos.mjs';
import { nieuwsbriefPopup } from './nieuwsbrief.mjs';
import { periodeTekst, CHEFSMENU_ID, arrPad } from '../../js/lib/arrangement-regels.js';

// Hoofdmenu: wat bezoekers het vaakst zoeken. Drie onderdelen hebben een lijstje eronder (sub): eten en drinken, wat er nu
// te boeken is en waar je met een groep kunt zitten. De naam zelf is altijd een gewone link naar het overzicht, dus ook zonder
// JavaScript of met een aanraakscherm is alles te bereiken. In het mobiele menu staan de lijstjes meteen open.
export function navigatie(ctx) {
  const nu = ctx.arrangementen.filter((a) => !a.tot || a.tot >= ctx.vandaag).slice(0, 5);
  return [
    { href: '/menukaart/', label: 'Menukaart', sub: [
      { href: '/menukaart/', label: 'Eten', uitleg: 'Lunch, diner, borrel en desserts' },
      { href: '/drankenkaart/', label: 'Drinken', uitleg: 'Koffie, fris, wijn en cocktails' },
      ...(ctx.chefsmenu ? [{ href: arrPad(CHEFSMENU_ID), label: ctx.chefsmenu.titel, uitleg: 'Menu van de maand', eind: ctx.chefsmenu.tot, vlak: true }] : []),
    ] },
    { href: '/bierkaart/', label: 'Bierkaart' },
    { href: '/walk-in-fridge/', label: 'Walk-in fridge' },
    { href: '/agenda/', label: 'Agenda' },
    { href: '/arrangementen/', label: 'Arrangementen', sub: [
      ...nu.map((a) => ({ href: `/arrangementen/${a.id}/`, label: a.titel, uitleg: periodeTekst(a.tot), eind: a.tot })),
      { href: '/high-wine/', label: 'High Wine', uitleg: 'Wijnen met bijpassende gerechtjes' },
    ] },
    { href: '/groepen/', label: 'Groepen', sub: [
      { href: '/groepen/#in-de-zaak', label: 'In de zaak', uitleg: 'Samen eten vanaf 10 personen' },
      { href: '/de-zaal/', label: 'De zaal', uitleg: `Zaal huren tot ${ctx.site.zaal.maxStaand} personen` },
      { href: '/de-kluis/', label: 'De Kluis', uitleg: `Vergaderen of feest tot ${ctx.site.kluis.maxPersonen} personen` },
    ] },
    { href: '/over-ons/', label: 'Over ons', sub: [
      { href: '/over-ons/', label: 'Ons verhaal', uitleg: `Sinds ${ctx.site.sinds} aan de Markt` },
      { href: '/wandelen/', label: 'Wandelen', uitleg: 'Vier gratis routes vanaf de Markt' },
      { href: '/prinsen/', label: 'Stadsprinsen', uitleg: 'Wie was prins in jouw geboortejaar?' },
    ] },
    { href: '/contact/', label: 'Contact' },
  ];
}
/** Tweede lijn, onder in het mobiele menu. Beermonday kan in het beheer worden uitgezet: dan ook geen link. */
const extraLinks = (ctx) => [
  { href: '/', label: 'Home' },
  ...(ctx.beermonday ? [{ href: '/agenda/beermonday/', label: 'Beermonday' }] : []),
  { href: '/cadeaukaart/', label: 'Cadeaukaart' },
];

/** 'page' = deze pagina, 'true' = een pagina die hieronder valt (De Kluis hoort bij Groepen). In een lijstje telt alleen het onderdeel zelf: op
    /menukaart/chefsmenu/ is dat het Chefsmenu, niet ook 'Eten' (/menukaart/). */
function staat(item, actief, rij = []) {
  if (actief === item.href) return ' aria-current="page"';
  if (rij.some((x) => x.href === actief)) return '';
  if (item.href === '/' || item.href.includes('#')) return '';
  return actief?.startsWith(item.href) || item.sub?.some((x) => !x.href.includes('#') && actief?.startsWith(x.href)) ? ' aria-current="true"' : '';
}
const navLink = (item, actief, rij) => `<a href="${item.href}"${staat(item, actief, rij)}>${esc(item.label)}</a>`;
const eind = (item) => (item.eind ? ` data-eind="${esc(item.eind)}"` : '');
const PIJL = '<svg aria-hidden="true" focusable="false" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2"><path d="m2 4 4 4 4-4"/></svg>';

/** Onderdeel in de kop op een breed scherm; een lijstje opent bij aanwijzen of met het pijltje (js/modules/navigatie.js) */
function kopItem(item, actief) {
  if (!item.sub) return `<li>${navLink(item, actief)}</li>`;
  const id = `sub-${item.href.replace(/\W/g, '')}`;
  return `<li class="hoofdnav__groep" data-submenu>${navLink(item, actief)}<button class="hoofdnav__pijl" type="button" aria-expanded="false" aria-controls="${id}" aria-label="Toon wat er onder ${esc(item.label)} staat">${PIJL}</button>
        <ul class="submenu" id="${id}">${item.sub.map((x) => `<li${x.vlak ? ' class="submenu__vlak"' : ''}${eind(x)}><a href="${x.href}"${staat(x, actief, item.sub)}><span class="submenu__naam">${esc(x.label)}</span>${x.uitleg ? `<span class="submenu__uitleg">${esc(x.uitleg)}</span>` : ''}</a></li>`).join('')}</ul></li>`;
}
/** Onderdeel in het telefoonmenu: de naam gaat naar de pagina, het pijltje klapt open wat eronder valt (js/modules/navigatie.js) */
function mobielItem(item, actief, i) {
  if (!item.sub) return `<li style="--i:${i}">${navLink(item, actief)}</li>`;
  const id = `uitklap-${item.href.replace(/\W/g, '')}`;
  return `<li class="navpaneel__groep" style="--i:${i}">${navLink(item, actief)}<button class="navpaneel__pijl" type="button" aria-expanded="false" aria-controls="${id}" aria-label="Toon wat er onder ${esc(item.label)} staat">${PIJL}</button><div class="navpaneel__uitklap" id="${id}"><ul class="navpaneel__sub">${item.sub.map((x) => `<li${eind(x)}>${navLink(x, actief, item.sub)}</li>`).join('')}</ul></div></li>`;
}

export function reserveerKnop(ctx, { tekst = 'Reserveer een tafel', klasse = 'knop', service = null, bron = '', aria = '' } = {}) {
  const g = ctx.integraties.reserveren.guestplan;
  const href = service ? g.serviceLink.replace('{service}', service).replace('{accessKey}', g.accessKey) : g.directeLink;
  return `<a class="${klasse}" href="${esc(href)}" data-reserveer${service ? ` data-service="${esc(service)}"` : ''}${bron ? ` data-bron="${esc(bron)}"` : ''}${aria ? ` aria-label="${esc(aria)}"` : ''} rel="noopener">${esc(tekst)}</a>`;
}

// Vaste Reserveer-knoppen (kop, actiebalk). Een pagina met een eigen reservering (gondel, kerstmenu, High Wine)
// geeft reserveerAnker mee, zodat niemand daar per ongeluk een gewone tafel boekt:
//  - { service }: er is één dienst, dus de knoppen openen meteen die dienst;
//  - { href }: er valt iets te kiezen (dag of optie), dus ze springen naar de knoppen op de pagina.
// Ze blijven 'Reserveer' heten, of 'kort' als er op die pagina niets te reserveren valt ('Aanvragen' bij De Kluis).
// 'tekst' is de volle naam, voor schermlezers.
function vasteReserveerKnop(ctx, anker, opts) {
  if (!anker) return reserveerKnop(ctx, opts);
  const tekst = anker.kort || opts.tekst;
  const aria = tekst === anker.tekst ? '' : anker.tekst;
  if (anker.service) return reserveerKnop(ctx, { ...opts, tekst, aria, service: anker.service });
  return `<a class="${opts.klasse}" href="${esc(anker.href)}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${esc(tekst)}</a>`;
}

/** De eigen reserveringen van een arrangement, per optie of per dag. Leeg: je reserveert er gewoon een tafel voor. */
export const eigenDiensten = (a) => [...(a.opties || []).flatMap((o) => o.diensten || []), ...(a.reserveren?.diensten || [{ service: a.reserveren?.guestplanService }])].filter((d) => d.service);

/** reserveerAnker voor een arrangement of evenement: 'diensten' zijn de reserveringen die op de pagina staan. */
export function eigenReservering(diensten, tekst) {
  const open = diensten.filter((d) => d.service && !d.uitverkocht);
  if (!open.length) return null; // geen eigen dienst, of alles uitverkocht: dan gewoon een tafel
  return open.length === 1 ? { service: open[0].service, tekst } : { href: '#reserveren', tekst };
}

function kop(ctx, actief, anker = null) {
  return html`
<header class="site-kop">
  <div class="container site-kop__binnen">
    <a class="site-kop__logo" href="/" aria-label="Dé Wieëtsjaf, naar de homepage">${woordmerk()}</a>
    <nav class="hoofdnav" id="hoofdnav" aria-label="Hoofdmenu">
      <ul class="hoofdnav__lijst">${navigatie(ctx).map((n) => kopItem(n, actief))}</ul>
    </nav>
    <div class="site-kop__acties">
      ${vasteReserveerKnop(ctx, anker, { tekst: 'Reserveer', klasse: 'knop knop--reserveer', bron: 'kop' })}
      <button class="navknop" type="button" aria-expanded="false" aria-controls="navpaneel"><svg class="icoon navknop__icoon" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><path class="navknop__lijn navknop__lijn--1" d="M3 6.5h18"/><path class="navknop__lijn navknop__lijn--2" d="M3 12h18"/><path class="navknop__lijn navknop__lijn--3" d="M3 17.5h18"/></svg><span class="navknop__tekst">Menu</span></button>
    </div>
  </div>
</header>
<div class="navpaneel donker" id="navpaneel" hidden>
  <nav aria-label="Hoofdmenu (mobiel)">
    <ul class="navpaneel__lijst">${[{ href: '/reserveren/', label: 'Reserveren' }, ...navigatie(ctx)].map((n, i) => mobielItem(n, actief, i))}</ul>
    <ul class="navpaneel__extra">${extraLinks(ctx).map((n) => `<li>${navLink(n, actief)}</li>`)}</ul>
  </nav>
  <div class="navpaneel__voet">
    <span>${esc(ctx.site.adres.straat)}, ${esc(ctx.site.adres.plaats)}</span>
    <a href="tel:${ctx.site.telefoon.e164}">${esc(ctx.site.telefoon.weergave)}</a>
    <a href="mailto:${esc(ctx.site.email)}">${esc(ctx.site.email)}</a>
  </div>
</div>`;
}

// Makersvermelding: ontwerp en realisatie door JelgersDesign (zelfde opzet als bij Brouwerij Rolduc).
// Bewust rel="noopener" zonder "noreferrer", zodat bezoeken vanaf deze site in de statistieken van
// jelgersdesign.nl als verwijzing zichtbaar zijn.
export const MAKER = { naam: 'JelgersDesign', url: 'https://jelgersdesign.nl/', persoon: 'Jelger Sieler' };
const MAKER_LOGO = '<svg class="site-voet__maker-logo" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><rect width="512" height="512" rx="112" fill="#080a0d"/><g transform="translate(91 102.2) scale(1.3043)"><path fill="#03bcca" d="M244.05,41.54l-56.7,39.7-9.35-4.97-21.23-11.27-13.63-7.23c-.8-.43-1.77-.37-2.52.15l-12.5,8.75-.19-.1-57.35-30.45,13.72-9.6,17.93-12.56c23.79-16.66,54.91-18.57,80.56-4.95l15.74,8.36,14.93,7.93,21.23,11.27,9.35,4.97Z"/><path fill="#f3fffd" d="M253,149.99l-56.77,39.75-27.91,19.54-17.95,12.57c-23.79,16.66-54.91,18.57-80.56,4.95l-23.48-12.46-27.9-14.81-9.35-4.96,56.72-39.72,9.35,4.96,26.6,14.12c.8.43,1.77.37,2.52-.15l23.47-16.43c1.48-1.03,1.34-3.27-.25-4.11l-24.41-12.96-9.35-4.96-21.23-11.27,56.77-39.75,21.23,11.27,9.35,4.96,27.9,14.81,65.28,34.65Z"/><polygon fill="#f10067" points="114.31 76.36 57.54 116.11 0 85.57 56.77 45.81 114.31 76.36"/></g></svg>';

/** Dagen met dezelfde tijden bij elkaar: [['ma'], ['di', 'wo', 'do'], …], in de volgorde van de week. */
const dagenSamen = (tijden) => WEEKVOLGORDE.reduce((rijen, d) => {
  const vorige = rijen.at(-1);
  if (vorige && String(tijden[vorige[0]]) === String(tijden[d])) vorige.push(d); else rijen.push([d]);
  return rijen;
}, []);
const dagKort = (d) => DAGNAMEN[d].slice(0, 2);

// Op de telefoon toont de voet alleen wat niet in het menu staat (.in-menu gaat daar uit): het menu is er altijd één tik weg.
function voet(ctx, pad = '', anker = null) {
  const s = ctx.site;
  const afwijkingen = komendeAfwijkingen(ctx.tijden, ctx.vandaag);
  const j = s.juridisch;
  const juridischeRegel = [`© ${new Date().getFullYear()} ${s.naam}`, j.statutaireNaam, j.kvkNummer && `KvK ${j.kvkNummer}`, j.btwId && `btw ${j.btwId}`].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join(' ');
  return html`
<footer class="site-voet donker">
  <div class="container">
    <div class="site-voet__raster">
      <div class="site-voet__merk">
        <a href="/" aria-label="Dé Wieëtsjaf, naar de homepage">${woordmerk()}</a>
        <p>Lunch, diner, borrel en feestzaal aan de Markt in Kerkrade. Sinds ${s.sinds}.</p>
      </div>
      <div>
        <h2>Bezoek</h2>
        <address>
          ${esc(s.adres.straat)}<br>${esc(s.adres.postcode)} ${esc(s.adres.plaats)}<br>
          <a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a><br>
          <a href="mailto:${esc(s.email)}">${esc(s.email)}</a>
        </address>
        <p class="klein" style="margin-top:var(--s-3)"><a href="${esc(s.routeUrl)}" rel="noopener">Route plannen</a></p>
      </div>
      <div>
        <h2>Open</h2>
        <dl class="site-voet__tijden">
          ${dagenSamen(ctx.tijden.zaak).map((r) => `<dt>${dagKort(r[0])}${r.length > 1 ? `${r.length > 2 ? ' –' : ' en'} ${dagKort(r.at(-1))}` : ''}</dt><dd>${fmtBereik(ctx.tijden.zaak[r[0]]).replace(/\s*uur$/, '')}</dd>`)}
        </dl>
        <p class="klein" style="margin-top:var(--s-3)">${keukenSamenvatting(ctx.tijden)}.<br><a href="/contact/#openingstijden">Alle tijden</a></p>
        ${afwijkingen.length ? `<p class="klein" data-eind="${afwijkingen.at(-1).eind}"><a href="/contact/#feestdagen">${esc(kopAfwijkend(afwijkingen))}</a></p>` : ''}
      </div>
      <nav class="site-voet__nav" aria-label="Alle pagina’s">
        <div class="in-menu">
          <h2>Eten & drinken</h2>
          <ul>
            <li><a href="/reserveren/">Reserveren</a></li>
            <li><a href="/menukaart/">Menukaart</a></li>
            <li><a href="/drankenkaart/">Drankenkaart</a></li>
            <li><a href="/bierkaart/">Bierkaart</a></li>
            <li><a href="/walk-in-fridge/">Walk-in fridge</a></li>
            <li><a href="/arrangementen/">Arrangementen</a></li>
            <li><a href="/high-wine/">High Wine</a></li>
          </ul>
        </div>
        <div class="in-menu">
          <h2>Groepen</h2>
          <ul>
            <li><a href="/groepen/">Met een groep</a></li>
            <li><a href="/de-zaal/">Zaal huren</a></li>
            <li><a href="/de-kluis/">Vergaderen in De Kluis</a></li>
          </ul>
        </div>
        <div>
          <h2>Meer</h2>
          <ul>
            <li class="in-menu"><a href="/agenda/">Agenda</a></li>
            ${ctx.beermonday ? '<li class="in-menu"><a href="/agenda/beermonday/">Beermonday</a></li>' : ''}
            <li class="in-menu"><a href="/cadeaukaart/">Cadeaukaart</a></li>
            <li class="in-menu"><a href="/over-ons/">Over ons</a></li>
            <li class="in-menu"><a href="/wandelen/">Wandelen</a></li>
            <li><a href="/cadeaukaart/#punten">Punten sparen</a></li>
            <li class="in-menu"><a href="/contact/">Contact</a></li>
            ${s.nieuwsbrief?.aanmelden ? '<li><a href="/agenda/#nieuwsbrief">Nieuwsbrief</a></li>' : ''}
            ${s.vacature?.open ? '<li><a href="/werken-bij/">Werken bij</a></li>' : ''}
            <li><a href="${esc(s.social.instagram)}" rel="noopener">Instagram</a></li>
            <li><a href="${esc(s.social.facebook)}" rel="noopener">Facebook</a></li>
          </ul>
        </div>
      </nav>
    </div>
    <div class="site-voet__onder">
      <p class="puntregel">${juridischeRegel}</p>
      <ul>
        <li><a href="/privacy/">Privacy</a></li>
        <li><a href="/cookies/">Cookies</a></li>
        <li><a href="/toegankelijkheid/">Toegankelijkheid</a></li>
        <li><a href="/voorwaarden/loyaltyprogramma/">Voorwaarden loyaltyprogramma</a></li>
        ${ctx.integraties.consent.actief ? '<li><button type="button" class="linkknop" data-consent-open>Cookievoorkeuren</button></li>' : ''}
      </ul>
      <p class="site-voet__nix">Geniet, maar drink met mate. <img src="/assets/brand/nix18-wit.svg" alt="NIX18" width="73" height="20"></p>
      <p class="site-voet__maker">
        <span>Ontwerp en realisatie:</span>
        <a class="site-voet__maker-merk" href="${MAKER.url}" target="_blank" rel="noopener">${MAKER_LOGO}${MAKER.naam}<span class="sr-only"> (opent in een nieuw tabblad)</span></a>
      </p>
    </div>
  </div>
</footer>
<nav class="actiebalk" aria-label="Snelle acties">
  <a href="tel:${s.telefoon.e164}">${icoon('telefoon')}<span>Bel</span></a>
  <a href="${esc(s.routeUrl)}" rel="noopener">${icoon('route')}<span>Route</span></a>
  ${vasteReserveerKnop(ctx, anker, { tekst: 'Reserveer', klasse: 'actiebalk__reserveer', bron: 'actiebalk' })}
</nav>`;
}

/**
 * Volledige pagina.
 * p: { pad, titel, omschrijving, inhoud, jsonld[], ogBeeld, noindex, paginaCss[], modules[], body klasse }
 */
export function pagina(ctx, p) {
  const url = ctx.basisUrl + p.pad;
  const titel = p.pad === '/' ? p.titel : `${p.titel} | ${ctx.site.naam}`;
  const robots = ctx.productie && !p.noindex ? 'index, follow, max-image-preview:large' : 'noindex, nofollow';
  const googleCodes = ctx.productie && p.pad === '/' ? ctx.integraties.zoekmachines?.googleVerificatie || [] : [];
  const og = ctx.basisUrl + (p.ogBeeld || '/assets/og/og-standaard.jpg');
  const config = {
    reserveren: ctx.integraties.reserveren,
    bezoekcijfers: ctx.integraties.bezoekcijfers,
    consent: { ...ctx.integraties.consent, categorieen: ctx.integraties.consent.categorieen.filter((c) => c.inGebruik !== false) },
    tijden: { zaak: ctx.tijden.zaak, keuken: ctx.tijden.keuken, afwijkend: ctx.tijden.afwijkend },
    telefoon: ctx.site.telefoon,
    terugkerend: ctx.agenda.terugkerend.map(({ id, regel, tijd, actief, uitzonderingen, extraData, brouwerijPerDatum }) => ({ id, regel, tijd, actief, uitzonderingen, extraData, brouwerijPerDatum })),
    versie: ctx.versie,
  };
  const metFotos = p.inhoud.includes('<a class="fotolink'); // fotoLink() gebruikt: dan hoort de fotokijker erbij
  const modules = ['main', ...(p.modules || []), ...(metFotos ? ['fotos'] : [])];
  return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titel)}</title>
<meta name="description" content="${esc(p.omschrijving)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="${robots}">${googleCodes.map((c) => `\n<meta name="google-site-verification" content="${esc(c)}">`).join('')}
<meta name="theme-color" content="#11271b">
<meta property="og:type" content="${p.ogType || 'website'}">
<meta property="og:locale" content="nl_NL">
<meta property="og:site_name" content="${esc(ctx.site.naam)}">
<meta property="og:title" content="${esc(p.ogTitel || titel)}">
<meta property="og:description" content="${esc(p.omschrijving)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(og)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="author" href="/humans.txt">
<link rel="preload" href="/assets/fonts/bebas-neue.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossorigin>
${p.preload || ''}
<link rel="stylesheet" href="/css/site.css?v=${ctx.versie}">
<script>${ctx.inlineScript}</script>
<script type="speculationrules">${ctx.vooruit}</script>
${(p.jsonld || []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
<script type="application/json" id="site-config">${JSON.stringify(config, (k, v) => (k.startsWith('_') ? undefined : v)).replace(/</g, '\\u003c')}</script>
</head>
<body class="${p.bodyKlasse || ''}">
<a class="skiplink" href="#inhoud">Naar de inhoud</a>
${kop(ctx, p.actief || p.pad, p.reserveerAnker)}
<main id="inhoud" tabindex="-1"${metFotos ? ' data-fotos' : ''}>
${p.inhoud}
${metFotos ? fotosKijker() : ''}</main>
${voet(ctx, p.pad, p.reserveerAnker)}${nieuwsbriefPopup(ctx, p)}
${ctx.metaPixel ? `<script type="text/plain" data-consent="marketing" data-src="/js/meta-pixel.js?v=${ctx.versie}" data-pixel="${esc(ctx.metaPixel.id)}" data-domeinen="${esc((ctx.metaPixel.domeinen || []).join(','))}"></script>
` : ''}${modules.map((m) => `<script type="module" src="/js/${m === 'main' ? 'main' : `modules/${m}`}.js?v=${ctx.versie}"></script>`).join('\n')}
</body>
</html>
`;
}

/**
 * Zoekresultaten tonen ± 60 tekens titel; achter elke titel komt nog ' | Dé Wieëtsjaf' (15 tekens).
 * Past 'titel · toevoeging' niet, dan de terugval (standaard alleen de titel).
 */
export const passendeTitel = (titel, toevoeging, terugval = titel) => (toevoeging && `${titel} · ${toevoeging}`.length <= 46 ? `${titel} · ${toevoeging}` : terugval);

/** Omschrijving voor zoekresultaten (max. ± 155 tekens): de lange versie als die past, anders de korte, anders afgekapt op een heel woord. */
export function passendeOmschrijving(lang, kort = lang, max = 155) {
  if (lang.length <= max) return lang;
  if (kort.length <= max) return kort;
  return `${kort.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

/** Titel van een pagina. beeld: foto naast de titel, alleen op een breed scherm (daar bleef de rechterhelft anders leeg). */
export function paginakop(ctx, { titel, lead, kruimel = [], extra = '', klasse = '', beeld = '', beeldOveral = false }) {
  // Een titel met een heel lang woord (zoals 'loyaltyprogramma') krijgt een bredere kop,
  // anders past dat woord niet binnen de 16ch en wordt het midden in het woord afgebroken.
  // Geef zo'n woord ook een zacht afbreekstreepje (&shy;) voor smalle telefoons.
  const langsteWoord = Math.max(...String(titel).replace(/<[^>]*>|&shy;|\u00ad/g, '').split(/[\s-]+/).map((w) => w.length));
  if (langsteWoord >= 13) klasse = `${klasse} paginakop--lang`.trim();
  if (beeld) klasse = `${klasse} paginakop--beeld`.trim();
  return html`
<header class="paginakop ${klasse}">
  <div class="container paginakop__inhoud">
    ${beeld ? '<div class="paginakop__tekst">' : ''}
    ${kruimel.length ? `<nav class="kruimel" aria-label="Kruimelpad"><ol><li><a href="/">Home</a></li>${kruimel.map((k, i) => i === kruimel.length - 1 ? `<li aria-current="page">${esc(k.label)}</li>` : `<li><a href="${k.href}">${esc(k.label)}</a></li>`).join('')}</ol></nav>` : ''}
    <h1>${titel}</h1>
    ${lead ? `<p class="lead">${lead}</p>` : ''}
    ${extra}
    ${beeld ? `</div>${picture(beeld, { klasse: 'foto paginakop__foto', ...(beeldOveral ? { sizes: '(min-width: 64rem) 30rem, 100vw', laden: 'eager', prioriteit: true } : { sizes: '30rem' }) })}` : ''}
  </div>
</header>`;
}

export function kruimelJsonLd(ctx, kruimel) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ label: 'Home', href: '/' }, ...kruimel].map((k, i) => ({
      '@type': 'ListItem', position: i + 1, name: k.label, item: ctx.basisUrl + (k.href || ''),
    })),
  };
}
