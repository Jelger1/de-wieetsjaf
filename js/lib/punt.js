// Scheidingspunt tussen korte gegevens ('18.00 uur · keuken tot 20.00 uur'): overal hetzelfde ronde puntje dat
// meeschaalt met de tekst (css/components.css, .punt). Zelfde opmaak als de bouwstap maakt van ' · ' in de HTML.
export function vulMetPunten(el, delen) {
  el.textContent = '';
  delen.forEach((deel, i) => {
    if (i) {
      const punt = document.createElement('span');
      punt.className = 'punt';
      punt.setAttribute('aria-hidden', 'true');
      el.append(' ', punt, ' ');
    }
    el.append(deel);
  });
}
