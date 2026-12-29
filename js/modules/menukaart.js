// Menukaart, drankenkaart en bierkaart: zoeken (js/lib/menu-zoek.js), printknop en actieve sectie in de navigatie. Op de
// menukaart ook het vegetarisch-filter en de verwijzing naar de drankenkaart; de andere twee hebben die onderdelen niet.
import { normaliseer, zoekwoorden, zonderVulling, vraagOver, zoektAnders, huisbieren, isEis, mistHuisbier, past, ZEEVRUCHT, BIJ_ONDERDEEL } from '../lib/menu-zoek.js';

const kaart = document.querySelector('.menukaart');
const gereedschap = document.querySelector('[data-menugereedschap]');
const zoek = document.querySelector('[data-menuzoek]');
const veg = document.querySelector('[data-menuveg]');
const teller = document.querySelector('[data-menuteller]');
const leeg = document.querySelector('[data-menuleeg]');
const leegTekst = leeg?.querySelector('[data-menuleeg-tekst]') || leeg; // de verwijzing naar een andere kaart erachter blijft staan
const meldingen = Object.fromEntries([...document.querySelectorAll('[data-menumelding]')].map((m) => [m.dataset.menumelding, m]));
const { een = 'gerecht', meer = 'gerechten' } = gereedschap?.dataset || {};
const tel = (n) => `${n} ${n === 1 ? een : meer}`;
// De namen op de drankenkaart: wie op de menukaart 'mojito' of 'cappuccino' zoekt, krijgt de weg daarheen
const dranken = zoekwoorden(gereedschap?.dataset.dranken || '');
const RIJEN = '.menudeel :is(.gerecht, .tapbier)';
let gerechten = [];
const uitgelicht = [...document.querySelectorAll('.menu-uitgelicht')];
const tabs = document.querySelector('.menunav__lijst');
const links = [...document.querySelectorAll('.menunav__lijst a')];
const rustig = matchMedia('(prefers-reduced-motion: reduce)');

/** V of V* op de kaart, of een gerecht uit de groep 'Vegetarisch' */
const isVeg = (g) => Boolean(g.dataset.veg) || g.closest('.menugroep')?.dataset.vegGroep === 'true';
// Je zoekt in het gerecht zelf en in de kopjes erboven: 'vis', 'tosti' of 'dessert' geeft dan die hele groep.
// Typ je 'vegetarisch' of 'vega', dan krijg je hetzelfde als met het vinkje.
function verzamel() {
  gerechten = [...document.querySelectorAll(RIJEN)];
  gerechten.forEach((g) => {
    const vak = g.closest('.menugroep');
    const groep = vak?.querySelector('h3');
    const deel = g.closest('.menudeel');
    const extra = [BIJ_ONDERDEEL[vak?.id || groep?.id], BIJ_ONDERDEEL[deel?.id], isVeg(g) && 'vegetarische vega veggie'];
    g.dataset.zoekN = normaliseer([g.dataset.zoek || g.textContent, groep?.textContent, deel?.querySelector('.kaartkop__woord')?.textContent, ...extra].filter(Boolean).join(' '));
  });
}
verzamel();
uitgelicht.forEach((u) => { u.dataset.zoekN = normaliseer(u.textContent); });
const chef = normaliseer(meldingen.chef?.dataset.woorden || ''); // wat er op het Chefsmenu staat, dat een eigen pagina heeft

