import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';
import { tijdenTabel, feestdagen, kaartTijd, kaartLatereDag, keukenSamenvatting, keukenLatereDag } from '../templates/componenten.mjs';
import { restaurantJsonLd } from '../templates/seo.mjs';
import { fotoLink } from '../templates/fotos.mjs';

export default function contact(ctx) {
  const kruimel = [{ label: 'Contact', href: '/contact/' }];
  const s = ctx.site;
  const feest = feestdagen(ctx, { id: 'feestdagen', zone: 'contact-feestdagen', gewoon: '#openingstijden' });
  const later = kaartLatereDag(ctx.tijden, 'lunch');
  const eten = [['lunch', 'Lunch', later], ['diner', 'Diner']].filter(([id]) => ctx.tijden.kaarten[id]).map(([id, naam, extra]) => ` ${naam} ${kaartTijd(ctx.tijden, id)}${extra ? `, ${extra}` : ''}.`).join('');
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Contact & openingstijden',
    lead: 'Je vindt ons midden in Kerkrade, aan de Markt. Een tafel reserveer je het snelst <a href="/reserveren/">online</a>.',
    kruimel,
    extra: `<dl class="contact__direct">
      <div><dt>Adres</dt><dd><address>${esc(s.adres.straat)}, <span>${esc(s.adres.postcode)} ${esc(s.adres.plaats)}</span></address> <a href="${esc(s.routeUrl)}" rel="noopener">Route plannen</a></dd></div>
      <div><dt>Bellen</dt><dd><a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a></dd></div>
      <div><dt>Mailen</dt><dd><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></dd></div>
    </dl>`,
  })}

${feest}
<section class="sectie contact">
  <div class="container contact__raster">
    <div class="contact__blok stapel" id="openingstijden">
      <h2 class="kop-3">Openingstijden</h2>
      <p class="status" data-status="zaak" hidden></p>
      ${tijdenTabel(ctx.tijden, 'zaak')}
      <p><strong>${keukenSamenvatting(ctx.tijden)}</strong>${!later && keukenLatereDag(ctx.tijden) ? `, ${keukenLatereDag(ctx.tijden)}` : ''}.${eten}</p>
    </div>
    <div class="contact__blok stapel" id="parkeren">
      <h2 class="kop-3">Parkeren en bereikbaarheid</h2>
      <p><strong>Auto:</strong> parkeren kan op het Kerkplein, 2 minuten lopen. Van maandag tot en met zaterdag betaal je tussen 9.00 en 19.00 uur. Het eerste uur is gratis. ’s Avonds na 19.00 uur en op zondag parkeer je gratis. <a href="${esc(s.parkeren.url)}" rel="noopener">Tarieven en andere parkeerplaatsen</a></p>
      <p><strong>Bus en trein:</strong> busstation Oranjeplein is ongeveer 6 minuten lopen, station Kerkrade Centrum ongeveer 9 minuten.</p>
      <p><strong>Rolstoel:</strong> de zaak en de zaal zijn bereikbaar met een rolstoel. De Kluis in de kelder niet, daar kom je alleen met de trap.</p>
    </div>
    ${fotoLink('gondel-04', { link: 'contact__foto', klasse: 'foto foto--45', sizes: '(min-width: 64rem) 24rem, 92vw', alt: 'De gevel van Dé Wieëtsjaf aan de Markt in Kerkrade, ’s avonds met de verlichte naam boven de deur' })}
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
