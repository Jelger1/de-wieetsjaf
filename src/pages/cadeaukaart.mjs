import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { fotoLink } from '../templates/fotos.mjs';

export default function cadeaukaart(ctx) {
  const kruimel = [{ label: 'Cadeaukaart', href: '/cadeaukaart/' }];
  const s = ctx.site;
  const c = s.cadeaukaart;
  const inhoud = html`
${paginakop(ctx, { titel: 'Cadeaukaart', lead: 'Geef een cadeaukaart van Dé Wieëtsjaf: voor een lunch, een diner of een speciaalbier uit de walk-in fridge.', kruimel })}
<section class="sectie">
  <div class="container raster-7-5">
    <div class="stapel">
      ${c.shopUrl ? `<p><a class="knop" href="${esc(c.shopUrl)}" rel="noopener">Bestel een cadeaukaart</a></p>` : `<p class="lead">Een cadeaukaart koop je bij ons in de zaak, tijdens onze <a href="/contact/#openingstijden">openingstijden</a>. Online kopen kan niet.</p>
      <p>Vragen? Bel <a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a> of mail naar <a href="mailto:${esc(s.email)}?subject=${encodeURIComponent('Cadeaukaart')}">${esc(s.email)}</a>.</p>`}
      <div class="kader">
        <p class="kader__kop">Saldo en betalen</p>
        <p>Benieuwd hoeveel er nog op je cadeaukaart staat? Dat zie je op de site van onze kaartleverancier. Betalen met je kaart? Vertel het ons vóór het afrekenen.</p>
        <p style="margin-top:var(--s-3)"><a class="knop knop--rand" href="${esc(c.saldoUrl)}" rel="noopener">Saldo checken</a></p>
      </div>
      <div class="kader">
        <p class="kader__kop">Of geef bier cadeau</p>
        <p>Kies drie flesjes uit de <a href="/walk-in-fridge/">walk-in fridge</a>. Daar hebben we een leuke cadeauverpakking voor, die je zo meeneemt.</p>
      </div>
      <div class="kader" id="punten">
        <p class="kader__kop">Punten sparen</p>
        <p>Ons spaarprogramma heet ${esc(s.spaarprogramma.naam)}. Je spaart punten met wat je bij ons uitgeeft. Heb je er genoeg, dan krijg je vanzelf een coupon voor korting.</p>
        <p class="knoppen" style="margin-top:var(--s-3)"><a class="knop knop--rand" href="${esc(s.spaarprogramma.inloggen)}" rel="noopener">Bekijk je punten</a><a class="knop knop--rand" href="${esc(s.spaarprogramma.aanmelden)}" rel="noopener">Word lid</a></p>
        <p class="klein" style="margin-top:var(--s-3)">Meedoen kan vanaf 18 jaar, als je in Nederland of Duitsland woont. Hier lees je de <a href="/voorwaarden/loyaltyprogramma/">voorwaarden</a>.</p>
      </div>
    </div>
    ${fotoLink('fridge-wijnkist', { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 24rem, 90vw' })}
  </div>
</section>`;
  return pagina(ctx, {
    pad: '/cadeaukaart/',
    titel: 'Cadeaukaart en saldo',
    omschrijving: 'Een cadeaukaart van Dé Wieëtsjaf koop je in de zaak, aan de Markt in Kerkrade. Check hier hoeveel er nog op je kaart staat.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
  });
}
