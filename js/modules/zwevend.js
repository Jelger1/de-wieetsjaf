// Desktop: zodra je voorbij de bovenkant van de pagina bent gescrold (de kop met de Reserveer-knop is dan één keer
// weggeschoven), komt rechtsonder een Reserveer-knop in beeld. Die blijft staan, ook als de kop bij omhoog scrollen
// terugkomt: anders bewegen kop en knop tegelijk en gebeurt er te veel op het scherm.
// Weg gaat hij alleen bovenaan de pagina, bij de voet (daar staat Reserveren ook) en bij een aanvraagformulier: daar is
// de knop van het formulier de hoofdknop.
// Op telefoons is er de actiebalk; daar blijft dit verborgen (CSS).
export function initZwevendReserveer() {
  const el = document.querySelector('[data-zwevend-reserveer]');
  const kop = document.querySelector('.site-kop');
  const voet = document.querySelector('.site-voet');
  if (!el || !kop || !('IntersectionObserver' in window)) return;
  // Onzichtbaar meetpunt over de oorspronkelijke plek van de kop, bovenaan het document
  const boven = document.createElement('div');
  boven.setAttribute('aria-hidden', 'true');
  boven.style.cssText = `position:absolute;top:0;left:0;width:1px;height:${kop.offsetHeight}px;pointer-events:none;visibility:hidden`;
  document.body.prepend(boven);
  let bovenaan = true;
  const bezet = new Set(); // voet en formulier, als ze in beeld zijn
  const zet = () => el.classList.toggle('is-zichtbaar', !bovenaan && !bezet.size);
  new IntersectionObserver(([e]) => { bovenaan = e.isIntersecting; zet(); }).observe(boven);
  const kijk = new IntersectionObserver((lijst) => {
    for (const e of lijst) if (e.isIntersecting) bezet.add(e.target); else bezet.delete(e.target);
    zet();
  });
  for (const x of [voet, document.querySelector('[data-aanvraag-blok]')]) if (x) kijk.observe(x);
}
