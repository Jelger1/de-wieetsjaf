// Hoofdscript: draait op elke pagina. Alles is progressive enhancement:
// zonder JavaScript werken links, navigatie en reserveren (via de directe Guestplan-link) gewoon.
import { leesConfig } from './config.js';
import { initNavigatie, initSubmenus } from './modules/navigatie.js';
import { initZwevendReserveer } from './modules/zwevend.js';
import { initKop } from './modules/kop.js';
import { initOvergang } from './modules/overgang.js';
import { initReserveren } from './modules/reserveren.js';
import { initOpeningsstatus } from './modules/openingsstatus.js';
import { initAgenda } from './modules/agenda.js';
import { initMeten } from './modules/meten.js';
import { herkomst } from './modules/herkomst.js';
import { initBezoekcijfers } from './modules/bezoekcijfers.js';

const config = leesConfig();

herkomst(); // op elke pagina: de eerste pagina van een bezoek weet waar iemand vandaan komt

initNavigatie();
initSubmenus();
initKop();
initZwevendReserveer();
initOvergang();
initReserveren(config);
initOpeningsstatus(config);
initAgenda(config);
initMeten();
initBezoekcijfers(config.bezoekcijfers);

if (config.consent?.actief) {
  import('./modules/consent.js').then((m) => m.initConsent(config.consent));
}
