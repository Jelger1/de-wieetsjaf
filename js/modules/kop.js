// Kop die meebeweegt (telefoon en tablet, en overal op de menukaart):
// - naar beneden scrollen: de kop schuift weg, zodat je meer van de pagina ziet;
// - bewust naar boven scrollen: de kop komt terug, met menu en Reserveer-knop.
// 'Bewust' = minstens 56 px achter elkaar omhoog, of een snelle veeg omhoog. Een klein schokje terug (even teruglezen) laat hem dus weg.
// Op de computer blijft hij staan: daar is ruimte genoeg, en zo zijn het menu en 'Reserveer' altijd bij de hand. Op de
// menukaart neemt de balk met Lunch, Diner en Borrel zijn plek in; die heeft een eigen reserveerknop.
// Zonder JavaScript staat de kop gewoon vast bovenaan (CSS: position: sticky).
const OMHOOG_DREMPEL = 56; // px achter elkaar omhoog
const SNELLE_VEEG = 1.4; // px per ms (= 1400 px per seconde), gemeten over minstens 16 px
const OMLAAG_DREMPEL = 8; // px omlaag voordat de kop wegschuift

export function initKop() {
  const kop = document.querySelector('.site-kop');
  if (!kop) return;
  const root = document.documentElement;
  const computer = matchMedia('(min-width: 68.76rem)'); // net als in css/layout.css
  const eigenBalk = document.querySelector('.menunav');
  let hoogte = kop.offsetHeight;
  let vorige = Math.max(0, scrollY);
  let vorigeTijd = performance.now();
  let omhoog = 0;
  let omlaag = 0;
  let weg = false;
  let gepland = false;
  // Na een klik op een link binnen de pagina (zoals de tabbladen van de menukaart) blijft de kop weg tot het scrollen stopt,
  // anders zou hij bij omhoog springen over de kop van dat stuk vallen.
  let stil = false;
  let stilTimer = 0;
  const stilTot = () => { clearTimeout(stilTimer); stilTimer = setTimeout(() => { stil = false; }, 180); };

  // Andere plakkende balken (zoals de tabbladen van de menukaart) schuiven onder de kop als die in beeld is
  const zetOffset = () => root.style.setProperty('--kop-offset', !weg && scrollY > hoogte ? `${hoogte}px` : '0px');
  const toon = () => {
    if (!weg) return;
    weg = false;
    kop.classList.remove('is-weg');
    zetOffset();
  };
  const verberg = () => {
    // Niet wegschuiven als iemand met het toetsenbord in de kop zit, of als het menu open is
    if (weg || (computer.matches && !eigenBalk) || kop.querySelector(':focus-visible') || root.classList.contains('nav-open')) return;
    weg = true;
    kop.classList.add('is-weg');
    zetOffset();
  };

  const stap = () => {
    gepland = false;
    const max = Math.max(0, root.scrollHeight - innerHeight);
    const y = Math.min(Math.max(0, scrollY), max); // iOS: het 'verende' scrollen voorbij boven- en onderkant negeren
    const nu = performance.now();
    const d = y - vorige;
    const snelheid = Math.abs(d) / Math.max(1, nu - vorigeTijd);
    vorige = y;
    vorigeTijd = nu;
    kop.classList.toggle('is-los', y > 0);
    if (y <= hoogte) { omhoog = 0; omlaag = 0; toon(); zetOffset(); return; }
    if (stil) { stilTot(); omhoog = 0; verberg(); zetOffset(); return; }
    if (d > 0) {
      omlaag += d; omhoog = 0;
      if (omlaag > OMLAAG_DREMPEL) verberg();
    } else if (d < 0) {
      omhoog -= d; omlaag = 0;
      if (omhoog > OMHOOG_DREMPEL || (omhoog > 16 && snelheid > SNELLE_VEEG)) toon();
    }
    zetOffset();
  };

  addEventListener('scroll', () => { if (!gepland) { gepland = true; requestAnimationFrame(stap); } }, { passive: true });
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!a || a.getAttribute('href') === '#' || kop.contains(a)) return;
    stil = true;
    stilTot();
  });
  // Ververst de bierkaart zijn lijst, dan scrolt de pagina zelf een stukje om je plek vast te houden. Dat telt niet als omhoog scrollen.
  document.addEventListener('plek:hersteld', () => { vorige = Math.max(0, scrollY); });
  computer.addEventListener('change', () => { if (computer.matches && !eigenBalk) toon(); });
  kop.addEventListener('focusin', () => { if (kop.querySelector(':focus-visible')) toon(); });
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => { hoogte = kop.offsetHeight; zetOffset(); }).observe(kop);
  }
  stap();
}
