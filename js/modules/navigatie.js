// Mobiel menu: één knop (Menu ↔ Sluiten) die opent en sluit; de streepjes vormen een kruis (css/layout.css).
// Toegankelijk: focusval (kop + paneel), Escape om te sluiten, de rest van de pagina is 'inert', focus terug naar de knop.
// De kop blijft boven het paneel liggen en kleurt mee, zodat logo en knop op hun plek blijven.
import { naarAnderePagina } from '../lib/klik.js';

const FOCUSBAAR = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function initNavigatie() {
  const knop = document.querySelector('.navknop');
  const paneel = document.getElementById('navpaneel');
  const kop = document.querySelector('.site-kop');
  if (!knop || !paneel || !kop) return;
  const tekst = knop.querySelector('.navknop__tekst');
  const achtergrond = [document.querySelector('main'), document.querySelector('.site-voet'), document.querySelector('.actiebalk')].filter(Boolean);
  const isOpen = () => knop.getAttribute('aria-expanded') === 'true';

  // Het menu groeit als een cirkel uit de knop (--menuknop in css/tokens.css), tot de verste hoek van het scherm
  const zetStraal = () => {
    const k = knop.getBoundingClientRect(), x = k.left + k.width / 2, y = k.top + k.height / 2;
    paneel.style.setProperty('--straal', `${Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)))}px`);
  };
  // Sluiten: het paneel trekt zich terug in de knop, achter de kop die alweer licht kleurt (.nav-sluit). Bij 'minder
  // beweging' meteen dicht. Tik je tijdens het sluiten weer op de knop, dan vervalt het sluiten (stopSluiten in open).
  let sluitTijd;
  const stopSluiten = () => { clearTimeout(sluitTijd); paneel.classList.remove('is-sluiten'); document.documentElement.classList.remove('nav-sluit'); };
  const klaar = () => { stopSluiten(); paneel.hidden = true; klapIn(); };
  paneel.addEventListener('animationend', (e) => { if (e.target === paneel && paneel.classList.contains('is-sluiten')) klaar(); });
  const verberg = () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { klaar(); return; }
    paneel.classList.add('is-sluiten');
    document.documentElement.classList.add('nav-sluit');
    sluitTijd = setTimeout(klaar, 400);
  };
  const zetStaat = (open) => {
    knop.setAttribute('aria-expanded', String(open));
    if (tekst) tekst.textContent = open ? 'Sluiten' : 'Menu';
    document.documentElement.classList.toggle('nav-open', open);
    achtergrond.forEach((el) => { el.inert = open; });
  };

  // De terugknop van een Android-telefoon sluit eerst het menu en gaat niet meteen naar de vorige pagina. Browsers die
  // dit niet kennen (Safari, Firefox) doen gewoon wat ze altijd doen.
  let terugknop = null;
  const letOpTerug = () => {
    if (!('CloseWatcher' in window)) return;
    terugknop = new CloseWatcher();
    terugknop.onclose = () => { terugknop = null; if (isOpen()) sluit(); };
  };

  const open = () => {
    paneel.style.setProperty('--kop-h', `${kop.getBoundingClientRect().bottom}px`);
    stopSluiten();
    zetStraal();
    paneel.hidden = false;
    zetStaat(true);
    letOpTerug();
    document.addEventListener('keydown', toets);
  };
  const sluit = ({ focus = true, animatie = true } = {}) => {
    if (animatie) verberg(); else klaar();
    zetStaat(false);
    terugknop?.destroy();
    terugknop = null;
    document.removeEventListener('keydown', toets);
    if (focus) knop.focus({ preventScroll: true }); // de knop staat al in beeld; Safari schoof de pagina anders 64 px op
  };
  function toets(e) {
    if (e.key === 'Escape') { e.preventDefault(); sluit(); return; }
    if (e.key !== 'Tab') return;
    // Zelf de volgende kiezen: Safari slaat links standaard over met Tab, en dan zou de focus het menu uit lopen
    const items = [...kop.querySelectorAll(FOCUSBAAR), ...paneel.querySelectorAll(FOCUSBAAR)].filter((el) => el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden');
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement);
    const volgende = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i < 0 || i === items.length - 1 ? 0 : i + 1);
    items[volgende].focus();
  }
  knop.addEventListener('click', () => (isOpen() ? sluit() : open()));
  // Uitklappen wat er onder een onderdeel valt. Eén lijstje tegelijk; bij het sluiten van het menu klapt alles weer in.
  const pijlen = [...paneel.querySelectorAll('.navpaneel__pijl')];
  const klapIn = (behalve) => pijlen.forEach((p) => { if (p !== behalve) p.setAttribute('aria-expanded', 'false'); });
  for (const p of pijlen) p.addEventListener('click', () => { klapIn(p); p.setAttribute('aria-expanded', String(p.getAttribute('aria-expanded') !== 'true')); });
  // Naar een andere pagina: het menu blijft staan (met je keuze in goud) tot de nieuwe pagina er is, anders flitst de
  // oude er nog even tussendoor. Een sprong op deze pagina, bellen of mailen: het menu gaat dicht.
  let gekozen = null;
  const klik = (e) => {
    const link = e.target.closest('a');
    if (!link || !isOpen() || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    gekozen?.classList.remove('is-gekozen');
    gekozen = naarAnderePagina(e);
    if (gekozen) gekozen.classList.add('is-gekozen');
    else sluit({ focus: false });
  };
  paneel.addEventListener('click', klik);
  kop.addEventListener('click', klik);
  // Kom je terug op een pagina die de browser had onthouden, dan is het menu weer dicht. Dat gebeurt bewust pas bij het
  // terugkomen en niet al bij het weggaan ('pagehide'): Safari legt dan net de overgang naar de volgende pagina vast, en
  // liep vast als het menu op dat moment dichtging.
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    gekozen?.classList.remove('is-gekozen');
    if (isOpen()) sluit({ focus: false, animatie: false });
  });
  matchMedia('(min-width: 68.76rem)').addEventListener('change', (e) => { if (e.matches && isOpen()) sluit({ focus: false }); });
}

