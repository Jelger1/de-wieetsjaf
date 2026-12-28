import { esc, html, icoon } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop } from '../templates/layout.mjs';
import { kaartwissel } from '../templates/kaart.mjs';
import { lenzen } from '../templates/componenten.mjs';
import { fotoLink } from '../templates/fotos.mjs';
import { tapRijen, fridgeGroepen, dagTekst } from '../../js/lib/bier-html.js';

// De bieren komen uit Untappd, waar de zaak ze bijhoudt (docs/03-untappd-integratie.md). De lijst staat hier compleet in de
// pagina; js/modules/bierkaart.js kijkt daarna of er sinds de laatste bouw iets gewisseld is. De regels zelf: js/lib/bier-html.js.
export default function bierkaart(ctx) {
  const kruimel = [{ label: 'Bierkaart', href: '/bierkaart/' }];
  const { tap, fridge, afdruk, etiketten } = ctx.bieren;
  const a = ctx.site.aanbod;
  const tel = `<a href="tel:${ctx.site.telefoon.e164}">${esc(ctx.site.telefoon.weergave)}</a>`;
  const TABS = [['tap', 'Tap'], ['fridge', 'Fridge'], ['sanctus', 'Sanctus'], ['wijn', 'Wijn']];
  const aantal = (deel) => `<span data-bier-aantal="${deel}">${ctx.bieren[deel].aantal}</span>`;
  const bijgewerkt = (deel) => (ctx.bieren[deel].bijgewerkt ? `<small>bijgewerkt op <span data-bier-op="${deel}">${dagTekst(ctx.bieren[deel].bijgewerkt)}</span></small>` : '');
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Bierkaart',
    lead: `Dit hebben we nu: ${aantal('tap')} bieren van de tap en ${aantal('fridge')} bieren op fles en blik in de <a href="/walk-in-fridge/">walk-in fridge</a>.`,
    kruimel,
    extra: kaartwissel('/bierkaart/'),
  })}

<nav class="menunav" aria-label="Onderdelen van de bierkaart">
  <div class="container menunav__rij">
    <ul class="menunav__lijst">${TABS.map(([id, naam]) => `<li><a href="#${id}">${naam}</a></li>`)}</ul>
    ${reserveerKnop(ctx, { klasse: 'knop menunav__reserveer', bron: 'bierkaart-balk' })}
  </div>
</nav>

<div class="container menukaart" data-bierkaart="${esc(afdruk)}">
  <div class="menukaart__gereedschap alleen-js" data-menugereedschap data-een="bier" data-meer="bieren">
    <div class="veld">
      <label for="menuzoek">Zoek een bier, brouwerij of stijl</label>
      <div class="zoekveld">${icoon('zoek')}<input class="invoer" id="menuzoek" type="search" autocomplete="off" placeholder="Bijv. tripel of Rolduc" data-menuzoek></div>
    </div>
    <div class="menukaart__uitkomst" aria-live="polite">
      <p class="klein" data-menuteller></p>
      <p class="menukaart__leeg" data-menuleeg hidden><span data-menuleeg-tekst>Geen bieren gevonden. Probeer een ander woord.</span> Zoek je wijn, fris of een cocktail? Kijk op de <a href="/drankenkaart/">drankenkaart</a>.</p>
      <p data-menumelding="elders" hidden>Zoek je geen bier? Wijn, fris, koffie en cocktails staan op de <a href="/drankenkaart/">drankenkaart</a>.</p>
      <p data-menumelding="huisbier" hidden><span data-huisbier>Dit bier van ons zit</span> nu niet op de tap. Bij <a href="#sanctus">Sanctus</a> lees je er meer over.</p>
      <p data-menumelding="allergie" hidden><strong>Allergie of dieet?</strong> Dit zoekvak kijkt alleen naar de woorden op de kaart, niet naar allergenen. Vraag het ons of bel ${tel}.</p>
    </div>
  </div>

  <section class="menudeel" id="tap" aria-labelledby="k-tap">
    <header class="menudeel__kop">
      <h2 class="kaartkop" id="k-tap"><span class="kaartkop__woord">Tap</span><span class="kaartkop__tijd">${aantal('tap')} bieren${bijgewerkt('tap')}</span></h2>
    </header>
    <ul class="tapbieren" data-bier-tap data-etiketten="${[...etiketten].join(' ')}">${tapRijen(tap.bieren, etiketten)}</ul>
    <p class="menudeel__onder" data-bier-aan-de-bar${tap.bieren.some((b) => b.prijzen) ? ' hidden' : ''}>De prijzen van de tap hoor je aan de bar.</p>
  </section>

  <section class="menudeel" id="fridge" aria-labelledby="k-fridge">
    <header class="menudeel__kop">
      <h2 class="kaartkop" id="k-fridge"><span class="kaartkop__woord">Fridge</span><span class="kaartkop__tijd">${aantal('fridge')} bieren${bijgewerkt('fridge')}</span></h2>
    </header>
    <div class="biergroepen" data-bier-fridge>${fridgeGroepen(fridge.groepen)}</div>
    <p class="menudeel__onder">Prijzen in euro’s. Check je je bieren in? Je vindt ons <a href="${esc(ctx.integraties.bierkaart.venueUrl)}" rel="noopener">op Untappd</a>.</p>
  </section>
