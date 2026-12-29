// Hoofdscript: draait op elke pagina. Alles is progressive enhancement:
// zonder JavaScript werken links, navigatie en reserveren (via de directe Guestplan-link) gewoon.
import { leesConfig } from './config.js';
import { initNavigatie, initSubmenus } from './modules/navigatie.js';
import { initActiebalk } from './modules/actiebalk.js';
import { initKop } from './modules/kop.js';
import { initOvergang } from './modules/overgang.js';
import { initReserveren } from './modules/reserveren.js';
import { initOpeningsstatus } from './modules/openingsstatus.js';
import { initAgenda } from './modules/agenda.js';
import { initMeten } from './modules/meten.js';
import { herkomst } from './modules/herkomst.js';
import { initBezoekcijfers } from './modules/bezoekcijfers.js';
import { initNieuwsbriefPopup } from './modules/nieuwsbrief-popup.js';

const config = leesConfig();

// Vloeiend scrollen begint pas als de pagina er staat (css/base.css)
const geladen = () => setTimeout(() => document.documentElement.classList.add('is-geladen'), 150);
if (document.readyState === 'complete') geladen(); else addEventListener('load', geladen, { once: true });

herkomst(); // op elke pagina: de eerste pagina van een bezoek weet waar iemand vandaan komt

initNavigatie();
initSubmenus();
initKop();
initActiebalk();
initOvergang();
initReserveren(config);
initOpeningsstatus(config);
initAgenda(config);
initMeten();
initBezoekcijfers(config.bezoekcijfers);
initNieuwsbriefPopup();

if (config.consent?.actief) {
  const vraag = import('./modules/consent.js').then((m) => m.initConsent(config.consent));
  // 'Cookievoorkeuren' werkt ook als je er al op tikt terwijl dat onderdeel nog laadt: de vraag komt zodra hij er is
  document.addEventListener('click', (e) => { if (e.target.closest('[data-consent-open]')) vraag.then((open) => open()); });
}
