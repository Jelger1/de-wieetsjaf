// Beheer van de website: opstarten, inloggen, navigeren (#/agenda, #/team …), de balk bovenin en de publicatiestatus.
import { sb, config, mijnGegevens, werkMijBij, foutTekst, onderweg, controleerOnline } from './api.js';
import { toonInloggen, toonVergeten, toonLink } from './inloggen.js';
import { esc, $, $$, melding, ruimMist, bevestig, venster } from './ui.js';
import { staat, voorletters } from './staat.js';
import { overzicht, account, hulpScherm, rondleiding } from './schermen.js';
import { agendaLijstScherm, agendaFormulier } from './agenda.js';
import { beermondayScherm } from './beermonday.js';
import { arrangementenScherm, arrangementFormulier } from './arrangementen.js';
import { CHEFSMENU_ID } from '../lib/arrangement-regels.js';
import { menuScherm, gerechtFormulier, groepFormulier } from './menu.js';
import { tijdenScherm } from './tijden.js';
import { teamScherm } from './team.js';
import { soortInfo } from './soorten.js';

const app = document.getElementById('app');
const logo = () => document.getElementById('logo-sjabloon').innerHTML;

/** '#/agenda/kerst-2026?kopie=x' → { pad: '/agenda/kerst-2026', delen: ['agenda','kerst-2026'], params } */
export function route() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [pad, query = ''] = h.split('?');
  return { pad, params: new URLSearchParams(query), delen: pad.split('/').filter(Boolean) };
}

// --------------------------------------------------------------------------------------------- opstarten
let bezigMetStarten = null;
function start() {
  bezigMetStarten ??= opstarten().finally(() => { bezigMetStarten = null; });
  return bezigMetStarten;
}

async function opstarten() {
  const r = route();
  if (r.pad === '/link') {
    toonLink(app, r.params, ({ welkom }) => {
      if (!welkom) melding('Je nieuwe wachtwoord is opgeslagen.');
      start();
    });
    return;
  }
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    staat.ik = null;
    if (r.pad === '/vergeten') toonVergeten(app, r.params.get('email') || ''); // adres kan al in de link staan (uitlegmail)
    else toonInloggen(app, { melding: staat.melding });
    staat.melding = '';
    return;
  }
  let ik;
  try { ik = await mijnGegevens(); } catch (e) { foutScherm(e); return; }
  if (!ik) { await sb.auth.signOut({ scope: 'local' }); return; }
  if (ik.geenToegang) { geenToegang(ik.email); return; }
  staat.ik = ik;
  schil();
  werkMijBij({ laatst_gezien: new Date().toISOString() }).catch(() => {});
  await scherm();
  controleerStatus();
  if (!ik.onboarding_klaar) rondleiding();
}

sb.auth.onAuthStateChange((gebeurtenis) => {
  // Geen andere Supabase-aanroepen direct in deze terugroep (kan vastlopen); daarom via setTimeout.
  if (gebeurtenis === 'SIGNED_OUT') {
    staat.ik = null;
    staat.bewaker = null;
    setTimeout(start, 0);
  } else if (gebeurtenis === 'SIGNED_IN' && !staat.ik && route().pad !== '/link') {
    setTimeout(start, 0);
  }
});

function foutScherm(fout) {
  console.error(fout);
  app.innerHTML = `<main class="inlog"><div class="inlog__kaart">
    <div class="inlog__logo">${logo()}</div>
    <h1 class="inlog__titel">Even geen verbinding</h1>
    <p>${esc(foutTekst(fout))}</p>
    <button class="knop knop--breed" type="button" data-opnieuw>Opnieuw proberen</button>
  </div></main>`;
  $('[data-opnieuw]', app).addEventListener('click', () => start());
}

function geenToegang(email) {
  app.innerHTML = `<main class="inlog"><div class="inlog__kaart">
    <div class="inlog__logo">${logo()}</div>
    <p class="inlog__label">Beheer website</p>
    <h1 class="inlog__titel">Geen toegang</h1>
    <p>Je bent ingelogd als <strong>${esc(email)}</strong>, maar dit account mag (nog) niet in het beheer.</p>
    <p class="inlog__klein">Hoort dit wel zo? Vraag de beheerder van de website om je (opnieuw) uit te nodigen.</p>
    <button class="knop knop--rand knop--breed" type="button" data-uit>Uitloggen</button>
  </div></main>`;
  $('[data-uit]', app).addEventListener('click', () => sb.auth.signOut());
}

// ------------------------------------------------------------------------------------- balk en navigatie
const NAV = [['overzicht', '#/', 'Overzicht'], ['agenda', '#/agenda', 'Agenda'], ['arrangementen', '#/arrangementen', 'Arrangementen'], ['menukaart', '#/menukaart', 'Menukaart'], ['openingstijden', '#/openingstijden', 'Openingstijden'], ['team', '#/team', 'Team'], ['hulp', '#/hulp', 'Hulp']];

