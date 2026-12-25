// Telefoon en tablet: de balk onderin (Bel, Route, Reserveer) schuift weg zolang er een aanvraagformulier of de keuze voor
// een gondel in beeld is. Hij neemt daar plek in, en zijn knop zou alleen naar hetzelfde stuk springen: dan gebeurt er
// niets als je erop tikt.
export function initActiebalk() {
  const balk = document.querySelector('.actiebalk');
  const blokken = document.querySelectorAll('[data-aanvraag-blok], .gondel-opties');
  if (!balk || !blokken.length || !('IntersectionObserver' in window)) return;
  const inBeeld = new Set();
  // Pas als het blok echt in beeld komt (een derde van het scherm), niet al bij de eerste rand
  const kijk = new IntersectionObserver((lijst) => {
    for (const e of lijst) if (e.isIntersecting) inBeeld.add(e.target); else inBeeld.delete(e.target);
    balk.classList.toggle('is-weg', inBeeld.size > 0);
  }, { rootMargin: '0px 0px -33% 0px' });
  for (const blok of blokken) kijk.observe(blok);
}
