// Menukaart: zoeken (js/lib/menu-zoek.js), vegetarisch filter, printknop en actieve sectie in de navigatie.
import { normaliseer, zoekwoorden, vraagOver, past, BIJ_ONDERDEEL } from '../lib/menu-zoek.js';

const kaart = document.querySelector('.menukaart');
const gereedschap = document.querySelector('[data-menugereedschap]');
const zoek = document.querySelector('[data-menuzoek]');
const veg = document.querySelector('[data-menuveg]');
const teller = document.querySelector('[data-menuteller]');
const leeg = document.querySelector('[data-menuleeg]');
const meldingen = Object.fromEntries([...document.querySelectorAll('[data-menumelding]')].map((m) => [m.dataset.menumelding, m]));
const gerechten = [...document.querySelectorAll('.menudeel .gerecht')];
const uitgelicht = [...document.querySelectorAll('.menu-uitgelicht')];
const tabs = document.querySelector('.menunav__lijst');
const links = [...document.querySelectorAll('.menunav__lijst a')];
const rustig = matchMedia('(prefers-reduced-motion: reduce)');

/** V of V* op de kaart, of een gerecht uit de groep 'Vegetarisch' */
const isVeg = (g) => Boolean(g.dataset.veg) || g.closest('.menugroep')?.dataset.vegGroep === 'true';
// Je zoekt in het gerecht zelf en in de kopjes erboven: 'vis', 'tosti' of 'dessert' geeft dan die hele groep.
// Typ je 'vegetarisch' of 'vega', dan krijg je hetzelfde als met het vinkje.
gerechten.forEach((g) => {
  const groep = g.closest('.menugroep')?.querySelector('h3');
  const deel = g.closest('.menudeel');
  const extra = [BIJ_ONDERDEEL[groep?.id], BIJ_ONDERDEEL[deel?.id], isVeg(g) && 'vegetarische vega veggie'];
  g.dataset.zoekN = normaliseer([g.dataset.zoek || g.textContent, groep?.textContent, deel?.querySelector('.kaartkop__woord')?.textContent, ...extra].filter(Boolean).join(' '));
});
uitgelicht.forEach((u) => { u.dataset.zoekN = normaliseer(u.textContent); });

let filterde = false;
function pasToe() {
  const woorden = zoekwoorden(zoek.value);
  const alleenVeg = veg.checked;
  let n = 0;
  for (const g of gerechten) {
    const ok = woorden.every((w) => past(w, g.dataset.zoekN)) && (!alleenVeg || isVeg(g));
    g.hidden = !ok;
    if (ok) n += 1;
  }
  document.querySelectorAll('.menugroep').forEach((gr) => { gr.hidden = ![...gr.querySelectorAll('.gerecht')].some((g) => !g.hidden); });
  document.querySelectorAll('.menudeel').forEach((d) => { d.hidden = ![...d.querySelectorAll('.menugroep')].some((g) => !g.hidden); });
  // Een tab naar een deel dat nu weg is, doet niets: die gaat dus mee weg
  links.forEach((a) => { a.parentElement.hidden = Boolean(document.getElementById(a.hash.slice(1))?.hidden); });
  const filtert = woorden.length > 0 || alleenVeg;
  // Het uitgelichte drankje onderaan telt niet mee als gerecht: het blijft alleen staan als je erop zoekt
  uitgelicht.forEach((u) => { u.hidden = filtert && (alleenVeg || !woorden.every((w) => past(w, u.dataset.zoekN))); });
  const alleenUitgelicht = n === 0 && uitgelicht.some((u) => !u.hidden);
  // Zoekt iemand op pinda of gluten, dan zou '0 van 63' of 'niets gevonden' klinken als 'zit er niet in': zeg wat we wél weten
  const over = vraagOver(woorden);
  meldingen.allergie.hidden = over !== 'allergie';
  meldingen.drank.hidden = over !== 'drank' || alleenUitgelicht;
  meldingen.vegkan.hidden = !gerechten.some((g) => !g.hidden && g.dataset.veg === 'V*') || !(alleenVeg || woorden.some((w) => /^veg/.test(w)));
  if (meldingen.zonderv) meldingen.zonderv.hidden = !(alleenVeg || woorden.some((w) => /^veg/.test(w)));
  teller.textContent = filtert && !alleenUitgelicht && !over ? `${n} van ${gerechten.length} gerechten` : '';
  leeg.textContent = `Geen gerechten gevonden. Probeer een ander woord${alleenVeg ? ' of zet het filter uit' : ''}.`;
  leeg.hidden = n > 0 || alleenUitgelicht || Boolean(over);
  // De gerechten komen dan meteen onder het zoekvak: foto's en ruimte gaan weg, bij zoeken ook de uitleg van de tekens
  kaart.classList.toggle('is-gefilterd', filtert);
  kaart.classList.toggle('is-gezocht', woorden.length > 0);
  if (filtert && !filterde) toonResultaat();
  filterde = filtert;
}

/** Valt het eerste resultaat buiten beeld (of achter het toetsenbord), schuif het zoekvak dan één keer naar boven. */
function toonResultaat() {
  const eerste = [leeg, ...Object.values(meldingen), ...gerechten, ...uitgelicht].find((g) => !g.hidden);
  const onder = window.visualViewport ? visualViewport.offsetTop + visualViewport.height : innerHeight;
  if (eerste && eerste.getBoundingClientRect().bottom > onder) gereedschap.scrollIntoView({ block: 'start', behavior: rustig.matches ? 'auto' : 'smooth' });
}

if (kaart && gereedschap && zoek && veg) {
  zoek.addEventListener('input', pasToe);
  veg.addEventListener('change', pasToe);
  // Terug op deze pagina? Dan staat je zoekwoord er vaak nog: de lijst hoort daarbij te passen
  window.addEventListener('pageshow', () => { filterde = true; pasToe(); });
  document.querySelector('[data-print]')?.addEventListener('click', () => {
    zoek.value = ''; veg.checked = false; pasToe(); window.print();
  });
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
  const obs = new IntersectionObserver((items) => {
    for (const it of items) if (it.isIntersecting) zetActief(it.target.id);
  }, { rootMargin: '-40% 0px -55% 0px' });
  document.querySelectorAll('.menudeel, #allergenen').forEach((s) => obs.observe(s));
}
