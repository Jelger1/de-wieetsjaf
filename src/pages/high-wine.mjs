import { esc, html, picture } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop } from '../templates/layout.mjs';
import { agendaRij, evenementJsonLd, isUitverkocht, uitverkochtLabel } from '../templates/componenten.mjs';

// High Wine: terugkerend arrangement op vaste data. De edities zelf staan in data/agenda.json met "reeks": "high-wine".
// Bekend uit de oude site: Autumn High Wine (28-29 nov. 2026: 5 wijnen, elk met een bijpassend gerechtje, vol = vol),
// After Summer High Wine, High Wine Sommeliers Edition (o.a. met een champagnemasterclass).
// Prijs en vaste opzet per editie zijn niet bekend: die staan pas op de site als ze in agenda.json staan.
const EERDERE = ['Autumn High Wine', 'After Summer High Wine', 'High Wine Sommeliers Edition'];

export default function highWine(ctx) {
  const kruimel = [{ label: 'High Wine', href: '/high-wine/' }];
  const s = ctx.site;
  const edities = ctx.agenda.evenementen
    .filter((e) => e.reeks === 'high-wine' && (e.eindOnbekend ? e.start : (e.eind || e.start)).slice(0, 10) >= ctx.vandaag)
    .sort((a, b) => a.start.localeCompare(b.start));
  const volgende = edities[0];

  const inhoud = html`
${paginakop(ctx, {
    titel: 'High Wine',
    lead: 'Een middag of avond aan tafel met een reeks wijnen, en bij elke wijn een gerechtje uit onze keuken. Op vaste data, met reserveren vooraf.',
    kruimel,
  })}

<section class="sectie highwine" aria-labelledby="hw-titel">
  <div class="container highwine__raster">
    <div class="proza stapel">
      <h2 id="hw-titel">Zo gaat een High Wine</h2>
      <p class="lead">Je schuift aan met je eigen gezelschap. Wij schenken de wijnen één voor één en de keuken maakt er telkens een klein gerecht bij. Bij de laatste editie, de Autumn High Wine van november 2026, waren dat vijf wijnen met elk een bijpassend gerechtje.</p>
      <p>Elke editie heeft een eigen thema en een eigen selectie wijnen. Eerdere edities waren onder meer de ${EERDERE.map((x) => `<em>${esc(x)}</em>`).join(', ').replace(/, ([^,]*)$/, ' en $1')}.</p>
      <dl class="feiten">
        <div><dt>Wanneer</dt><dd>Op vaste data, zie hieronder</dd></div>
        <div><dt>Reserveren</dt><dd>Verplicht, het aantal plaatsen is beperkt. Vol is vol</dd></div>
        <div><dt>Allergieën</dt><dd>Geef ze door bij je reservering</dd></div>
        <div><dt>Waar</dt><dd>${esc(s.naam)}, ${esc(s.adres.straat)}, ${esc(s.adres.plaats)}</dd></div>
      </dl>
    </div>
    <div class="highwine__beelden">
      ${picture('wijn-gerechtjes', { klasse: 'foto foto--45 highwine__groot', sizes: '(min-width: 64rem) 22rem, 80vw' })}
      ${picture('highwine-flessen', { klasse: 'foto foto--45 highwine__klein', sizes: '(min-width: 64rem) 12rem, 40vw' })}
    </div>
  </div>
</section>

<section class="sectie sectie--compact donker highwine-data" aria-labelledby="data-titel" data-meetzone="high-wine">
  <div class="container">
    <h2 id="data-titel">Volgende <span class="accent streep">editie</span></h2>
    ${volgende ? html`
    <article class="hw-editie" data-eind="${esc((volgende.eind || volgende.start).slice(0, 10))}">
      <div class="hw-editie__tekst stapel">
        <h3 class="hw-editie__titel">${esc(volgende.titel)}${volgende.ondertitel ? ` <span class="ondertitel">${esc(volgende.ondertitel)}</span>` : ''}</h3>
        <p class="hw-editie__datum">${esc(volgende.datumTekst)}${volgende.prijs ? ` · ${esc(volgende.prijs)}` : ''}</p>
        <p class="lead">${esc(volgende.omschrijving)}</p>
        <div class="knoppen">${isUitverkocht(volgende) ? uitverkochtLabel() : (volgende.reserveren?.diensten || [{ label: 'Reserveer', service: volgende.reserveren?.guestplanService }]).map((d, i) => d.uitverkocht ? uitverkochtLabel(`${d.label.replace(/^Reserveer\s*/i, '') || d.kort}: uitverkocht`) : reserveerKnop(ctx, { tekst: d.label, klasse: i ? 'knop knop--rand' : 'knop', service: d.service, bron: `high-wine-${i}` })).join('')}</div>
      </div>
      ${volgende.feiten ? `<dl class="feiten">${volgende.feiten.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
    </article>
    ${edities.length > 1 ? html`<h3 class="kop-3" style="margin-top:var(--s-8)">Daarna</h3><ol class="agenda agenda--donker" data-agenda>${edities.slice(1).map((e) => agendaRij(ctx, e))}</ol>` : ''}` : html`
    <div class="highwine-data__leeg stapel">
      <p class="lead">De volgende High Wine staat nog niet in de agenda. Zodra de datum bekend is, staat hij hier en in de <a href="/agenda/">agenda</a>.</p>
      <p>Wil je het als eerste weten? Volg ons op <a href="${esc(s.social.instagram)}" rel="noopener">Instagram</a> of <a href="${esc(s.social.facebook)}" rel="noopener">Facebook</a>, of vraag ernaar via <a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a>.</p>
    </div>`}
  </div>
</section>

<section class="sectie highwine-gewoon">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 class="kop-3">Gewoon een glas wijn bij het eten?</h2>
      <p>Daarvoor hoef je niet op een High Wine te wachten. In de <a href="/walk-in-fridge/">walk-in fridge</a> liggen ${esc(s.aanbod.wijnen)} wijnen, en bij een aantal gerechten op de <a href="/menukaart/">menukaart</a> staat een wijntip. Een tafel reserveer je zoals altijd.</p>
      <div class="knoppen">${reserveerKnop(ctx, { tekst: 'Reserveer een tafel', klasse: 'knop knop--rand', bron: 'high-wine-tafel' })}</div>
    </div>
    ${picture('wijn-flessen', { klasse: 'foto foto--43', sizes: '(min-width: 56rem) 24rem, 90vw' })}
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/high-wine/',
    titel: 'High Wine in Kerkrade: wijnen met bijpassende gerechtjes',
    omschrijving: 'High Wine bij Dé Wieëtsjaf in Kerkrade: een reeks wijnen, elk met een bijpassend gerechtje uit onze keuken. Op vaste data, reserveren is verplicht.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel), ...edities.filter((e) => e.bevestigd).map((e) => evenementJsonLd(ctx, e))],
    bodyKlasse: 'pagina-highwine',
  });
}
