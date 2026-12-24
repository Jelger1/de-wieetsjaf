// Onthoudt tijdens dit bezoek via welke link iemand binnenkwam, zodat de naam van die bron met een reservering
// mee kan naar Guestplan. Alleen die naam (bijvoorbeeld 'instagram'), in de sessieopslag van het tabblad: weg zodra
// het tabblad sluit, en er zit niets in waarmee iemand te herkennen is. Regels: js/lib/herkomst-regels.js.
import { bepaalHerkomst } from '../lib/herkomst-regels.js';

const SLEUTEL = 'wieetsjaf-herkomst';
let naam = null;

export function herkomst() {
  if (naam !== null) return naam;
  let eerder = '';
  try { eerder = sessionStorage.getItem(SLEUTEL) || ''; } catch { /* opslag geblokkeerd: dan alleen deze pagina */ }
  const nu = bepaalHerkomst(location.href, document.referrer);
  naam = nu.zeker || !eerder ? nu.naam : eerder;
  if (naam && naam !== eerder) { try { sessionStorage.setItem(SLEUTEL, naam); } catch { /* zie boven */ } }
  return naam;
}
