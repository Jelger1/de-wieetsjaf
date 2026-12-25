// Een foto laten groeien vanaf de plek waar je klikt, en bij het sluiten weer laten krimpen naar diezelfde plek.
// Plus: de terugknop van de telefoon sluit zo'n foto (terugSluit).

const rustig = matchMedia('(prefers-reduced-motion: reduce)');
const EASE_UIT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_IN = 'cubic-bezier(0.55, 0, 0.75, 0.4)';

/** Is (een stuk van) dit element nu te zien? */
export function inBeeld(el) {
  const r = el?.getBoundingClientRect();
  return Boolean(r && r.width && r.height && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth);
}

/**
 * groot: de foto op zijn uiteindelijke plek (hele foto). klein: dezelfde foto op de pagina, daar door zijn kader (.foto)
 * bijgesneden met object-fit: cover. De uitsnede groeit dus mee: de foto begint precies zoals hij op de pagina staat.
 * van: de plek van het kader, als die al gemeten is. Klaar (true) zodra de beweging klaar is; meteen klaar (false) bij
 * 'minder beweging' of als de kleine foto niet in beeld is.
 */
export async function groei(groot, klein, { terug = false, duur = terug ? 260 : 380, van = null } = {}) {
  if (rustig.matches || !groot.animate || !inBeeld(klein)) return false;
  const kader = klein.closest('.foto') ?? klein;
  const G = groot.getBoundingClientRect(), K = van ?? kader.getBoundingClientRect();
  if (!G.width || !G.height) return false;
  const [px, py = 0.5] = getComputedStyle(klein).objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
  const s = Math.max(K.width / G.width, K.height / G.height);
  const [bx, by] = [G.width * s - K.width, G.height * s - K.height]; // wat er in de kleine foto buiten het kader valt
  const straal = parseFloat(getComputedStyle(kader.parentElement).borderTopLeftRadius) || 0;
  const plek = {
    transform: `translate(${K.left - bx * px - G.left}px, ${K.top - by * py - G.top}px) scale(${s})`,
    clipPath: `inset(${by * py / s}px ${bx * (1 - px) / s}px ${by * (1 - py) / s}px ${bx * px / s}px round ${straal / s}px)`,
  };
  const heel = { transform: 'translate(0px, 0px) scale(1)', clipPath: 'inset(0px 0px 0px 0px round 0px)' };
  groot.style.transformOrigin = '0 0';
  const beweging = groot.animate(terug ? [heel, plek] : [plek, heel], { duration: duur, easing: terug ? EASE_IN : EASE_UIT, fill: terug ? 'forwards' : 'none' });
  await beweging.finished.catch(() => {});
  return true;
}

let opgeruimd = Promise.resolve(); // de vorige kijker haalt zijn stap nog uit de geschiedenis

/**
 * Een foto over het hele scherm voelt als een nieuwe pagina: wie dan op 'terug' drukt of terugveegt, wil terug naar de
 * pagina, niet naar de vorige. Daarom krijgt de kijker (een open <dialog>) een eigen stap in de geschiedenis. Sluit je hem
 * met het kruisje, dan gaat die stap er weer uit.
 */
export async function terugSluit(kijker, sluit) {
  await opgeruimd;
  if (!kijker.open) return;
  let viaTerug = false;
  const terug = () => { viaTerug = true; sluit(); };
  history.pushState({ kijker: true }, ''); // zelfde adres: telt niet als een nieuwe pagina in de bezoekcijfers
  addEventListener('popstate', terug, { once: true });
  kijker.addEventListener('close', () => {
    removeEventListener('popstate', terug);
    if (viaTerug) return;
    opgeruimd = new Promise((klaar) => { addEventListener('popstate', klaar, { once: true }); setTimeout(klaar, 600); });
    history.back();
  }, { once: true });
}
