// De bierkaart loopt mee met Untappd. De lijst staat al in de pagina (van de laatste bouw van de site); hier vragen we onze eigen
// server of er sindsdien iets gewisseld is. Zo ja, dan zetten we de nieuwe lijst neer. Lukt het niet, dan blijft staan wat er staat.
import { controleerBierkaart, bierenVoorSite } from '../lib/bier-regels.js';
import { tapRijen, fridgeGroepen, dagTekst } from '../lib/bier-html.js';
import { nuInKerkrade } from './tijden.js';

const vak = document.querySelector('[data-bierkaart]');
const tap = document.querySelector('[data-bier-tap]');
const fridge = document.querySelector('[data-bier-fridge]');
const MINUUT = 60_000;
let laatst = -MINUUT;

function zet(lijst) {
  const etiketten = new Set((tap.dataset.etiketten || '').split(' '));
  tap.innerHTML = tapRijen(lijst.tap.bieren, etiketten);
  // Kopjes die iemand al open had, blijven open (tijdens het zoeken staan ze allemaal open: dan telt hoe het ervoor was),
  // en wie met het toetsenbord op een kopje stond, staat daar nog
  const open = new Set([...fridge.querySelectorAll('details')].filter((d) => (d.dataset.was ? d.dataset.was === 'open' : d.open)).map((d) => d.id));
  const bij = fridge.contains(document.activeElement) && document.activeElement.closest('details')?.id;
  fridge.innerHTML = fridgeGroepen(lijst.fridge.groepen, open);
  if (bij) document.getElementById(bij)?.querySelector('summary').focus({ preventScroll: true });
  for (const deel of ['tap', 'fridge']) {
    document.querySelectorAll(`[data-bier-aantal="${deel}"]`).forEach((e) => { e.textContent = lijst[deel].aantal; });
    const op = document.querySelector(`[data-bier-op="${deel}"]`);
    if (op && lijst[deel].bijgewerkt) op.textContent = dagTekst(lijst[deel].bijgewerkt);
  }
  const aanDeBar = document.querySelector('[data-bier-aan-de-bar]');
  if (aanDeBar) aanDeBar.hidden = lijst.tap.bieren.some((b) => b.prijzen);
  document.dispatchEvent(new CustomEvent('kaart:nieuw')); // het zoekvak kijkt opnieuw (js/modules/menukaart.js)
}

async function kijk() {
  if (document.hidden || performance.now() - laatst < MINUUT) return;
  laatst = performance.now();
  try {
    const r = await fetch(`/api/bierkaart?heb=${encodeURIComponent(vak.dataset.bierkaart)}`);
    const antwoord = r.ok ? await r.json() : null;
    if (antwoord?.status !== 'ok' || antwoord.zelfde) return;
    const goed = controleerBierkaart(antwoord);
    if (!goed || goed.afdruk === vak.dataset.bierkaart) return;
    zet(bierenVoorSite(goed, { vandaag: nuInKerkrade().iso }));
    vak.dataset.bierkaart = goed.afdruk;
  } catch { /* geen verbinding: de lijst van de laatste bouw blijft staan */ }
}

if (vak && tap && fridge) {
  kijk();
  // Heb je de kaart nog open staan en kom je er later op terug, dan kijken we opnieuw
  document.addEventListener('visibilitychange', kijk);
}
