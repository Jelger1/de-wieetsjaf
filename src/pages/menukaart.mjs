import { esc, html, picture, icoon, fmtEuro, slug } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop } from '../templates/layout.mjs';
import { gerechtenLijst, vegVan, kaartkopTijd, keukenSamenvatting, keukenLatereDag } from '../templates/componenten.mjs';
import { menuJsonLd } from '../templates/seo.mjs';

const BEELD = { lunch: 'lunchplank', diner: 'gerecht-wild', borrel: 'cocktails', kids: null, desserts: 'gerecht-dessert' };

/* 'Desserts' onder 'Desserts', of 'Voor de kids' onder 'Kids': dan is de groepstitel alleen nog voor schermlezers */
const zelfdeTitel = (g, k) => k.groepen.length === 1 && slug(g.titel).replace(/^voor-de-/, '') === slug(k.titel);

const itemsVan = (menu, g) => (g.ref ? menu.kaarten.flatMap((k) => k.groepen).find((x) => x.id === g.ref) : g)?.items || [];

/** Op de telefoon is een lange kaart vijf schermen hoog: spring rechtstreeks naar een kopje */
function sprongen(menu, k) {
  const groepen = k.groepen.filter((g) => itemsVan(menu, g).length);
  if (groepen.length < 5) return '';
  return `<ul class="springlijst menudeel__sprongen geen-print" aria-label="Onderdelen van ${esc(k.titel)}">${groepen.map((g) => `<li><a href="#g-${g.id}">${esc(g.titel)}</a></li>`).join('')}</ul>`;
}

