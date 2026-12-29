// Wanneer mag de popup voor de nieuwsbrief komen? Zonder browser te testen (tests/unit/popup.test.mjs).

/** Zo lang moet iemand echt naar de pagina kijken: op de eerste pagina langer dan op een volgende. */
export const SECONDEN_EERSTE = 20;
export const SECONDEN_VERDER = 8;
/** Was iemand net met iets bezig (menu open, aan het typen)? Dan komt hij pas na zoveel seconden rust. */
export const SECONDEN_RUST = 4;
/** Gezien of weggeklikt: zoveel dagen niet meer. Wie zich aanmeldt, ziet hem nooit meer. */
export const DAGEN_STIL = 60;

/** Hoeveel seconden nog, op deze pagina? vorige = document.referrer, hier = location.origin. */
export function wachttijd(vorige, hier) {
  try { return new URL(vorige).origin === hier ? SECONDEN_VERDER : SECONDEN_EERSTE; } catch { return SECONDEN_EERSTE; }
}

/** Mag hij komen? bewaard = wat er in de browser staat: niets, 'aangemeld' of de dag (JJJJ-MM-DD) waarop hij te zien was. */
export function magKomen(bewaard, vandaag) {
  if (!bewaard) return true;
  if (bewaard === 'aangemeld') return false;
  const dagen = (Date.parse(vandaag) - Date.parse(bewaard)) / 864e5;
  return Number.isNaN(dagen) || dagen >= DAGEN_STIL || dagen < 0;
}

/** Wie via een link in de nieuwsbrief binnenkomt, staat al op de lijst. */
export const kentNieuwsbrief = (herkomst) => /^nieuwsbrief(-|$)/.test(herkomst || '');
