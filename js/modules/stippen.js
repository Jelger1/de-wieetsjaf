// Gouden stippen in een 360°-foto: tik op een stip en je leest het verhaal achter wat je daar ziet.
// De stippen en de verhalen staan al in het sjabloon van de kijker (src/templates/rondkijken.mjs, data/stippen.json).
// Hier schuiven ze mee met de foto en openen ze het kaartje. Met 'Volgende' loop je alle stippen langs.
import { RAD, opScherm, pijl } from '../lib/kijkhoek.js';

const HALF = 22; // de helft van het tikvlak

/**
 * wat: { breng(plekken, kaart): draai naar een stip, dicht(): het kaartje is gesloten, plek(): waar je nu staat, meet(id) }.
 * Geeft null als deze foto geen stippen heeft.
 */
export function maakStippen(kijker, wat) {
  const laag = kijker.querySelector('[data-deel="stippen"]');
  if (!laag) return null;
  const vak = kijker.querySelector('[data-deel="beeld"]');
  const kaart = kijker.querySelector('[data-deel="kaart"]');
  const teller = kaart.querySelector('[data-deel="teller"]');
  const stippen = [...laag.children].map((knop) => {
    const plekken = JSON.parse(knop.dataset.plekken);
    return {
      knop, plekken,
      verhaal: kaart.querySelector(`[data-verhaal="${knop.dataset.stip}"]`),
      pijlen: Object.fromEntries(Object.entries(plekken).map(([id, [draai, hoogte]]) => [id, pijl(draai * RAD, hoogte * RAD)])),
    };
  });
  let nu = null, getikt = -Infinity;

  /** Bij elk beeld: zet de stippen op hun plek. Een stip die niet helemaal in beeld is, is er even niet. */
  function teken(m, f, breed, hoog) {
    const plek = wat.plek();
    for (const { knop, pijlen } of stippen) {
      const p = pijlen[plek] && opScherm(m, pijlen[plek], f);
      const x = p && breed / 2 + p[0], y = p && hoog / 2 - p[1];
      const inBeeld = Boolean(p) && x >= HALF && x <= breed - HALF && y >= HALF && y <= hoog - HALF;
      if (inBeeld) {
        knop.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        const rand = x < 130 ? 'links' : x > breed - 130 ? 'rechts' : ''; // dicht bij de rand schuift de naam op, zodat hij in beeld blijft
        if ((knop.dataset.rand || '') !== rand) knop.dataset.rand = rand;
      }
      if (knop.classList.contains('is-weg') !== inBeeld) continue;
      if (!inBeeld && document.activeElement === knop) vak.focus({ preventScroll: true }); // anders raakt het toetsenbord de kijker kwijt
      knop.classList.toggle('is-weg', !inBeeld);
    }
  }

  function toon(stip) {
    const alOpen = Boolean(nu);
    nu = stip;
    for (const s of stippen) {
      const aan = s === stip;
      s.knop.classList.toggle('is-open', aan);
      if (aan) { s.knop.setAttribute('aria-current', 'true'); s.knop.classList.add('is-gezien'); } else s.knop.removeAttribute('aria-current');
      s.verhaal.hidden = !aan;
    }
    if (teller) teller.textContent = `${stippen.indexOf(stip) + 1} van ${stippen.length}`;
    kaart.setAttribute('aria-labelledby', stip.verhaal.querySelector('h3').id);
    kaart.hidden = false;
    kijker.dataset.kaart = '';
    kaart.scrollTop = 0;
    if (!alOpen) kaart.focus({ preventScroll: true }); // bij 'Volgende' blijft de focus op die knop en leest een schermlezer het nieuwe verhaal voor
    wat.breng(stip.plekken, kaart);
    wat.meet(stip.knop.dataset.stip);
  }

  /** Sluit het kaartje. Geeft false als er geen kaartje open was. */
  function dicht() {
    if (!nu) return false;
    const { knop } = nu;
    nu = null;
    knop.classList.remove('is-open');
    knop.removeAttribute('aria-current');
    kaart.hidden = true;
    delete kijker.dataset.kaart;
    (knop.classList.contains('is-weg') ? vak : knop).focus({ preventScroll: true });
    wat.dicht();
    return true;
  }

  return {
    laag, teken, dicht,
    /** Een tik op een stip. Slepen dat op een stip begint, telt niet mee; dat regelt de kijker zelf. */
    open(knop) { getikt = performance.now(); toon(stippen.find((s) => s.knop === knop)); },
    openId(id) { const stip = stippen.find((s) => s.knop.dataset.stip === id); if (stip) toon(stip); },
    /** Een klik op een knop van de kijker. Geeft true als het een knop van de stippen was. */
    klik(knop) {
      if (knop.classList.contains('stip')) {
        // Na een tik stuurt de browser ook nog een klik; die van het toetsenbord of een schermlezer komt alleen
        if (performance.now() - getikt > 600) toon(stippen.find((s) => s.knop === knop));
        return true;
      }
      const stap = { 'vorige-stip': -1, 'volgende-stip': 1 }[knop.dataset.actie];
      if (stap) toon(stippen[(stippen.indexOf(nu) + stap + stippen.length) % stippen.length]);
      else if (knop.dataset.actie === 'kaart-dicht') dicht();
      else return false;
      return true;
    },
  };
}