function groep(menu, g, k) {
  const opties = { allergenen: menu.allergenen.geverifieerd === true };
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

export default function menukaart(ctx) {
  const m = ctx.menu;
  // Een kaart zonder gerechten (alles tijdelijk weg) verdwijnt ook uit de navigatie
  const kaarten = m.kaarten.filter((k) => k.groepen.some((g) => itemsVan(m, g).length));
  const later = keukenLatereDag(ctx.tijden);
  // Bij deze groepen verwacht een vegetariër iets, maar op de kaart staat (nog) bij geen enkel gerecht een V.
  // Zet de keuken er een V bij (beheer), dan verdwijnt de zin vanzelf.
  const zonderV = ['desserts-items', 'extras'].map((id) => kaarten.flatMap((k) => k.groepen).find((g) => g.id === id)).filter((g) => g && itemsVan(m, g).length && !itemsVan(m, g).some((i) => vegVan(i))).map((g) => esc(g.titel.toLowerCase()));
  const kruimel = [{ label: 'Menukaart', href: '/menukaart/' }];
  const tel = `<a href="tel:${ctx.site.telefoon.e164}">${esc(ctx.site.telefoon.weergave)}</a>`;

  const inhoud = html`
${paginakop(ctx, {
    titel: 'Menukaart',
    lead: `Lunch, diner, borrel en desserts. ${keukenSamenvatting(ctx.tijden)}${later ? `; ${later}` : ''}. ${esc(m.prijsnotitie)}`,
    kruimel,
  })}

<nav class="menunav" aria-label="Onderdelen van de menukaart">
  <div class="container menunav__rij">
    <ul class="menunav__lijst">${kaarten.map((k) => `<li><a href="#${k.id}">${esc(k.titel)}</a></li>`)}<li><a href="#allergenen">Allergenen</a></li></ul>
    ${reserveerKnop(ctx, { klasse: 'knop menunav__reserveer', bron: 'menukaart-balk' })}
  </div>
</nav>

<div class="container menukaart">
  <div class="menukaart__gereedschap alleen-js" data-menugereedschap>
    <div class="veld">
      <label for="menuzoek">Zoek een gerecht</label>
      <div class="zoekveld">${icoon('zoek')}<input class="invoer" id="menuzoek" type="search" autocomplete="off" placeholder="Bijvoorbeeld burger of zalm" data-menuzoek></div>
    </div>
    <label class="filter"><input type="checkbox" data-menuveg><span>Vegetarisch</span></label>
    <div class="menukaart__uitkomst" aria-live="polite">
      <p class="klein" data-menuteller></p>
      <p class="menukaart__leeg" data-menuleeg hidden>Geen gerechten gevonden. Probeer een ander woord of zet het filter uit.</p>
      <p data-menumelding="vegkan" hidden>Bij V* maken we het gerecht vegetarisch als je erom vraagt.</p>
      ${zonderV.length ? `<p data-menumelding="zonderv" hidden>Bij de ${zonderV.join(' en ')} staat op onze kaart geen V. Vraag ons gerust wat vegetarisch is.</p>` : ''}
      <p data-menumelding="drank" hidden>Drankjes staan niet op deze kaart. De bieren zie je op de <a href="/bierkaart/">bierkaart</a>. Wil je weten welke wijnen of cocktails we hebben? Vraag het in de zaak of bel ${tel}.</p>
      <p data-menumelding="allergie" hidden><strong>Allergie of dieet?</strong> Dit zoekvak kijkt alleen naar de woorden op de kaart, niet naar allergenen. Bel ons op ${tel} of zet het bij je reservering, dan houden we er rekening mee.</p>
    </div>
  </div>
  <p class="menukaart__extra klein geen-print">
    <a href="#allergenen">Heb je een allergie?</a>
    ${m.pdf?.pad ? `<span><a href="${esc(m.pdf.pad)}" data-meet="menukaart_pdf" download>De papieren kaart als pdf</a> (${esc(m.pdf.versie)}, ${esc(m.pdf.grootte)})</span>` : ''}
    <button class="linkknop alleen-js menukaart__print" type="button" data-print>Deze kaart printen</button>
  </p>

  <h2 class="sr-only">Uitleg van de tekens</h2>
  <dl class="legenda">
    <div><dt>${icoon('hart', 'merk-hart')}<span class="sr-only">Hartje</span></dt><dd>Favoriet van het huis</dd></div>
    <div><dt>${icoon('pin', 'merk-pin')}<span class="sr-only">Pin</span></dt><dd>Lokaal recept</dd></div>
    <div><dt><span class="veg" aria-hidden="true">V</span><span class="sr-only">V</span></dt><dd>Vegetarisch</dd></div>
    <div><dt><span class="veg" aria-hidden="true">V*</span><span class="sr-only">V met sterretje</span></dt><dd>Vegetarisch mogelijk</dd></div>
  </dl>

  ${kaarten.map((k) => html`
  <section class="menudeel" id="${k.id}" aria-labelledby="k-${k.id}">
    <header class="menudeel__kop">
      <h2 class="kaartkop" id="k-${k.id}"><span class="kaartkop__woord">${esc(k.titel)}</span>${kaartkopTijd(ctx.tijden, k.id)}</h2>
      ${BEELD[k.id] ? picture(BEELD[k.id], { klasse: 'foto foto--43 menudeel__foto geen-print', sizes: '(min-width: 64rem) 14rem, 40vw' }) : ''}
    </header>
    ${sprongen(m, k)}
    <div class="menudeel__groepen">${k.groepen.map((g) => groep(m, g, k))}</div>
  </section>`)}

  ${(m.uitgelicht?.items || []).map((u) => html`
  <section class="paneel menu-uitgelicht geen-print" id="${esc(u.id)}" aria-labelledby="u-${esc(u.id)}">
    <h2 class="paneel__titel paneel__titel--links" id="u-${esc(u.id)}">${esc(u.titel)}${u.prijs != null ? ` <span class="menu-uitgelicht__prijs">${fmtEuro(u.prijs)}</span>` : ''}</h2>
    ${u.afbeelding ? picture(u.afbeelding, { klasse: 'foto foto--45 menu-uitgelicht__foto', sizes: '(min-width: 40rem) 13rem, 60vw' }) : ''}
    <p class="menu-uitgelicht__tekst">${esc(u.tekst)}</p>
  </section>`)}

  <section class="menu-onder" aria-label="Goed om te weten">
    <div class="kader" id="allergenen">
      <h2 class="kader__kop">Allergenen</h2>
      <p>${esc(m.allergenen.melding)}</p>
      <p>Heb je een allergie of dieetwens? Bel ons vooraf op ${tel} of zet het bij je reservering, dan houden we er rekening mee. Ben je er al? Vraag het een van onze collega’s, dan vertellen we je precies wat erin zit.</p>
    </div>
    <p>Met 10 personen of meer? Bekijk de <a href="/groepen/">mogelijkheden voor groepen</a>.</p>
  </section>

  <div class="menukaart__cta geen-print">
    <p class="kop kop-3">Zin gekregen?</p>
    <div class="knoppen">${reserveerKnop(ctx, { bron: 'menukaart' })}<a class="knop knop--rand" href="/bierkaart/">Bekijk de bierkaart</a></div>
  </div>
</div>`;

  return pagina(ctx, {
    pad: '/menukaart/',
    titel: 'Menukaart: lunchen en dineren in Kerkrade',
    omschrijving: 'Menukaart van Dé Wieëtsjaf in Kerkrade: lunchplankje, Limburgs zuurvlees, Wieëtsjaf burger, diner, borrelhapjes, kids en desserts. Met prijzen.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel), menuJsonLd(ctx)],
    modules: ['menukaart'],
    ogBeeld: '/assets/og/og-menukaart.jpg',
    bodyKlasse: 'pagina-menukaart',
  });
}
