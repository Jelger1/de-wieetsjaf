// Wandelroutes: kies hoe laat je vertrekt, dan zie je per route hoe laat je terug bent.
// Zonder JavaScript staat bij elke route de tijd voor een vertrek om 13.00 uur.
import { terugOm } from '../lib/wandel-regels.js';

const keuze = document.querySelector('[data-vertrek-keuze]');
const lijst = keuze?.querySelector('select');

function toon() {
  for (const el of document.querySelectorAll('[data-vertrek]')) el.textContent = lijst.value.replace(':', '.');
  for (const el of document.querySelectorAll('[data-terug]')) el.textContent = terugOm(lijst.value, Number(el.dataset.terug));
}

if (lijst) {
  keuze.hidden = false;
  toon();
  lijst.addEventListener('change', () => {
    toon();
    keuze.querySelector('[role="status"]').textContent = `De tijden bij de routes gelden nu voor een vertrek om ${lijst.value.replace(':', '.')} uur.`;
  });
  // Terug via de knop van de browser: de keuzelijst kan dan nog op een andere tijd staan
  addEventListener('pageshow', toon);
}
