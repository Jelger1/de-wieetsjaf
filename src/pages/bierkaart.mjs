import { esc, html, icoon } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { lenzen } from '../templates/componenten.mjs';
import { fotoLink } from '../templates/fotos.mjs';

const fmtAbv = (n) => (n == null ? '' : `${String(n).replace('.', ',')}%`);
const fmtPrijs = (p) => (p == null ? '' : `€ ${p.toFixed(2).replace('.', ',')}`);
const fmtMoment = (iso) => new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** Eén bierregel (zelfde opmaak als js/modules/bierkaart.js rendert). */
function bierRegel(b) {
  const meta = [b.stijl, fmtAbv(b.abv), b.ibu != null ? `${b.ibu} IBU` : ''].filter(Boolean).join(' · ');
  const herkomst = [b.brouwerij, b.plaats].filter(Boolean).join(', ');
  const cont = (b.containers || []).map((c) => [c.naam, fmtPrijs(c.prijs)].filter(Boolean).join(' ')).filter(Boolean).join(' · ');
  return html`<li class="bier" data-zoek="${esc([b.naam, b.brouwerij, b.stijl].join(' ').toLowerCase())}">
    ${b.tap ? `<span class="bier__tap" aria-label="Tap ${esc(b.tap)}">${esc(b.tap)}</span>` : '<span class="bier__tap bier__tap--leeg" aria-hidden="true"></span>'}
    <div class="bier__tekst">
      <p class="bier__naam">${esc(b.naam)}${b.nieuw ? ' <span class="bier__nieuw">Nieuw</span>' : ''}</p>
      ${herkomst ? `<p class="bier__brouwerij">${esc(herkomst)}</p>` : ''}
      ${meta ? `<p class="bier__meta">${esc(meta)}</p>` : ''}
    </div>
    ${cont ? `<p class="bier__prijs">${esc(cont)}</p>` : ''}
  </li>`;
}

/** Statische lijst bij de bouw (werkt zonder JavaScript). Gebruikt de laatste snapshot als die er is. */
export function bierLijstStatisch(ctx, { max = Infinity, compact = false } = {}) {
  const d = ctx.bierkaart;
  if (!d || !d.secties?.length) {
    // Geen gegevens bij de bouw: de browser haalt de kaart op (API) of biedt de officiële Untappd-embed aan.
    return compact
      ? ''
      : html`<div class="bierleeg" data-bierstatus="geen-data">
      <p>We houden de tap- en flessenlijst bij in Untappd. <a href="${esc(ctx.integraties.bierkaart.venueUrl)}" rel="noopener">Bekijk ons aanbod op Untappd</a>.</p>
    </div>`;
  }
  let teller = 0;
  const secties = d.secties.map((s) => {
    const items = s.items.slice(0, Math.max(0, max - teller));
    teller += items.length;
    return items.length ? `<section class="biersectie" data-sectie="${esc(s.naam)}"><h3 class="biersectie__kop">${esc(s.naam)}</h3><ul class="bieren">${items.map(bierRegel).join('')}</ul></section>` : '';
  }).join('');
  return html`${d.testdata ? '<p class="melding melding--testdata">TESTDATA – fictieve bieren en prijzen, alleen lokaal</p>' : ''}
    ${secties}
    <p class="bierbijgewerkt klein" data-bijgewerkt>Laatst bijgewerkt via Untappd: <time datetime="${esc(d.opgehaald)}">${esc(fmtMoment(d.opgehaald))}</time></p>`;
}

export default function bierkaart(ctx) {
  const kruimel = [{ label: 'Bierkaart', href: '/bierkaart/' }];
  const b = ctx.integraties.bierkaart;
  const a = ctx.site.aanbod;
  const heeftLijst = Boolean(ctx.bierkaart?.secties?.length);
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Bierkaart',
    lead: `Aan de bar zitten ${a.tappunten} tappunten met wisselende bieren. In de <a href="/walk-in-fridge/">walk-in fridge</a> liggen er nog eens ${esc(a.bieren)} op fles.`,
    kruimel,
    beeld: 'bierfles',
  })}

