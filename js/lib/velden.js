// Meldingen in een formulier: één zin, bij het veld waar het om gaat.
//  - Een ingevuld veld dat niet klopt, hoor je zodra je verdergaat. Een leeg veld pas bij het versturen: je bent nog bezig.
//  - De melding verdwijnt zodra hij niet meer klopt.
//  - Na het versturen ga je naar het eerste veld dat niet klopt; dat schuift alleen in beeld als het er niet al staat.
// In de HTML (src/templates/velden.mjs): aria-describedby wijst naar de regel voor de melding, en de teksten staan op het
// veld zelf (bij keuzeknoppen op de fieldset): data-leeg, data-ongeldig en data-te-veel.

const rustig = matchMedia('(prefers-reduced-motion: reduce)');

/** Waar de melding bij hoort: bij keuzeknoppen de hele groep, anders het veld zelf. */
const plekVan = (veld) => (veld.type === 'radio' ? veld.closest('fieldset') : veld);
const regelVan = (veld) => document.getElementById(plekVan(veld)?.getAttribute('aria-describedby') || '');

/** Toont de melding bij het veld, of haalt hem weg (lege melding). */
function zet(veld, melding) {
  const regel = regelVan(veld), plek = plekVan(veld);
  regel.textContent = melding;
  regel.hidden = !melding;
  if (melding) plek.setAttribute('aria-invalid', 'true'); else plek.removeAttribute('aria-invalid');
}

/**
 * Bewaakt de velden van een formulier. Geeft twee functies terug:
 *   controleer()  kijkt alles na; true als het formulier weg kan.
 *   toon(fouten)  toont meldingen van de server ({ veldnaam: zin }); true als er een veld bij hoorde.
 */
export function bewaakVelden(form, knop) {
  // Elk veld één keer: keuzeknoppen delen een naam
  const velden = [...new Map([...form.elements].filter((el) => el.name && regelVan(el)).map((el) => [el.name, el])).values()];

  /** Wat er aan dit veld niet klopt, in één zin. Leeg = goed. */
  const foutVan = (veld) => {
    if (veld.type === 'radio') return form.elements[veld.name].value ? '' : plekVan(veld).dataset.leeg;
    const { dataset, validity } = veld;
    if (!veld.value.trim()) return veld.required ? dataset.leeg : '';
    if (validity.valid) return '';
    return (validity.rangeOverflow && dataset.teVeel) || dataset.ongeldig || dataset.leeg;
  };

  const toon = (fouten) => {
    velden.forEach((veld) => zet(veld, fouten[veld.name] || ''));
    const eerste = velden.find((veld) => fouten[veld.name]);
    if (!eerste) return false;
    const vak = plekVan(eerste).closest('.veld, fieldset');
    const { top, bottom } = vak.getBoundingClientRect();
    (eerste.type === 'radio' ? form.elements[eerste.name][0] : eerste).focus({ preventScroll: true });
    if (top < 96 || bottom > innerHeight - 96) vak.scrollIntoView({ block: 'center', behavior: rustig.matches ? 'instant' : 'smooth' });
    return true;
  };

  // Klik je op de verstuurknop, dan nu nog geen melding: die zou de knop onder je vinger vandaan schuiven, en versturen
  // kijkt alles na.
  let gedrukt = false;
  knop.addEventListener('pointerdown', () => { gedrukt = true; });
  knop.addEventListener('click', () => { gedrukt = false; });
  // Losgelaten naast de knop; even wachten, want op een telefoon verlies je het veld pas ná het loslaten
  for (const soort of ['pointerup', 'pointercancel']) addEventListener(soort, () => { if (gedrukt) setTimeout(() => { gedrukt = false; }, 300); });
  form.addEventListener('focusout', ({ target: veld }) => {
    if (!velden.includes(veld) || veld.type === 'radio' || !veld.value || gedrukt) return;
    const melding = foutVan(veld);
    if (melding) zet(veld, melding);
  });
  form.addEventListener('input', ({ target }) => {
    const veld = velden.find((x) => x.name === target.name);
    if (veld && !regelVan(veld).hidden && foutVan(veld) !== regelVan(veld).textContent) zet(veld, '');
  });

  return { toon, controleer: () => !toon(Object.fromEntries(velden.map((veld) => [veld.name, foutVan(veld)]))) };
}