/** Laat alleen zien wat bij je zoekwoord en het vinkje past. Geeft terug of er nu iets gefilterd is. */
function pasToe() {
  const getypt = zoekwoorden(zoek.value);
  let woorden = zonderVulling(getypt, een);
  const alleenVeg = Boolean(veg?.checked);
  const pas = () => {
    for (const g of gerechten) g.hidden = !woorden.every((w) => past(w, g.dataset.zoekN)) || (alleenVeg && !isVeg(g));
    return gerechten.filter((g) => !g.hidden).length;
  };
  let n = pas();
  // Bierkaart: vraagt iemand naar een van onze eigen bieren, dan vindt hij dat ook met iets erbij ('Sanctus op fles'). Dat dat er
  // niet bij hoort, staat er dan boven
  const opDeLijst = (w) => gerechten.some((g) => past(w, g.dataset.zoekN));
  const eigen = meldingen.huisbier ? huisbieren(getypt) : [];
  let ruimer = false;
  if (!n && eigen.some(opDeLijst) && !isEis(getypt)) {
    const soorten = eigen.filter((h) => h !== 'sanctus' && opDeLijst(h));
    ruimer = woorden.some((w) => !huisbieren([w]).length);
    woorden = [soorten.join('|') || 'sanctus'];
    n = pas();
  }
  document.querySelectorAll('.menugroep').forEach((gr) => { gr.hidden = ![...gr.querySelectorAll('.gerecht')].some((g) => !g.hidden); });
  document.querySelectorAll('.menudeel').forEach((d) => { d.hidden = ![...d.querySelectorAll('.gerecht, .tapbier')].some((g) => !g.hidden); });
  // Een tab naar een deel dat nu weg is, doet niets: die gaat dus mee weg
  links.forEach((a) => { a.parentElement.hidden = Boolean(document.getElementById(a.hash.slice(1))?.hidden); });
  const filtert = woorden.length > 0 || alleenVeg;
  // Kopjes die dicht zitten (bierkaart) gaan open zolang je zoekt, en daarna terug zoals je ze had. Het aantal erachter telt mee.
  document.querySelectorAll('.menudeel details').forEach((d) => {
    const aantal = d.querySelector('.biergroep__aantal');
    if (filtert) {
      d.dataset.was ??= d.open ? 'open' : 'dicht'; d.open = true;
      aantal.dataset.alles ??= aantal.textContent;
      aantal.textContent = tel(d.querySelectorAll('.gerecht:not([hidden])').length);
    } else if (d.dataset.was) {
      d.open = d.dataset.was === 'open'; delete d.dataset.was;
      aantal.textContent = aantal.dataset.alles; delete aantal.dataset.alles;
    }
  });
  // Uitleg bij een drankje (zoals ube) staat er ook als je erop zoekt; anders gaat die weg
  uitgelicht.forEach((u) => { u.hidden = filtert && !woorden.every((w) => past(w, u.dataset.zoekN)); });
  // Zoekt iemand op pinda of gluten, dan zou '0 van 63' of 'niets gevonden' klinken als 'zit er niet in': zeg wat we wél weten
  // Hetzelfde voor drankjes: die staan op een andere kaart. Op de drankenkaart zelf is er niets te verwijzen.
  const drankje = meldingen.drank && n === 0 && woorden.some((w) => w.length > 2 && dranken.some((d) => d.startsWith(w)));
  const vraag = vraagOver(getypt, een) || (drankje ? 'drank' : '');
  const over = meldingen[vraag] ? vraag : '';
  for (const m of ['allergie', 'drank']) if (meldingen[m]) meldingen[m].hidden = over !== m;
  if (!n && een === 'gerecht' && woorden.some((w) => ZEEVRUCHT.test(w))) meldingen.allergie.hidden = false;
  // Alleen op de bierkaart: welk eigen bier er nu niet is, of waar je een ander drankje vindt
  const mist = over ? '' : mistHuisbier(eigen, opDeLijst);
  if (mist) meldingen.huisbier.querySelector('[data-huisbier]').textContent = mist;
  const bij = mist ? 'huisbier' : meldingen.elders && !over && n && zoektAnders(getypt) ? 'elders' : '';
  for (const m of ['elders', 'huisbier']) if (meldingen[m]) meldingen[m].hidden = bij !== m;
  const vraagtVeg = alleenVeg || woorden.some((w) => /^veg/.test(w));
  if (meldingen.vegkan) meldingen.vegkan.hidden = !vraagtVeg || !gerechten.some((g) => !g.hidden && g.dataset.veg === 'V*');
  if (meldingen.zonderv) meldingen.zonderv.hidden = !vraagtVeg;
  teller.textContent = !filtert || over ? '' : ruimer ? `Geen bier gevonden met al je woorden.${mist ? '' : ' Dit is ons eigen bier:'}` : een === 'gerecht' || !n ? `${n} van ${gerechten.length} ${meer}` : tel(n);
  leegTekst.textContent = `Geen ${meer} gevonden. Probeer een ander woord${alleenVeg ? ' of zet het filter uit' : ''}.`;
  // Wie 'hert' of 'chefsmenu' typt, hoort dat het op het Chefsmenu staat, ook als de gewone kaart het niet heeft
  const opChef = Boolean(meldingen.chef) && !over && !alleenVeg && woorden.some((w) => w.length > 2) && woorden.every((w) => past(w, chef));
  if (meldingen.chef) meldingen.chef.hidden = !opChef;
  leeg.hidden = n > 0 || Boolean(over) || opChef || bij === 'huisbier';
  // De gerechten komen dan meteen onder het zoekvak: foto's en ruimte gaan weg, bij zoeken ook de uitleg van de tekens
  kaart.classList.toggle('is-gefilterd', filtert);
  kaart.classList.toggle('is-gezocht', woorden.length > 0);
  return filtert;
}

