// Desktop: zodra de kop met de Reserveer-knop wegschuift (js/modules/kop.js), komt rechtsonder een Reserveer-knop in beeld.
// Komt de kop terug (omhoog scrollen), dan gaat deze knop weg: Reserveer staat dan weer rechtsboven.
// Bij de voet (daar staat Reserveren ook) gaat hij weer weg. Op telefoons is er de actiebalk; daar blijft dit verborgen (CSS).
export function initZwevendReserveer() {
  const el = document.querySelector('[data-zwevend-reserveer]');
  const kop = document.querySelector('.site-kop');
  const voet = document.querySelector('.site-voet');
  if (!el || !kop || !('IntersectionObserver' in window)) return;
  let kopInBeeld = true;
  let voetInBeeld = false;
  const zet = () => el.classList.toggle('is-zichtbaar', !kopInBeeld && !voetInBeeld);
  new IntersectionObserver(([e]) => { kopInBeeld = e.isIntersecting; zet(); }).observe(kop);
  if (voet) new IntersectionObserver(([e]) => { voetInBeeld = e.isIntersecting; zet(); }).observe(voet);
}
