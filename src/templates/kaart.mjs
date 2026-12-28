// Bouwstenen die de menukaart en de drankenkaart delen: een onderdeel (Lunch, Wijn …) met zijn groepen, de sprongen
// op de telefoon, en bovenaan de wissel tussen eten, drinken en bier.
import { esc, html, picture, icoon, slug } from '../lib/html.mjs';
import { gerechtenLijst, kaartkopTijd } from './componenten.mjs';

/* 'Desserts' onder 'Desserts', 'Voor de kids' onder 'Kids' of 'Frisdranken' onder 'Fris': dan is de groepstitel alleen
   nog voor schermlezers */
const zelfdeTitel = (g, k) => k.groepen.length === 1 && slug(g.titel).replace(/^voor-de-/, '').startsWith(slug(k.titel));

export const itemsVan = (menu, g) => (g.ref ? menu.kaarten.flatMap((k) => k.groepen).find((x) => x.id === g.ref) : g)?.items || [];
/** Een onderdeel zonder gerechten (alles tijdelijk weg) verdwijnt ook uit de navigatie */
export const metInhoud = (menu) => menu.kaarten.filter((k) => k.groepen.some((g) => itemsVan(menu, g).length));

const KAARTEN = [['/menukaart/', 'Eten'], ['/drankenkaart/', 'Drinken'], ['/bierkaart/', 'Bier']];
/** Boven de menukaart, drankenkaart en bierkaart: in één tik naar een andere kaart */
export const kaartwissel = (hier) => `<nav class="kaartwissel geen-print" aria-label="Onze kaarten"><ul>${KAARTEN.map(([href, naam]) => `<li><a href="${href}"${href === hier ? ' aria-current="page"' : ''}>${naam}</a></li>`).join('')}</ul></nav>`;

/** Op de telefoon is een lange kaart vijf schermen hoog: spring rechtstreeks naar een kopje */
function sprongen(menu, k) {
  const groepen = k.groepen.filter((g) => itemsVan(menu, g).length);
  if (groepen.length < 5) return '';
  return `<ul class="springlijst menudeel__sprongen geen-print" aria-label="Onderdelen van ${esc(k.titel)}">${groepen.map((g) => `<li><a href="#g-${g.id}">${esc(g.titel)}</a></li>`).join('')}</ul>`;
}

function groep(ctx, menu, g, k) {
  const opties = { allergenen: menu.allergenen?.geverifieerd === true, zoekTip: menu === ctx.dranken };
  const items = itemsVan(menu, g);
  if (!items.length) return ''; // alles tijdelijk van de kaart (beheer)
  if (g.stijl === 'uitgelicht') {
    return html`<section class="menugroep menugroep--uitgelicht">
      <div class="paneel">
        <h3 class="paneel__titel" id="g-${g.id}">${g.favoriet ? `${icoon('hart', 'merk-hart')} ` : ''}${esc(g.titel)}</h3>
        ${g.intro ? `<p class="menugroep__intro">${esc(g.intro)}</p>` : ''}
        ${gerechtenLijst(items, opties)}
        ${g.noot ? `<p class="menugroep__noot">${esc(g.noot)}</p>` : ''}
      </div>
    </section>`;
  }
  return html`<section class="menugroep" data-veg-groep="${g.id === 'vegetarisch'}">
    <h3 class="${zelfdeTitel(g, k) ? 'sr-only' : 'label'}" id="g-${g.id}">${esc(g.titel)}</h3>
    ${g.intro ? `<p class="menugroep__intro">${esc(g.intro)}</p>` : ''}
    ${gerechtenLijst(items, opties)}
    ${g.noot ? `<p class="menugroep__noot">${esc(g.noot)}</p>` : ''}
  </section>`;
}

/** Eén onderdeel van de kaart: groot woord (met tijd en foto, als die er zijn) en daaronder de groepen */
export function menudeel(ctx, menu, k, { beeld = '', onder = '' } = {}) {
  return html`
  <section class="menudeel" id="${k.id}" aria-labelledby="k-${k.id}">
    <header class="menudeel__kop">
      <h2 class="kaartkop" id="k-${k.id}"><span class="kaartkop__woord">${esc(k.titel)}</span>${kaartkopTijd(ctx.tijden, k.id)}</h2>
      ${beeld ? picture(beeld, { klasse: 'foto foto--43 menudeel__foto geen-print', sizes: '(min-width: 64rem) 14rem, 40vw' }) : ''}
    </header>
    ${sprongen(menu, k)}
    <div class="menudeel__groepen">${k.groepen.map((g) => groep(ctx, menu, g, k))}</div>
    ${onder}
  </section>`;
}
