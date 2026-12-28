import { esc, html, picture, icoon } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop } from '../templates/layout.mjs';
import { metInhoud, menudeel, kaartwissel } from '../templates/kaart.mjs';
import { menuJsonLd } from '../templates/seo.mjs';

const BEELD = { warm: 'koffie-gebak', wijn: 'cuvee', cocktails: 'cocktails' };

export default function drankenkaart(ctx) {
  const m = ctx.dranken;
  const kaarten = metInhoud(m);
  const kruimel = [{ label: 'Drankenkaart', href: '/drankenkaart/' }];
  const tel = `<a href="tel:${ctx.site.telefoon.e164}">${esc(ctx.site.telefoon.weergave)}</a>`;
  // Uitleg bij een drankje dat niet iedereen kent, met foto. Staat het drankje niet op de kaart, dan ook geen uitleg.
  const uitleg = (k) => (m.uitleg || []).filter((u) => u.bij === k.id && k.groepen.some((g) => g.items.some((i) => i.naam.toLowerCase().includes(u.zoek)))).map((u) => html`
    <div class="paneel menu-uitgelicht geen-print" id="${esc(u.id)}">
      <h3 class="paneel__titel paneel__titel--links">${esc(u.titel)}</h3>
      ${picture(u.afbeelding, { klasse: 'foto foto--45 menu-uitgelicht__foto', sizes: '(min-width: 40rem) 13rem, 60vw' })}
      <p class="menu-uitgelicht__tekst">${esc(u.tekst)}</p>
    </div>`).join('');
  const ONDER = {
    winter: uitleg,
    bier: () => `<p class="menudeel__onder">Benieuwd wat er nu nog meer op de tap en in de fridge staat? Kijk op de <a href="/bierkaart/">bierkaart</a>.</p>`,
  };

  const inhoud = html`
${paginakop(ctx, {
    titel: 'Drankenkaart',
    lead: `Koffie, fris, wijn en cocktails. ${esc(ctx.menu.prijsnotitie)}`,
    kruimel,
    extra: kaartwissel('/drankenkaart/'),
  })}

<nav class="menunav" aria-label="Onderdelen van de drankenkaart">
  <div class="container menunav__rij">
    <ul class="menunav__lijst">${kaarten.map((k) => `<li><a href="#${k.id}">${esc(k.titel)}</a></li>`)}</ul>
    ${reserveerKnop(ctx, { klasse: 'knop menunav__reserveer', bron: 'drankenkaart-balk' })}
  </div>
</nav>

<div class="container menukaart">
  <div class="menukaart__gereedschap alleen-js" data-menugereedschap data-een="drankje" data-meer="drankjes">
    <div class="veld">
      <label for="menuzoek">Zoek een drankje</label>
      <div class="zoekveld">${icoon('zoek')}<input class="invoer" id="menuzoek" type="search" autocomplete="off" placeholder="Bijv. mojito of thee" data-menuzoek></div>
    </div>
    <div class="menukaart__uitkomst" aria-live="polite">
      <p class="klein" data-menuteller></p>
      <p class="menukaart__leeg" data-menuleeg hidden><span data-menuleeg-tekst>Geen drankjes gevonden. Probeer een ander woord.</span> Zoek je een bier? Kijk op de <a href="/bierkaart/">bierkaart</a>.</p>
      <p data-menumelding="allergie" hidden><strong>Allergie of dieet?</strong> Dit zoekvak kijkt alleen naar de woorden op de kaart, niet naar allergenen. Vraag het ons of bel ${tel}.</p>
    </div>
  </div>
  <div class="menukaart__extra klein">
    <p class="legenda-regel">${icoon('hart', 'merk-hart')} Favoriet van het huis</p>
    <button class="linkknop alleen-js menukaart__print geen-print" type="button" data-print>Deze kaart printen</button>
  </div>

  ${kaarten.map((k) => menudeel(ctx, m, k, { beeld: BEELD[k.id], onder: ONDER[k.id]?.(k) || '' }))}

  <section class="menu-onder" aria-label="Goed om te weten">
    <p>Heb je een allergie? Zeg het bij je bestelling of bel ons op ${tel}. We vertellen je wat erin zit.</p>
    <p class="klein nix"><img src="/assets/brand/nix18-grijs.svg" alt="NIX18" width="88" height="24"> <span>We schenken geen alcohol aan jongeren onder de 18 jaar.</span></p>
  </section>

  <div class="menukaart__cta geen-print">
    <p class="kop kop-3">Tot zo aan de bar?</p>
    <div class="knoppen">${reserveerKnop(ctx, { bron: 'drankenkaart' })}<a class="knop knop--rand" href="/menukaart/">Bekijk de menukaart</a></div>
  </div>
</div>`;

  return pagina(ctx, {
    pad: '/drankenkaart/',
    titel: 'Drankenkaart: wijn, cocktails en koffie in Kerkrade',
    omschrijving: 'Drankenkaart van Dé Wieëtsjaf in Kerkrade: koffie en thee, frisdranken, wijn per glas en per fles, cocktails en mocktails. Met prijzen.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel), menuJsonLd(ctx, { menu: m, naam: 'Drankenkaart', pad: '/drankenkaart/' })],
    modules: ['menukaart'],
    ogBeeld: '/assets/og/og-menukaart.jpg',
    bodyKlasse: 'pagina-menukaart pagina-drankenkaart',
  });
}
