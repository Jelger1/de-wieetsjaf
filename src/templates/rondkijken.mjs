// Rondkijken in een 360°-foto: een gewone, brede foto met een knop. De kijker (js/modules/rondkijken.js) laadt
// pas na een klik. Plekken, standpunten en kijkrichting: data/rondkijken.json. Beelden: scripts/rondkijken.py.
import { esc, html, picture, icoon, beeldPad, leesJson } from '../lib/html.mjs';
import { makerLink } from './componenten.mjs';

let data;
const lees = () => (data ??= { ...leesJson('data/rondkijken.json'), gemaakt: leesJson('data/rondkijken.generated.json') });

/**
 * De foto met knop, plus het sjabloon van de kijker. Eén keer per pagina gebruiken, met modules: ['rondkijken'].
 * opties: { laden, prioriteit } gaan door naar picture(). overgang: de foto waar een aangeklikte kaart in overgaat (js/modules/overgang.js).
 */
export function rondkijken(plek, { overgang = false, ...opties } = {}) {
  const { plekken, maker, gemaakt } = lees();
  const p = plekken[plek];
  const instelling = {
    plek, naam: p.naam, maten: gemaakt.maten, klein: gemaakt.klein,
    standen: p.standen.map((s) => ({ id: s.id, naam: s.naam, draai: s.draai, hoogte: s.hoogte, versie: gemaakt.standen[s.id] })),
  };
  return html`<figure class="rondkijken">
    <a class="rondkijken__start${overgang ? ' vt-beeld' : ''}" href="${beeldPad(`360-${plek}`)}" data-rondkijken="${esc(JSON.stringify(instelling))}">
      ${picture(`360-${plek}`, { klasse: 'foto rondkijken__beeld', sizes: '(min-width: 76rem) 72rem, (min-width: 40rem) 94vw, 125vw', ...opties })}
      <span class="knop knop--goud rondkijken__knop">${icoon('rondkijken')}Kijk rond</span>
    </a>
    <figcaption class="bijschrift">360°-foto: ${makerLink(maker)}</figcaption>
  </figure>
  <template id="rondkijker-sjabloon">
    <dialog class="rondkijker donker" data-staat="laden" aria-labelledby="rondkijker-naam">
      <img class="rondkijker__foto" data-deel="foto" alt="">
      <div class="rondkijker__beeld" data-deel="beeld" tabindex="0" role="application"></div>
      <span class="rondkijker__laden" aria-hidden="true"></span>
      <h2 class="rondkijker__naam" id="rondkijker-naam">${esc(p.naam)}</h2>
      <button type="button" class="schermknop rondkijker__sluit" data-actie="sluiten" aria-label="Sluiten">${icoon('sluiten')}</button>
      <p class="rondkijker__hint" aria-hidden="true">Sleep om rond te kijken</p>
      <div class="rondkijker__melding" data-deel="melding" role="alert" hidden>
        <p>De foto laadt niet. Controleer je internetverbinding.</p>
        <button type="button" class="knop" data-actie="opnieuw">Probeer opnieuw</button>
      </div>
      <div class="rondkijker__zoom">
        <button type="button" class="schermknop" data-actie="in" aria-label="Inzoomen">${icoon('plus')}</button>
        <button type="button" class="schermknop" data-actie="uit" aria-label="Uitzoomen">${icoon('min')}</button>
      </div>
      ${p.standen.length > 1 ? html`<div class="rondkijker__standen" data-deel="standen" role="group" aria-label="Kies een plek">
        ${p.standen.map((s, i) => `<button type="button" data-stand="${i}" aria-pressed="${i === 0}">${esc(s.naam)}</button>`)}
      </div>` : ''}
    </dialog>
  </template>`;
}