<section class="sectie bierkaart" id="actueel" aria-labelledby="actueel-titel">
  <div class="container">
    <div class="bierkaart__kop">
      <h2 id="actueel-titel">Nu op de kaart</h2>
      <p class="status bierkaart__status" data-bierstatus-tekst hidden></p>
    </div>
    <div class="bierkaart__gereedschap" data-biergereedschap hidden>
      <div class="veld zoekveld">
        <label for="bierzoek">Zoek een bier, brouwerij of stijl</label>
        <div class="zoekveld">${icoon('zoek')}<input class="invoer" id="bierzoek" type="search" autocomplete="off" placeholder="Bijvoorbeeld tripel of Rolduc" data-bierzoek></div>
      </div>
      <fieldset class="filters" data-bierfilters><legend>Toon</legend></fieldset>
      <p class="klein" aria-live="polite" data-bierteller></p>
    </div>
    <div class="bierlijst" data-bierkaart>${heeftLijst ? bierLijstStatisch(ctx) : `<noscript>${bierLijstStatisch(ctx)}</noscript>`}</div>
    <div class="bierembed${heeftLijst ? '"' : ' alleen-js"'} data-bierembed${heeftLijst ? ' hidden' : ''}>
      <div class="kader bierembed__kader">
        <button class="knop" type="button" data-bierembed-laad data-meet="bierkaart_embed">Toon de actuele bierkaart</button>
        <p>Bovenaan de lijst kies je tussen de tap en de fridge. We houden hem bij in Untappd, dus Untappd ziet dat iemand de kaart opent. Je kunt hem ook <a href="${esc(b.venueUrl)}" rel="noopener">op de site van Untappd</a> bekijken.</p>
      </div>
      <div class="bierembed__houder" data-bierembed-houder></div>
    </div>
    <template id="bierscherm-sjabloon">
      <dialog class="bierscherm" aria-labelledby="bierscherm-titel">
        <div class="bierscherm__balk donker">
          <h2 id="bierscherm-titel">Actuele bierkaart</h2>
          <button type="button" class="schermknop" data-actie="sluiten" aria-label="Sluiten">${icoon('sluiten')}</button>
        </div>
        <div class="bierembed__houder" data-deel="houder"></div>
        <p class="bierscherm__voet klein">Laadt de kaart niet? <a href="${esc(b.venueUrl)}" rel="noopener">Bekijk hem op Untappd</a>.</p>
      </dialog>
    </template>
    ${heeftLijst ? `<noscript><p class="klein" style="margin-top:var(--s-4)">Zonder JavaScript zie je de laatst opgeslagen lijst. De actuele kaart staat ook op <a href="${esc(b.venueUrl)}">Untappd</a>.</p></noscript>` : ''}
  </div>
</section>

<section class="sectie sanctus donker" id="sanctus" aria-labelledby="sanctus-titel">
  <div class="container">
    <div class="raster-7-5 raster--boven">
      <div class="stapel">
        <h2 id="sanctus-titel">Sanctus: <span class="accent streep">alleen van de tap</span></h2>
        <p class="lead">Onze eigen bieren, gebrouwen door Brouwerij Rolduc in Kerkrade. Ze zijn niet op fles of blik te koop: je drinkt Sanctus alleen hier, van de tap. Ze staan niet altijd alle drie op de tap. In de lijst hierboven zie je welke er nu zijn.</p>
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
      <p>Bij een aantal gerechten op de menukaart staat een wijntip, zoals de Bodegas Briego Crianza bij de ossenhaas en de Paparuda Chardonnay Reserva bij de zeewolf. Op vaste data organiseren we een <a href="/high-wine/">High Wine</a>: een reeks wijnen, elk met een bijpassend gerechtje. Koffie, cocktails en de rest van ons drankaanbod staan op de drankenkaart in de zaak.</p>
    </div>
  </div>
</section>

<section class="sectie--krap">
  <div class="container"><p class="klein nix"><img src="/assets/brand/nix18-grijs.svg" alt="NIX18" width="88" height="24"> <span>We schenken geen alcohol aan jongeren onder de 18 jaar.</span></p></div>
</section>`;

  return pagina(ctx, {
    pad: '/bierkaart/',
    titel: 'Bierkaart: speciaalbier in Kerkrade',
    omschrijving: `Speciaalbier in Kerkrade: ${a.tappunten} tappunten, ${a.bieren} bieren in de walk-in fridge en Sanctus, ons eigen bier van Brouwerij Rolduc. Bekijk de actuele kaart.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    modules: ['bierkaart'],
    bodyKlasse: 'pagina-bierkaart',
    ogBeeld: '/assets/og/og-bierkaart.jpg',
  });
}
