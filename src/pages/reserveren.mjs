import { esc, html, picture, opsomming } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop, eigenDiensten } from '../templates/layout.mjs';
import { isUitverkocht } from '../templates/componenten.mjs';
import { komendeAfwijkingen, kopAfwijkend } from '../../js/modules/tijden.js';
import { GONDEL_ID } from '../../js/lib/arrangement-regels.js';

export default function reserveren(ctx) {
  const kruimel = [{ label: 'Reserveren', href: '/reserveren/' }];
  const s = ctx.site;
  const g = ctx.integraties.reserveren.guestplan;
  const max = s.reserveren.onlineMaxPersonen;
  // Alleen wat je apart boekt. Het wildmenu bijvoorbeeld hoort bij een gewone tafel.
  const speciaal = ctx.arrangementen.filter((x) => (!x.tot || x.tot >= ctx.vandaag) && !x.uitverkocht && eigenDiensten(x).length)
    .map((x) => ({ titel: x.titel, link: `/arrangementen/${x.id}/` }));
  const highWine = ctx.agenda.evenementen.some((e) => e.reeks === 'high-wine' && e.start.slice(0, 10) >= ctx.vandaag && !isUitverkocht(e));
  if (highWine) speciaal.push({ titel: 'High Wine', link: '/high-wine/' });
  // Tot wanneer je een gondel gratis annuleert, staat in de tekst uit het beheer. Staat het er anders, dan valt de zin hier weg.
  const gondel = ctx.arrangementen.find((x) => x.id === GONDEL_ID && speciaal.some((sp) => sp.link.includes(GONDEL_ID)));
  const gratisTot = /tot (\d+) dagen van tevoren/.exec(JSON.stringify(gondel?.feiten || []))?.[1];
  // Per termijn één zin: 'Een gondel of High Wine annuleer je gratis tot 2 dagen van tevoren.'
  const perTermijn = new Map();
  for (const [wat, dagen] of [['gondel', gratisTot], ['High Wine', highWine && s.reserveren.highWineGratisTot]]) if (dagen) perTermijn.set(String(dagen), [...(perTermijn.get(String(dagen)) || []), wat]);
  const annuleren = [...perTermijn].map(([dagen, wat]) => ` Een ${wat.join(' of ')} annuleer je gratis tot ${dagen} dagen van tevoren.`).join('');
  // Zolang er feestdagen of andere afwijkende dagen aankomen: die tijden gaan voor, dus ze staan bovenaan de lijst
  const afwijkend = komendeAfwijkingen(ctx.tijden, ctx.vandaag);
  const naarTijden = (tekst) => `<a href="/contact/#feestdagen">${tekst}</a>`;
  const letOp = !afwijkend.length ? '' : `<li data-eind="${afwijkend.at(-1).eind}">${/feestdagen/.test(kopAfwijkend(afwijkend))
    ? `Kom je met de feestdagen? Kijk dan eerst bij de ${naarTijden('openingstijden met de feestdagen')}.`
    : `Binnenkort hebben we een paar dagen ${naarTijden('andere openingstijden')}.`}</li>`;
  const inhoud = html`
${paginakop(ctx, { titel: 'Reserveer een tafel', lead: 'Kies je dag, tijd en aantal personen in ons reserveringssysteem. Voor lunch, diner of een borrel.', kruimel })}

<section class="sectie reserveren">
  <div class="container raster-7-5 raster--boven">
    <div class="stapel">
      <div class="reserveren__actie">
        ${reserveerKnop(ctx, { tekst: 'Kies een dag en tijd', klasse: 'knop knop--groot', bron: 'reserveerpagina' })}
        <p>Voor 1 tot en met ${max} personen. Zijn jullie met meer? <a href="/groepen/#aanvragen">Vraag een plek aan voor je groep</a> of bel <a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a>.</p>
      </div>
      <h2 class="kop-3 reserveren__kop">Goed om te weten</h2>
      <ul class="puntenlijst">
        ${letOp}
        <li>Zonder reservering ben je ook welkom. Wil je zeker zijn van een tafel? Reserveer dan.</li>
        <li>Allergieën of dieetwensen? Zet ze bij je reservering, dan houden we er rekening mee.</li>
        <li>Verhinderd of iets wijzigen? Bel of mail ons. Een gewone tafel annuleren kan gewoon.${annuleren}</li>
        ${speciaal.length ? `<li>Een arrangement reserveer je op zijn eigen pagina: ${opsomming(speciaal.map((x) => `<a href="${x.link}">${esc(x.titel)}</a>`))}.</li>` : ''}
        <li>Liever een eigen ruimte? Bekijk <a href="/de-zaal/">de zaal</a> en <a href="/de-kluis/">De Kluis</a>.</li>
      </ul>
      <p class="klein">Reserveren loopt via Guestplan. Opent het venster niet? Ga dan naar <a href="${esc(g.directeLink)}" rel="noopener">de reserveringspagina van Guestplan</a>. In onze <a href="/privacy/">privacyverklaring</a> lees je wat er met je gegevens gebeurt.</p>
    </div>
    ${picture('interieur-zaal', { klasse: 'foto foto--43', sizes: '(min-width: 48rem) 28rem, 90vw', laden: 'eager', prioriteit: true })}
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/reserveren/',
    titel: 'Reserveren: tafel boeken in Kerkrade',
    omschrijving: 'Reserveer online een tafel bij Dé Wieëtsjaf aan de Markt in Kerkrade, voor lunch, diner of borrel. Liever bellen? 045 888 85 42.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-reserveren',
  });
}