/** Valt het eerste resultaat buiten beeld (of achter het toetsenbord), schuif het zoekvak dan naar boven. Staat het daar al, dan gebeurt er niets. */
function toonResultaat() {
  const eerste = [leeg, ...Object.values(meldingen), ...gerechten, ...uitgelicht].find((g) => !g.hidden);
  const onder = window.visualViewport ? visualViewport.offsetTop + visualViewport.height : innerHeight;
  if (eerste && eerste.getBoundingClientRect().bottom > onder) gereedschap.scrollIntoView({ block: 'start', behavior: rustig.matches ? 'auto' : 'smooth' });
}

const wis = () => { zoek.value = ''; if (veg) veg.checked = false; pasToe(); };

if (kaart && gereedschap && zoek) {
  const opInvoer = () => { if (pasToe()) toonResultaat(); };
  zoek.addEventListener('input', opInvoer);
  veg?.addEventListener('change', opInvoer);
  // Terug op deze pagina? Dan staat je zoekwoord er vaak nog: de lijst hoort daarbij te passen
  window.addEventListener('pageshow', pasToe);
  // De bierkaart zet soms een nieuwe lijst neer (js/modules/bierkaart.js)
  document.addEventListener('kaart:nieuw', () => { verzamel(); pasToe(); });
  // Een link naar een deel dat door het zoeken weg is: dan gaat je zoekwoord eraf, anders doet de link niets
  document.addEventListener('click', ({ target }) => {
    const naar = target.closest?.('a[href^="#"]')?.hash.slice(1);
    if (naar && document.getElementById(naar)?.closest('.menukaart [hidden]')) wis();
  });
  document.querySelector('[data-print]')?.addEventListener('click', () => { wis(); window.print(); });
  // Op papier kun je geen kopje openen: bij het printen staan ze allemaal open
  let dicht = [];
  addEventListener('beforeprint', () => { dicht = [...document.querySelectorAll('.menudeel details:not([open])')]; dicht.forEach((d) => { d.open = true; }); });
  addEventListener('afterprint', () => { dicht.forEach((d) => { d.open = false; }); dicht = []; });
}

// Actieve sectie markeren in de sticky navigatie; staat die tab buiten beeld, dan schuift de rij mee
function zetActief(id) {
  links.forEach((a) => a.removeAttribute('aria-current'));
  const tab = links.find((a) => a.hash === `#${id}`);
  if (!tab) return;
  tab.setAttribute('aria-current', 'true');
  const r = tab.getBoundingClientRect(), l = tabs.getBoundingClientRect();
  if (r.left < l.left || r.right > Math.min(l.right, innerWidth)) tabs.scrollTo({ left: tabs.scrollLeft + r.left - l.left - 16, behavior: rustig.matches ? 'auto' : 'smooth' });
}
if ('IntersectionObserver' in window && links.length) {
  let gekozen = -Infinity;
  const obs = new IntersectionObserver((items) => {
    if (performance.now() - gekozen < 1200) return;
    for (const it of items) if (it.isIntersecting) zetActief(it.target.id);
  }, { rootMargin: '-20% 0px -75% 0px' });
  // Tik je op een tab, dan is die het, ook als dat deel te kort is om bovenaan te komen. Onderweg telt wat langskomt niet mee.
  tabs.addEventListener('click', (e) => {
    const tab = e.target.closest('a');
    if (tab) { gekozen = performance.now(); zetActief(tab.hash.slice(1)); }
  });
  links.forEach((a) => { const s = document.getElementById(a.hash.slice(1)); if (s) obs.observe(s); });
}
