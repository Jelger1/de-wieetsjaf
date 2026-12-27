// Foto's uit een reeks ([data-fotos]) groter bekijken. Tik op een foto: hij groeit vanaf zijn plek tot het hele scherm.
// Bladeren met vegen, de knoppen of de pijltjestoetsen. Sluiten met het kruisje, Escape, de terugknop of een tik op de
// foto of ernaast; dan krimpt hij terug naar zijn plek op de pagina. Zonder JavaScript opent de link gewoon de foto.
import { groei, inBeeld, terugSluit } from '../lib/groei.js';

const sjabloon = document.getElementById('fotos-sjabloon');
const rustig = matchMedia('(prefers-reduced-motion: reduce)');
const { classList: opPagina } = document.documentElement;

for (const reeks of document.querySelectorAll('[data-fotos]')) {
  if (!sjabloon || !window.HTMLDialogElement?.prototype.showModal) break;
  const links = [...reeks.querySelectorAll('a[data-foto]')];
  links.forEach((link, i) => {
    link.setAttribute('role', 'button');
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); link.click(); } });
    link.addEventListener('click', (e) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      link.focus({ preventScroll: true }); // Safari doet dit niet bij een klik; zo komt de focus na het sluiten hier terug
      toon(links, i);
    });
  });
}

/** Eén blad met de hele foto. De kleine versie die al geladen is, ligt eronder tot de scherpe er is. */
function maakBlad(klein) {
  const blad = document.createElement('div'), foto = klein.closest('picture').cloneNode(true), img = foto.querySelector('img');
  const [b, h] = [Number(img.getAttribute('width')), Number(img.getAttribute('height'))];
  blad.className = 'fotos__blad';
  foto.className = 'fotos__foto';
  foto.style.setProperty('--b', b);
  foto.style.setProperty('--v', b / h);
  // Alleen zo groot laden als hij straks in beeld staat
  const breed = Math.ceil(Math.min(innerWidth, b, innerHeight * b / h));
  for (const x of foto.querySelectorAll('source, img')) x.sizes = `${breed}px`;
  img.style.backgroundImage = klein.currentSrc ? `url("${klein.currentSrc}")` : '';
  blad.append(foto);
  return { blad, img };
}

function toon(links, start) {
  const kijker = sjabloon.content.firstElementChild.cloneNode(true);
  const [strook, teller] = ['strook', 'teller'].map((n) => kijker.querySelector(`[data-deel="${n}"]`));
  const [vorige, volgende] = ['vorige', 'volgende'].map((n) => kijker.querySelector(`[data-actie="${n}"]`));
  const klein = links.map((a) => a.querySelector('img'));
  const bladen = klein.map(maakBlad);
  strook.append(...bladen.map((b) => b.blad));
  if (links.length < 2) teller.parentElement.remove(); // één foto: niets om te bladeren
  let nu = start, doel = start, uiterlijk = 0, stil; // doel loopt voor op nu als je snel achter elkaar op 'volgende' drukt
  // Ligt hij stil, dan telt de foto die in beeld staat. Hapert een drukke telefoon halverwege het bladeren, dan blijft het
  // doel nog even staan (hooguit een seconde): anders springt hij een foto terug als het scherm net van maat verandert.
  const rust = () => { if (nu === doel || performance.now() > uiterlijk) doel = nu; else stil = setTimeout(rust, 150); };

  const werkBij = () => {
    teller.textContent = `${nu + 1} van ${links.length}`;
    vorige.setAttribute('aria-disabled', String(nu === 0));
    volgende.setAttribute('aria-disabled', String(nu === links.length - 1));
    bladen.forEach((b, i) => { b.img.loading = Math.abs(i - nu) < 2 ? 'eager' : 'lazy'; });
  };
  const naar = (i, meteen = false) => {
    clearTimeout(stil); // anders zet de vorige beweging het nieuwe doel nog terug
    doel = Math.min(links.length - 1, Math.max(0, i));
    const direct = meteen || rustig.matches;
    uiterlijk = direct ? 0 : performance.now() + 1000;
    strook.scrollTo({ left: doel * strook.clientWidth, behavior: direct ? 'instant' : 'smooth' });
  };
  async function sluit() {
    if (kijker.classList.contains('is-sluiten')) return;
    kijker.classList.add('is-sluiten');
    opPagina.remove('fotos-open');
    const plek = inBeeld(klein[nu]) ? klein[nu] : null;
    if (plek) plek.style.visibility = 'hidden'; // de foto zelf gaat terug, dus zijn plek is nog leeg
    const terug = plek && await groei(bladen[nu].img, plek, { terug: true });
    if (!terug && !rustig.matches) await kijker.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.catch(() => {});
    if (plek) plek.style.visibility = '';
    kijker.close();
    if (plek) links[nu].focus({ preventScroll: true });
  }

  // Veeg je zelf verder, dan telt meteen waar je uitkomt en niet meer de foto van de knop. Ook voor de volgende druk op een
  // knop: die gaat verder vanaf de foto die je ziet, ook als de strook nog uitrolt.
  const hier = () => (uiterlijk ? doel : nu);
  for (const soort of ['pointerdown', 'wheel']) strook.addEventListener(soort, () => { uiterlijk = 0; }, { passive: true });
  strook.addEventListener('scroll', () => {
    const i = Math.round(strook.scrollLeft / strook.clientWidth);
    if (i !== nu) { nu = i; werkBij(); }
    clearTimeout(stil);
    stil = setTimeout(rust, 150);
  }, { passive: true });
  kijker.addEventListener('click', (e) => {
    const actie = e.target.closest('button')?.dataset.actie;
    if (actie === 'vorige') naar(hier() - 1);
    else if (actie === 'volgende') naar(hier() + 1);
    else if (actie === 'sluiten' || !e.target.closest('.fotos__balk')) sluit();
  });
  kijker.addEventListener('keydown', (e) => {
    const stap = { ArrowLeft: hier() - 1, ArrowRight: hier() + 1, Home: 0, End: links.length - 1 }[e.key];
    if (stap === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    naar(stap);
  });
  kijker.addEventListener('cancel', (e) => { e.preventDefault(); sluit(); });
  const maat = new ResizeObserver(() => naar(doel, true)); // telefoon gedraaid: dezelfde foto blijft staan, ook als je net doorbladert
  kijker.addEventListener('close', () => { maat.disconnect(); clearTimeout(stil); opPagina.remove('fotos-open'); kijker.remove(); });

  document.body.append(kijker);
  const van = klein[start].closest('.foto').getBoundingClientRect(); // vóórdat de schuifbalk verdwijnt
  opPagina.add('fotos-open');
  kijker.showModal();
  terugSluit(kijker, sluit);
  werkBij();
  naar(start, true);
  maat.observe(strook);
  kijker.querySelector('[data-actie="sluiten"]').focus({ preventScroll: true });
  klein[start].style.visibility = 'hidden';
  groei(bladen[start].img, klein[start], { van }).then(() => { klein[start].style.visibility = ''; });
}
