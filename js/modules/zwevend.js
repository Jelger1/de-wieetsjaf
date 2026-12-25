// Desktop: zodra je voorbij de bovenkant van de pagina bent gescrold (de kop met de Reserveer-knop is dan één keer
// weggeschoven), komt rechtsonder een Reserveer-knop in beeld. Die blijft staan, ook als de kop bij omhoog scrollen
// terugkomt: anders bewegen kop en knop tegelijk en gebeurt er te veel op het scherm.
// Weg gaat hij alleen bovenaan de pagina, bij de voet (daar staat Reserveren ook), bij een aanvraagformulier en waar de
// pagina zelf reserveerknoppen heeft: de agenda, de twee gondelkaarten en de reserveerplek. Hij zou er anders overheen liggen.
// Op de menukaart is hij er niet: daar staat de knop in de balk met Lunch, Diner en Borrel.
// Op telefoons is er de actiebalk; daar blijft dit verborgen (CSS). Bij een aanvraagformulier gaat ook die balk weg: hij
// neemt plek in van het formulier en 'Reserveer' hoort daar niet naast de knop van het formulier.
export function initZwevendReserveer() {
  balkWegBijFormulier();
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
  const bezet = new Set(); // voet, formulier en eigen reserveerknoppen, als ze in beeld zijn
  const zet = () => el.classList.toggle('is-zichtbaar', !bovenaan && !bezet.size);
  new IntersectionObserver(([e]) => { bovenaan = e.isIntersecting; zet(); }).observe(boven);
  const kijk = new IntersectionObserver((lijst) => {
    for (const e of lijst) if (e.isIntersecting) bezet.add(e.target); else bezet.delete(e.target);
    zet();
  });
  for (const x of [voet, ...document.querySelectorAll('[data-aanvraag-blok], [data-agenda], .gondel-opties, .reserveerplek, .fridge-cta')]) if (x) kijk.observe(x);
}

function balkWegBijFormulier() {
  const balk = document.querySelector('.actiebalk');
  const blok = document.querySelector('[data-aanvraag-blok]');
  if (!balk || !blok || !('IntersectionObserver' in window)) return;
  // Pas als het formulier echt in beeld komt (een derde van het scherm), niet al bij de eerste rand
  new IntersectionObserver(([e]) => balk.classList.toggle('is-weg', e.isIntersecting), { rootMargin: '0px 0px -33% 0px' }).observe(blok);
}
