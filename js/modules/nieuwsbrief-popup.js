// Popup voor de nieuwsbrief: een kaart onderin beeld, geen venster over de pagina. Je kunt dus gewoon verder lezen.
// - Komt pas als iemand even heeft rondgekeken, en nooit terwijl die ergens mee bezig is (menu, foto's, typen, reserveren).
// - Eén keer: gezien of weggeklikt is 60 dagen stil, aangemeld is voorgoed stil. Regels: js/lib/popup-regels.js.
// - De tekst en het formulier staan als <template data-nb-popup> in de pagina (src/templates/nieuwsbrief.mjs). Staat die
//   er niet, dan komt er op die pagina geen popup.
// - Pakt nooit vanzelf de focus. Escape sluit hem.
import { wachttijd, magKomen, kentNieuwsbrief, SECONDEN_RUST } from '../lib/popup-regels.js';
import { herkomst } from './herkomst.js';

const SLEUTEL = 'wieetsjaf-nieuwsbrief';
const vandaag = () => new Date().toISOString().slice(0, 10);
const bewaar = (waarde) => { try { localStorage.setItem(SLEUTEL, waarde); } catch { /* dan is hij er ook niet gekomen */ } };

/** Is iemand ergens mee bezig? Dan wachten we. Ook op een gekantelde telefoon: daar zou hij het halve scherm vullen. */
const bezig = () => Boolean(
  document.hidden
  || innerHeight < 420
  || document.querySelector('dialog[open]')
  || document.documentElement.matches('.nav-open, .nav-sluit')
  || document.activeElement?.matches('input:not([type="checkbox"], [type="radio"]), textarea, select'),
);

export function initNieuwsbriefPopup() {
  const sjabloon = document.querySelector('template[data-nb-popup]');
  if (!sjabloon || kentNieuwsbrief(herkomst())) return;
  // Kan de browser niets onthouden, dan zou hij op elke pagina terugkomen: liever niet
  try {
    if (!magKomen(localStorage.getItem(SLEUTEL), vandaag())) return;
    localStorage.setItem(`${SLEUTEL}-proef`, '1');
    localStorage.removeItem(`${SLEUTEL}-proef`);
  } catch { return; }

  let nog = wachttijd(document.referrer, location.origin);
  let popup = null;
  const tik = setInterval(() => {
    if (bezig()) { nog = Math.max(nog, SECONDEN_RUST); return; }
    nog -= 1;
    if (nog <= 0) { clearInterval(tik); toon(); }
  }, 1000);

  const sluit = () => {
    if (!popup) return;
    const weg = popup;
    popup = null;
    document.removeEventListener('keydown', toets);
    const hadFocus = weg.contains(document.activeElement);
    weg.classList.remove('is-binnen');
    weg.inert = true;
    setTimeout(() => weg.remove(), 200); // css: --duur-weg
    if (hadFocus) document.getElementById('inhoud')?.focus({ preventScroll: true });
  };
  const toets = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) { bewaarGezien(); sluit(); } };

  async function toon() {
    // Het formulier is hetzelfde als onder de agenda, met dezelfde controle en dezelfde bevestigingsmail
    let formulier;
    try {
      formulier = await import('./nieuwsbrief-aanmelden.js');
      if (!magKomen(localStorage.getItem(SLEUTEL), vandaag())) return; // intussen al gezien in een ander tabblad
    } catch { return; }
    popup = sjabloon.content.firstElementChild.cloneNode(true);
    sjabloon.after(popup);
    formulier.initAanmelden(popup.querySelector('form'));
    popup.addEventListener('click', (e) => { if (e.target.closest('[data-nb-sluit]')) { bewaarGezien(); sluit(); } });
    document.addEventListener('keydown', toets);
    void popup.offsetWidth; // beginstand vastleggen, dan pas naar binnen schuiven
    popup.classList.add('is-binnen');
    // Pas na een paar tellen telt hij als gezien: wie net op een link tikte, krijgt hem op de volgende pagina
    setTimeout(bewaarGezien, 3000);
  }
  const bewaarGezien = () => { try { if (localStorage.getItem(SLEUTEL) !== 'aangemeld') bewaar(vandaag()); } catch { /* zie boven */ } };

  document.addEventListener('wieetsjaf:meting', ({ detail }) => {
    if (detail.actie === 'reserveer_klik') { clearInterval(tik); sluit(); } // reserveren gaat voor
  });
}

/** Aangemeld, hier of onder de agenda: dan komt de popup nooit meer. */
document.addEventListener('wieetsjaf:meting', ({ detail }) => { if (detail.actie === 'nieuwsbrief_aanmelding') bewaar('aangemeld'); });