function schil() {
  const ik = staat.ik;
  app.innerHTML = `<header class="kop">
    <div class="kop__binnen">
      <a class="kop__logo" href="#/" aria-label="Naar het overzicht">${logo()}</a>
      <span class="kop__label">Beheer</span>
      <span class="kop__ruimte"></span>
      <button class="status" type="button" data-status hidden></button>
      <a class="kop__account" href="#/account" data-nav-account><span class="sr-only">Je account: </span><span class="avatar avatar--klein" aria-hidden="true">${esc(voorletters(ik.naam, ik.email))}</span><span class="kop__naam">${esc(ik.naam || ik.email)}</span></a>
    </div>
  </header>
  <nav class="nav" aria-label="Beheer">
    <ul>${NAV.map(([sleutel, href, tekst]) => `<li><a href="${href}" data-nav="${sleutel}">${tekst}</a></li>`).join('')}
      <li class="nav__site"><a href="${esc(config.basis)}/" target="_blank" rel="noopener">Bekijk de site <span aria-hidden="true">↗</span></a></li>
    </ul>
  </nav>
  <main class="hoofd" id="hoofd" tabindex="-1"></main>`;
  $('[data-status]', app).addEventListener('click', uitlegStatus);
  tekenStatus();
}

// Naam aangepast (rondleiding of account): balk bijwerken, en de begroeting op het overzicht
addEventListener('ik-gewijzigd', () => {
  const ik = staat.ik;
  if (!ik) return;
  const naam = $('.kop__naam');
  if (naam) naam.textContent = ik.naam || ik.email;
  const avatar = $('.kop__account .avatar');
  if (avatar) avatar.textContent = voorletters(ik.naam, ik.email);
  if (!route().delen.length && !staat.bewaker?.()) scherm();
});

let schermNummer = 0;
async function scherm({ focus = false } = {}) {
  const hoofd = $('#hoofd');
  if (!hoofd) return;
  ruimMist();
  const r = route();
  const [deel, sub, sub2] = r.delen;
  const hier = { beermonday: 'agenda', drankenkaart: 'menukaart' }[deel] || deel || 'overzicht'; // Beermonday hoort bij de agenda, drinken bij de menukaart
  for (const a of $$('[data-nav]', app)) {
    if (a.dataset.nav === hier) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  // Elk scherm tekent in een eigen vak: klikt iemand snel door, dan tekent een traag oud scherm in een vak dat al weg is.
  const nr = ++schermNummer;
  const vak = document.createElement('div');
  vak.className = 'scherm';
  vak.innerHTML = '<p class="laden" role="status"><span class="spinner" aria-hidden="true"></span>&nbsp; Laden…</p>';
  hoofd.replaceChildren(vak);
  try {
    if (!deel) await overzicht(vak);
    else if (deel === 'agenda' && !sub) await agendaLijstScherm(vak);
    else if (deel === 'agenda') await agendaFormulier(vak, sub === 'nieuw' ? null : decodeURIComponent(sub), r.params);
    else if (deel === 'beermonday') await beermondayScherm(vak);
    else if (deel === 'arrangementen' && !sub) await arrangementenScherm(vak);
    else if (deel === 'arrangementen' && sub === CHEFSMENU_ID) { location.replace(`#/menukaart/${CHEFSMENU_ID}`); return; }
    else if (deel === 'arrangementen') await arrangementFormulier(vak, sub === 'nieuw' ? null : decodeURIComponent(sub), r.params);
    else if (deel === 'menukaart' && !sub) await menuScherm(vak);
    else if (deel === 'drankenkaart') await menuScherm(vak, { drank: true });
    else if (deel === 'menukaart' && sub === CHEFSMENU_ID) await arrangementFormulier(vak, CHEFSMENU_ID, r.params); // wordt bewaard als arrangement, hoort bij de menukaart
    else if (deel === 'menukaart' && !sub2) await groepFormulier(vak, decodeURIComponent(sub));
    else if (deel === 'menukaart') await gerechtFormulier(vak, decodeURIComponent(sub), sub2);
    else if (deel === 'openingstijden') await tijdenScherm(vak);
    else if (deel === 'team') await teamScherm(vak);
    else if (deel === 'hulp') await hulpScherm(vak);
    else if (deel === 'account') await account(vak);
    else { location.replace('#/'); return; }
  } catch (fout) {
    console.error(fout);
    if (nr !== schermNummer) return;
    vak.innerHTML = `<div class="melding melding--fout" role="alert"><p>${esc(foutTekst(fout))}</p><p><button class="knop knop--klein knop--licht" type="button" data-opnieuw>Opnieuw proberen</button></p></div>`;
    $('[data-opnieuw]', vak).addEventListener('click', () => scherm());
  }
  if (nr !== schermNummer) return;
  const h1 = $('h1', vak);
  document.title = `${h1?.textContent.trim() || 'Beheer'} | Beheer Dé Wieëtsjaf`;
  if (focus) {
    scrollTo({ top: 0, behavior: 'instant' });
    if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  }
}

addEventListener('opnieuw-laden', () => { if (staat.ik && !staat.bewaker?.()) scherm(); });

// Navigeren, met een vangnet voor niet-opgeslagen wijzigingen
let terugzetten = false, vraagt = false;
addEventListener('hashchange', async () => {
  if (terugzetten) { terugzetten = false; return; }
  if (vraagt) return; // er staat al een vraag open: het antwoord geldt voor waar je dan heen wilt
  // Een open venster hoort bij het scherm waar je weggaat. De rondleiding niet: die blijft staan tot je hem uit hebt.
  const sluit = (soort) => { for (const d of $$(`dialog.venster${soort}[open]:not(.venster--rondleiding)`)) d.close(); };
  let doorgaan;
  vraagt = true;
  try {
    // Er wordt net opgeslagen: eerst afwachten of dat lukt. Een vraag die daarbij hoort (‘Daar ook aanpassen?’) blijft dus staan.
    if (staat.opslag) { if (staat.bewaker?.()) await staat.opslag.catch(() => {}); } else sluit('.venster--vraag');
    doorgaan = !staat.bewaker?.() || await bevestig({
      titel: 'Niet opgeslagen',
      tekst: 'Je hebt dingen veranderd die nog niet zijn opgeslagen. Wil je weg zonder op te slaan?',
      ja: 'Weg zonder opslaan', nee: 'Blijven', gevaar: true,
    });
  } finally { vraagt = false; }
  if (!doorgaan) {
    if (location.hash !== staat.hash) { terugzetten = true; location.hash = staat.hash; }
    return;
  }
  if (!staat.opslag) sluit(''); // ‘Kies een foto’ en ‘Voorbeeld’ pas nu: bij ‘Blijven’ ga je daar gewoon verder
  staat.bewaker = null;
  staat.hash = location.hash;
  if (!staat.ik || route().pad === '/link') start();
  else scherm({ focus: true });
});
addEventListener('beforeunload', (e) => { if (staat.bewaker?.()) e.preventDefault(); });
// Klik op een link naar het scherm waar je al bent: dat scherm opnieuw laden (de browser doet dan zelf niets)
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#/"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
  if (a.getAttribute('href') === (location.hash || '#/')) {
    e.preventDefault();
    if (staat.ik) scherm({ focus: true }); else start();
  }
});

