// 'Stuur door': het deelvenster van de telefoon, en anders de tekst met de link op het klembord.
// Een knop met data-stuur="de tekst" en data-stuur-pad="/pagina/", of zelf aanroepen met deel(knop, tekst, pad, wat).
// In de knop staat <span data-stuur-naam>Stuur door</span>: alleen dat stukje verandert.
import { meet } from './meten.js';

const KOPIEER = 'Kopieer link';
const WORTEL = new URL('../../', import.meta.url); // de hoofdmap van de site, ook als die in een submap staat
const naamVan = (knop) => knop.querySelector('[data-stuur-naam]');
// Zonder deelvenster (sommige browsers op een computer) zegt de knop meteen wat hij wel doet
if (!navigator.share) document.querySelectorAll('[data-stuur-naam]').forEach((naam) => { naam.textContent = KOPIEER; });
// Een schermlezer hoort niet vanzelf dat de tekst op een knop verandert
const melding = document.createElement('p');
melding.className = 'sr-only';
melding.setAttribute('role', 'status');
document.body.append(melding);

export async function deel(knop, tekst, pad, wat) {
  const url = new URL(pad.replace(/^\//, ''), WORTEL).href;
  meet('doorgestuurd', { wat });
  if (navigator.share) return navigator.share({ text: tekst, url }).catch(() => {});
  let gelukt = false;
  try { await navigator.clipboard.writeText(`${tekst} ${url}`); gelukt = true; } catch { /* geen klembord: dan een duidelijke hint */ }
  naamVan(knop).textContent = melding.textContent = gelukt ? 'Gekopieerd' : 'Lukt niet';
  clearTimeout(knop.klok);
  knop.klok = setTimeout(() => { naamVan(knop).textContent = KOPIEER; melding.textContent = ''; }, 2500);
}

document.addEventListener('click', (e) => {
  const knop = e.target.closest('[data-stuur]');
  if (knop) deel(knop, knop.dataset.stuur, knop.dataset.stuurPad, knop.dataset.stuurWat);
});