</div>

<section class="sectie sanctus donker" id="sanctus" aria-labelledby="sanctus-titel">
  <div class="container">
    <div class="raster-7-5 raster--boven">
      <div class="stapel">
        <h2 id="sanctus-titel">Sanctus: <span class="accent streep">alleen van de tap</span></h2>
        <p class="lead">Onze eigen bieren, gebrouwen door Brouwerij Rolduc in Kerkrade. Ze zijn niet op fles of blik te koop: je drinkt Sanctus alleen hier, van de tap. Ze staan niet altijd alle drie op de tap. In de <a href="#tap">lijst hierboven</a> zie je welke er nu zijn.</p>
        <div class="sanctus__bieren">${lenzen()}</div>
      </div>
      ${fotoLink('sanctus-tap', { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 26rem, 90vw' })}
    </div>
  </div>
</section>

<section class="sectie wijn" id="wijn" aria-labelledby="wijn-titel">
  <div class="container raster-5-7">
    ${fotoLink('cuvee', { klasse: 'foto foto--43', sizes: '(min-width: 48rem) 28rem, 90vw' })}
    <div class="stapel">
      <h2 id="wijn-titel">Wijn</h2>
      <p class="lead">In de walk-in fridge liggen ook ${esc(a.wijnen)} wijnen. Twee daarvan dragen onze eigen naam: de Cuvée Dé Wieëtsjaf in rood (Pinot Noir en Cabernet Sauvignon) en in wit (Chardonnay).</p>
      <p>De wijnen per glas en per fles staan met prijs op de <a href="/drankenkaart/#wijn">drankenkaart</a>. Bij een aantal gerechten op de menukaart staat een wijntip. En op vaste data organiseren we een <a href="/high-wine/">High Wine</a>: 5 wijnen, elk met een bijpassend gerechtje.</p>
    </div>
  </div>
</section>

<section class="sectie--krap">
  <div class="container"><p class="klein nix"><img src="/assets/brand/nix18-grijs.svg" alt="NIX18" width="88" height="24"> <span>We schenken geen alcohol aan jongeren onder de 18 jaar.</span></p></div>
</section>`;

  return pagina(ctx, {
    pad: '/bierkaart/',
    titel: 'Bierkaart: speciaalbier in Kerkrade',
    omschrijving: `Speciaalbier in Kerkrade: zie wat er nu op onze ${a.tappunten} tappunten zit en welke ${fridge.aantal} bieren er in de walk-in fridge liggen, met prijzen. Plus Sanctus, ons eigen bier.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    modules: ['menukaart', 'bierkaart'],
    bodyKlasse: 'pagina-menukaart pagina-bierkaart',
    ogBeeld: '/assets/og/og-bierkaart.jpg',
  });
}

/** Voor de homepage: de paar bieren die het laatst op de tap kwamen (Sanctus staat er al los naast) */
export const nieuwOpDeTap = (ctx, n = 3) => ctx.bieren.tap.bieren.filter((b) => !b.huis && b.brouwerij).sort((x, y) => (y.sinds || '').localeCompare(x.sinds || '')).slice(0, n);