/**
 * Lijstjes onder Arrangementen en Groepen in de kop (breed scherm). Openen met de muis (aanwijzen) of met het pijltje
 * (klik, tik of toetsenbord); Escape, ergens anders klikken, verder tabben of scrollen sluit. De naam zelf blijft een link.
 */
export function initSubmenus() {
  const groepen = [...document.querySelectorAll('[data-submenu]')];
  let open = null;
  let viaMuis = false; // geopend door aanwijzen: gaat ook weer dicht als de muis weggaat
  let wacht;
  const zet = (groep, aan) => {
    groep.classList.toggle('is-open', aan);
    groep.querySelector('button').setAttribute('aria-expanded', String(aan));
    open = aan ? groep : null;
  };
  const sluit = () => { clearTimeout(wacht); if (open) zet(open, false); };
  const toon = (groep, muis) => { clearTimeout(wacht); if (open && open !== groep) zet(open, false); viaMuis = muis; zet(groep, true); };

  for (const groep of groepen) {
    const knop = groep.querySelector('button');
    knop.addEventListener('click', () => { if (open === groep && !viaMuis) sluit(); else toon(groep, false); });
    groep.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(wacht);
      if (open !== groep) wacht = setTimeout(() => toon(groep, true), open ? 0 : 90);
    });
    groep.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(wacht);
      if (open === groep && viaMuis) wacht = setTimeout(sluit, 220);
    });
    groep.addEventListener('focusout', (e) => { if (open === groep && e.relatedTarget && !groep.contains(e.relatedTarget)) sluit(); });
    groep.addEventListener('click', (e) => { if (e.target.closest('.submenu a')) sluit(); });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !open) return;
    const { activeElement } = document;
    const knop = open.querySelector('button');
    const terug = open.contains(activeElement);
    sluit();
    if (terug) knop.focus();
  });
  document.addEventListener('pointerdown', (e) => { if (open && !open.contains(e.target)) sluit(); });
  addEventListener('scroll', () => { if (open) sluit(); }, { passive: true });
}
