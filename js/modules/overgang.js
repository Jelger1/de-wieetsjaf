// Van de ene pagina naar de andere. De basis staat in css/layout.css (@view-transition): de nieuwe pagina schuift als een
// vel over de vorige, en bij teruggaan weer eraf. Dit script voegt twee dingen toe:
//  1. Klik je op een kaart met een foto ([data-overgang]), dan reist die foto mee naar de grote foto van de volgende
//     pagina (.vt-beeld). Ga je terug, dan gaat hij weer naar zijn kaart.
//  2. Duurt het laden even, dan zie je aan de knop waar je op klikte dat hij bezig is (aria-busy).
// Kent een browser de overgangen niet, of staat 'minder beweging' aan, dan opent de pagina gewoon.
import { naarAnderePagina } from '../lib/klik.js';
import { inBeeld } from '../lib/groei.js';

const NA = 120; // milliseconden: een pagina die er meteen is, heeft geen 'bezig' nodig
const OP = 8000;

export function initOvergang() {
  let kaart = null; // { foto, url }: de foto van de kaart waar je op klikte, en waar die heen ging
  let bezig = null, wacht;

  const klaar = () => { clearTimeout(wacht); bezig?.removeAttribute('aria-busy'); bezig = null; };
  document.addEventListener('click', (e) => {
    const link = naarAnderePagina(e);
    if (!link) return;
    const foto = link.closest('[data-overgang]')?.querySelector('.foto, .naadblok__foto');
    kaart = foto ? { foto, url: link.href } : null;
    klaar();
    wacht = setTimeout(() => { bezig = link; link.setAttribute('aria-busy', 'true'); wacht = setTimeout(klaar, OP); }, NA);
  });
  addEventListener('pageshow', (e) => { if (e.persisted) klaar(); });

  // Een naam mag per pagina maar één keer voorkomen, en alleen de foto die echt meegaat krijgt hem: anders zou een
  // foto van deze pagina naar een heel andere foto op de volgende vliegen.
  const pad = (url) => { try { return new URL(url).pathname; } catch { return null; } };
  const hoortBij = (url) => kaart && url && pad(kaart.url) === pad(url) && inBeeld(kaart.foto);
  const grote = () => [...document.querySelectorAll('.vt-beeld')];
  // Het ronde logo op de rand van een foto reist mee: anders schuift de foto eroverheen en is het half weg
  const zegel = (foto) => foto.closest('.naadblok')?.querySelector('.naadblok__logo');
  const noem = (foto, beeld, logo) => { foto.style.viewTransitionName = beeld; const z = zegel(foto); if (z) z.style.viewTransitionName = logo; };
  const geef = (el) => { for (const x of [...grote(), kaart?.foto]) if (x) noem(x, ...(x === el ? ['beeld', 'zegel'] : ['none', 'none'])); };
  const herstel = () => { for (const x of [...grote(), kaart?.foto]) if (x) noem(x, '', ''); };

  addEventListener('pageswap', (e) => {
    if (!e.viewTransition) return;
    const terug = e.activation?.navigationType === 'traverse';
    geef(hoortBij(e.activation?.entry?.url) ? kaart.foto : terug ? grote().find(inBeeld) : null);
  });
  // Terug op een pagina die de browser had onthouden: de grote foto gaat naar de kaart waar je op klikte
  addEventListener('pagereveal', (e) => {
    if (e.viewTransition && hoortBij(window.navigation?.activation?.from?.url)) {
      geef(kaart.foto);
      e.viewTransition.finished.finally(herstel);
    } else herstel();
  });
}
