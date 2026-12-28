import { esc, html, tijdMetPunt } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop, eigenReservering } from '../templates/layout.mjs';
import { agendaRij, evenementJsonLd, isUitverkocht, uitverkochtLabel } from '../templates/componenten.mjs';
import { fotoLink } from '../templates/fotos.mjs';
import { dagUitverkocht } from '../../js/lib/agenda-regels.js';

// High Wine: terugkerend arrangement op vaste data. De edities zelf staan in data/agenda.json met "reeks": "high-wine".
// Vijf wijnen met vijf gerechtjes, onder leiding van de sommeliers: flyer 'High Wines 2027' (12-12-2026).
// Bekend uit de oude site: Autumn High Wine (28-29 nov. 2026: 5 wijnen, elk met een bijpassend gerechtje, vol = vol),
// After Summer High Wine, High Wine Sommeliers Edition (o.a. met een champagnemasterclass).
// Prijs en vaste opzet per editie zijn niet bekend: die staan pas op de site als ze in agenda.json staan.
const EERDERE = ['Autumn High Wine', 'After Summer High Wine', 'High Wine Sommeliers Edition'];

export default function highWine(ctx) {
  const kruimel = [{ label: 'Arrangementen', href: '/arrangementen/' }, { label: 'High Wine', href: '/high-wine/' }];
  const s = ctx.site;
  const edities = ctx.agenda.evenementen
    .filter((e) => e.reeks === 'high-wine' && (e.eindOnbekend ? e.start : (e.eind || e.start)).slice(0, 10) >= ctx.vandaag)
    .sort((a, b) => a.start.localeCompare(b.start));
  const volgende = edities[0];
  const diensten = volgende?.reserveren?.diensten || [{ label: 'Reserveer', service: volgende?.reserveren?.guestplanService }];

  const inhoud = html`
${paginakop(ctx, {
    titel: 'High Wine',
    lead: 'Een middag of avond aan tafel met 5\u00a0wijnen, en bij elke wijn een gerechtje uit onze keuken. Op vaste data, met reserveren vooraf.',
    kruimel,
    beeld: 'gerecht-salade',
  })}

<section class="sectie sectie--compact donker highwine-data" aria-labelledby="data-titel" data-meetzone="high-wine">
  <div class="container">
    <h2 id="data-titel">Volgende editie${volgende ? `: <span class="accent streep">${esc(volgende.titel)}</span>` : ''}</h2>
    ${volgende ? html`
    <article class="hw-editie" data-eind="${esc((volgende.eind || volgende.start).slice(0, 10))}">
      <div class="hw-editie__tekst stapel">
        <p class="hw-editie__datum">${esc(tijdMetPunt(volgende.datumTekst))}${volgende.prijs && !volgende.feiten?.some(([k]) => k === 'Prijs') ? ` · ${esc(volgende.prijs)}` : ''}</p>
        <p class="lead">${esc(volgende.omschrijving)}</p>
        <div class="knoppen reserveerplek" id="reserveren">${isUitverkocht(volgende) ? uitverkochtLabel() : diensten.map((d, i) => d.uitverkocht ? uitverkochtLabel(dagUitverkocht({ label: d.label })) : reserveerKnop(ctx, { tekst: d.label, klasse: i ? 'knop knop--rand' : 'knop', service: d.service, bron: `high-wine-${i}` })).join('')}</div>
        ${isUitverkocht(volgende) ? '' : `<p class="klein">Annuleer je tot ${s.reserveren.highWineGratisTot} dagen van tevoren, dan krijg je je aanbetaling terug. Daarna helaas niet meer.</p>`}
      </div>
      ${volgende.feiten ? `<dl class="feiten">${volgende.feiten.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
    </article>
    ${edities.length > 1 ? html`<h3 class="kop-3" style="margin-top:var(--s-8)">Daarna</h3><ol class="agenda agenda--donker" data-agenda>${edities.slice(1).map((e) => agendaRij(ctx, e, { kop: 'h4' }))}</ol>` : ''}` : html`
    <div class="highwine-data__leeg stapel">
      <p class="lead">De volgende High Wine staat nog niet in de agenda. Zodra de datum bekend is, staat hij hier en in de <a href="/agenda/">agenda</a>.</p>
      <p>Wil je het als eerste weten? Volg ons op <a href="${esc(s.social.instagram)}" rel="noopener">Instagram</a> of <a href="${esc(s.social.facebook)}" rel="noopener">Facebook</a>, of vraag ernaar via <a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a>.</p>
    </div>`}
  </div>
</section>

<section class="sectie highwine" aria-labelledby="hw-titel">
  <div class="container highwine__raster">
    <div class="proza stapel">
      <h2 id="hw-titel">Zo gaat een High Wine</h2>
      <p class="lead">Je schuift aan met je eigen gezelschap. Onder leiding van onze sommeliers proef je de wijnen één voor één, met steeds het gerechtje dat erbij hoort.</p>
      <p>Elke editie heeft een eigen thema en een eigen selectie wijnen. Eerdere edities waren onder meer de ${EERDERE.map((x) => `<em>${esc(x)}</em>`).join(', ').replace(/, ([^,]*)$/, ' en $1')}.</p>
    </div>
    <div class="highwine__beelden">
      ${fotoLink('wijnen', { klasse: 'foto foto--45', sizes: '(min-width: 64rem) 22rem, 80vw' })}
      ${fotoLink('highwine-flessen', { link: 'highwine__klein', klasse: 'foto foto--45', sizes: '(min-width: 64rem) 12rem, 40vw' })}
    </div>
    <div class="highwine__gewoon stapel">
      <h2 class="kop-3">Gewoon een glas wijn bij het eten?</h2>
      <p>Daarvoor hoef je niet op een High Wine te wachten. In de <a href="/walk-in-fridge/">walk-in fridge</a> liggen ${esc(s.aanbod.wijnen)} wijnen, en bij een aantal gerechten op de <a href="/menukaart/">menukaart</a> staat een wijntip. Een tafel reserveer je zoals altijd.</p>
      <div class="knoppen">${reserveerKnop(ctx, { tekst: 'Reserveer een tafel', klasse: 'knop knop--rand', bron: 'high-wine-tafel' })}</div>
    </div>
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/high-wine/',
    titel: 'High Wine in Kerkrade: wijn met gerechtjes',
    omschrijving: 'High Wine bij Dé Wieëtsjaf in Kerkrade: 5 wijnen, elk met een bijpassend gerechtje uit onze keuken. Op vaste data, reserveren is verplicht.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel), ...edities.filter((e) => e.bevestigd).map((e) => evenementJsonLd(ctx, e))],
    bodyKlasse: 'pagina-highwine',
    reserveerAnker: volgende && !isUitverkocht(volgende) ? eigenReservering(diensten, 'Reserveer de High Wine') : null,
  });
}
