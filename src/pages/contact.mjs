import { esc, html, picture, icoon } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { tijdenTabel, feestdagen, kaartTijd, keukenSamenvatting, keukenLatereDag } from '../templates/componenten.mjs';
import { restaurantJsonLd } from '../templates/seo.mjs';

export default function contact(ctx) {
  const kruimel = [{ label: 'Contact', href: '/contact/' }];
  const s = ctx.site;
  const feest = feestdagen(ctx, { id: 'feestdagen', zone: 'contact-feestdagen', gewoon: '#openingstijden' });
  const eten = [['lunch', 'lunch'], ['diner', 'diner']].filter(([id]) => ctx.tijden.kaarten[id]).map(([id, naam]) => `${naam} ${kaartTijd(ctx.tijden, id)}`).join(', ').replace(/^./, (c) => c.toUpperCase());
  const inhoud = html`
${paginakop(ctx, { titel: 'Contact & openingstijden', lead: 'Je vindt ons midden in Kerkrade, aan de Markt. Bel, mail of kom gewoon langs.', kruimel })}

${feest}
<section class="sectie contact">
  <div class="container contact__raster">
    <div class="contact__blok stapel" id="openingstijden">
      <h2 class="kop-3">Openingstijden</h2>
      <p class="status" data-status="zaak" hidden></p>
      ${tijdenTabel(ctx.tijden, 'zaak')}
      <p><strong>${keukenSamenvatting(ctx.tijden)}</strong>${keukenLatereDag(ctx.tijden) ? `, ${keukenLatereDag(ctx.tijden)}` : ''}.${eten ? ` ${eten}.` : ''}</p>
    </div>
    <div class="contact__blok stapel">
      <h2 class="kop-3">Adres</h2>
      <address class="contact__adres">${esc(s.adres.straat)}<br>${esc(s.adres.postcode)} ${esc(s.adres.plaats)}</address>
      <div class="knoppen"><a class="knop" href="${esc(s.routeUrl)}" rel="noopener">${icoon('route')}Route plannen</a></div>
      <p class="klein">De zaak en de zaal zijn bereikbaar met een rolstoel. De Kluis in de kelder niet: daar kom je alleen met de trap.</p>
      <h2 class="kop-3 contact__kop2">Bellen of mailen</h2>
      <p class="contact__groot"><a class="titellink" href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a></p>
      <p class="contact__groot contact__groot--mail"><a class="titellink" href="mailto:${esc(s.email)}">${esc(s.email)}</a></p>
      <p class="klein">Een tafel reserveer je het snelst <a href="/reserveren/">online</a>. Met een groep? <a href="/groepen/">Bekijk de mogelijkheden</a>.</p>
    </div>
    ${picture('gondel-04', { klasse: 'foto foto--45 contact__foto', sizes: '(min-width: 64rem) 24rem, 92vw', alt: 'De gevel van Dé Wieëtsjaf aan de Markt in Kerkrade, ’s avonds met de verlichte naam boven de deur' })}
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/contact/',
    titel: 'Contact, openingstijden en route',
    omschrijving: `Dé Wieëtsjaf, ${s.adres.straat}, ${s.adres.postcode} ${s.adres.plaats}. Telefoon ${s.telefoon.weergave}. Bekijk de openingstijden van de zaak en de keuken en plan je route.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel), restaurantJsonLd(ctx)],
    bodyKlasse: 'pagina-contact',
  });
}