// ------------------------------------------------------------------------------------ publicatiestatus
// Na opslaan bouwt de site zich opnieuw op (zie docs/14-beheer.md). Bovenin staat zolang 'onderweg naar de site'.
function tekenStatus() {
  const el = $('[data-status]');
  if (!el || el.classList.contains('status--klaar')) return;
  const n = onderweg().length;
  el.hidden = !n;
  if (n) el.innerHTML = `<span class="status__stip" aria-hidden="true"></span><span>${n}<span class="status__meer"> ${n === 1 ? 'wijziging' : 'wijzigingen'}</span> onderweg<span class="status__meer"> naar de site</span></span>`;
}
async function controleerStatus() {
  if (!staat.ik || !onderweg().length) return;
  const { klaar, wacht } = await controleerOnline();
  for (const k of klaar) {
    const [soort, ...id] = k.sleutel.split('/');
    if (k.versie === null) melding(`‘${k.titel}’ staat niet meer op de site.`);
    else melding(`‘${k.titel}’ staat nu online.`, { actie: { tekst: 'Bekijk', doe: () => window.open(soortInfo(soort, id.join('/')).site, '_blank', 'noopener') } });
  }
  const el = $('[data-status]');
  if (el && klaar.length && !wacht.length) {
    el.hidden = false;
    el.classList.add('status--klaar');
    el.innerHTML = '<span class="status__stip" aria-hidden="true"></span><span>Alles staat online</span>';
    setTimeout(() => { el.classList.remove('status--klaar'); tekenStatus(); }, 8000);
  } else tekenStatus();
  if (klaar.length) window.dispatchEvent(new CustomEvent('online-bijgewerkt'));
}
addEventListener('publicatie', tekenStatus);
setInterval(controleerStatus, 20_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) controleerStatus(); });

function uitlegStatus() {
  const lijst = onderweg();
  const d = venster(`<form method="dialog" class="venster__binnen">
    <h2 class="venster__titel">Onderweg naar de site</h2>
    <p>Na het opslaan bouwt de website zich opnieuw op. Dat duurt meestal <strong>2 tot 10 minuten</strong>. Je hoeft niets te doen en je mag dit scherm gewoon sluiten.</p>
    ${lijst.length ? `<ul>${lijst.map((o) => `<li>${esc(o.titel)}${o.versie === null ? ' (van de site halen)' : ''}</li>`).join('')}</ul>` : '<p>Alles staat online.</p>'}
    <p class="klein">Staat iets na een half uur nog niet goed? Kijk bij <a href="#/hulp">Hulp</a>.</p>
    <div class="knoppen knoppen--eind"><button class="knop">Oké</button></div>
  </form>`);
  $('a', d)?.addEventListener('click', () => d.close());
}

start();
