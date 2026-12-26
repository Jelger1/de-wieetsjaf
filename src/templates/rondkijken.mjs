// Rondkijken in een 360°-foto: een gewone, brede foto met een knop. De kijker (js/modules/rondkijken.js) laadt
// pas na een klik. Plekken, standpunten en kijkrichting: data/rondkijken.json. Beelden: scripts/rondkijken.py.
// Gouden stippen met een verhaal: data/stippen.json (js/modules/stippen.js).
import { esc, html, picture, icoon, beeldPad, leesJson } from '../lib/html.mjs';
import { metPrinsen, zichtbaar, proefnotitie } from '../lib/proef.mjs';
import { RAD, camera, opScherm, pijl } from '../../js/lib/kijkhoek.js';
import { makerLink } from './componenten.mjs';

let data;
const lees = () => (data ??= { ...leesJson('data/rondkijken.json'), gemaakt: leesJson('data/rondkijken.generated.json'), stippen: leesJson('data/stippen.json') });

/** De stippen van een plek. Een stip met alleen een vraag staat er alleen in een proefbouw (src/lib/proef.mjs). */
export function stippenVan(ctx, plek) {
  const { stippen } = lees();
  if (!zichtbaar(stippen, ctx)) return [];
  return (stippen.plekken[plek] || []).filter((s) => s.tekst || ctx.proef === true)
    .map((s) => (s.link?.href === '/prinsen/' && !metPrinsen(ctx) ? { ...s, link: null } : s));
}

/** De stippen zelf en het kaartje met het verhaal, allebei in het sjabloon van de kijker. */
const stippenEnKaart = (ctx, stippen) => (!stippen.length ? '' : html`
      <div class="rondkijker__stippen" data-deel="stippen">
        ${stippen.map((s) => `<button type="button" class="stip is-weg${s.tekst ? '' : ' stip--vraag'}" data-stip="${esc(s.id)}" data-plekken="${esc(JSON.stringify(s.plekken))}">${s.tekst ? '' : '<span aria-hidden="true">?</span>'}<span class="stip__naam">${esc(s.titel)}</span></button>`)}
      </div>
      <div class="rondkijker__kaart" data-deel="kaart" role="group" tabindex="-1" hidden>
        <div aria-live="polite">
          ${stippen.map((s) => html`<article class="stapel" data-verhaal="${esc(s.id)}" hidden>
            <h3 id="stip-${esc(s.id)}">${esc(s.titel)}</h3>
            ${s.beeld ? picture(s.beeld, { klasse: 'rondkijker__kaartfoto', sizes: '22rem' }) : ''}
            ${s.tekst ? `<p>${esc(s.tekst)}</p>` : ''}
            ${s.link ? `<p><a href="${esc(s.link.href)}">${esc(s.link.tekst)}</a></p>` : ''}
            ${proefnotitie(ctx, s.vraag)}
          </article>`)}
        </div>
        <button type="button" class="schermknop rondkijker__kaartdicht" data-actie="kaart-dicht" aria-label="Verhaal sluiten">${icoon('sluiten')}</button>
        ${stippen.length > 1 ? `<div class="rondkijker__kaartvoet">
          <button type="button" class="schermknop" data-actie="vorige-stip" aria-label="Vorige stip">${icoon('vorige')}</button>
          <p data-deel="teller"></p>
          <button type="button" class="schermknop" data-actie="volgende-stip" aria-label="Volgende stip">${icoon('volgende')}</button>
        </div>` : ''}
      </div>`);

/**
 * De stippen die ook op de foto op de pagina te zien zijn. Een tik erop opent de kijker meteen bij dat verhaal.
 * De foto is hetzelfde beeld als het begin van de kijker; --x en --y zijn de afstand tot het midden, in halve fotobreedtes.
 */
function stippenOpFoto(plek, stippen) {
  const [stand, , draai, hoogte, hoek] = lees().gemaakt.fotos[plek];
  const m = camera(draai * RAD, hoogte * RAD), f = 1 / Math.tan((hoek / 2) * RAD);
  const op = stippen.filter((s) => s.tekst && s.plekken[stand]).map((s) => ({ s, p: opScherm(m, pijl(s.plekken[stand][0] * RAD, s.plekken[stand][1] * RAD), f) }))
    .filter(({ p }) => p && Math.abs(p[0]) < 0.94 && Math.abs(p[1]) < 0.5);
  return op.length ? html`<span class="rondkijken__stippen alleen-js" aria-hidden="true">
        ${op.map(({ s, p }) => `<span class="stip" data-stip="${esc(s.id)}"${Math.abs(p[0]) > 0.66 ? ` data-rand="${p[0] < 0 ? 'links' : 'rechts'}"` : ''} style="--x:${p[0].toFixed(3)};--y:${p[1].toFixed(3)}"><span class="stip__naam">${esc(s.titel)}</span></span>`)}
      </span>` : '';
}

/**
 * De foto met knop, plus het sjabloon van de kijker. Eén keer per pagina gebruiken, met modules: ['rondkijken'].
 * opties: { laden, prioriteit } gaan door naar picture(). overgang: de foto waar een aangeklikte kaart in overgaat (js/modules/overgang.js).
 */
export function rondkijken(ctx, plek, { overgang = false, ...opties } = {}) {
  const { plekken, maker, gemaakt } = lees();
  const p = plekken[plek];
  const stippen = stippenVan(ctx, plek);
  const instelling = {
    plek, naam: p.naam, maten: gemaakt.maten, klein: gemaakt.klein,
    standen: p.standen.map((s) => ({ id: s.id, naam: s.naam, draai: s.draai, hoogte: s.hoogte, versie: gemaakt.standen[s.id] })),
  };
  return html`${stippen.length ? '<p class="rondkijken-sectie__lead alleen-js" data-stiptekst>Tik op een gouden stip en lees het verhaal erachter.</p>' : ''}<figure class="rondkijken">
    <a class="rondkijken__start${overgang ? ' vt-beeld' : ''}" href="${beeldPad(`360-${plek}`)}" data-rondkijken="${esc(JSON.stringify(instelling))}">
      ${picture(`360-${plek}`, { klasse: 'foto rondkijken__beeld', sizes: '(min-width: 76rem) 72rem, (min-width: 40rem) 94vw, 125vw', ...opties })}${stippenOpFoto(plek, stippen)}
      <span class="knop knop--goud rondkijken__knop">${icoon('rondkijken')}Kijk rond</span>
    </a>
    <figcaption class="bijschrift">360°-foto: ${makerLink(maker)}</figcaption>
  </figure>
  <template id="rondkijker-sjabloon">
    <dialog class="rondkijker donker" data-staat="laden" aria-labelledby="rondkijker-naam">
      <img class="rondkijker__foto" data-deel="foto" alt="">
      <div class="rondkijker__beeld" data-deel="beeld" tabindex="0" role="application"></div>${stippenEnKaart(ctx, stippen)}
      <span class="rondkijker__laden" aria-hidden="true"></span>
      <h2 class="rondkijker__naam" id="rondkijker-naam">${esc(p.naam)}</h2>
      <button type="button" class="schermknop rondkijker__sluit" data-actie="sluiten" aria-label="Sluiten">${icoon('sluiten')}</button>
      <p class="rondkijker__hint" aria-hidden="true"><span class="heel">Sleep om rond te kijken${stippen.length ? ',</span> <span class="heel">tik op een stip' : ''}</span></p>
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
