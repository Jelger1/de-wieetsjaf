import { esc, html, picture, fmtDatum, datumDelen, icoon } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop, passendeTitel, passendeOmschrijving } from '../templates/layout.mjs';
import { komendeEvenementen, agendaRij, evenementJsonLd, datumBlokTekst, isUitverkocht, uitverkochtLabel } from '../templates/componenten.mjs';
import { terugkerendeData } from '../../js/modules/tijden.js';
import { nieuwsbriefBlok, nieuwsbriefAan } from '../templates/nieuwsbrief.mjs';

export default function agenda(ctx) {
  const kruimel = [{ label: 'Agenda', href: '/agenda/' }];
  const lijst = komendeEvenementen(ctx);
  const bmData = ctx.agenda.terugkerend.find((t) => t.id === 'beermonday');
  const data = terugkerendeData(bmData, ctx.vandaag, 4);
  const bm = data.length ? bmData : null;
  const inhoud = html`
${paginakop(ctx, {
    titel: 'Agenda',
    lead: 'Proeverijen, feestdagen en vaste avonden. Bij evenementen met beperkte plaatsen is reserveren verplicht; vol is vol.',
    kruimel,
  })}
<section class="sectie" aria-labelledby="komend-titel">
  <div class="container agenda-pagina">
    <h2 id="komend-titel" class="sr-only">Komende evenementen</h2>
    <ol class="agenda" data-agenda>${lijst.map((e) => agendaRij(ctx, e))}</ol>
    <p class="melding" data-agenda-leeg ${lijst.length ? 'hidden' : ''}>Er staan op dit moment geen evenementen gepland. Volg ons op <a href="${esc(ctx.site.social.instagram)}" rel="noopener">Instagram</a> of <a href="${esc(ctx.site.social.facebook)}" rel="noopener">Facebook</a> voor nieuws.</p>
  </div>
</section>
${bm ? html`
<section class="sectie donker beermonday-blok" aria-labelledby="bm-titel">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="bm-titel"><span class="accent streep">Beermonday</span></h2>
      <p class="ondertitel">Elke eerste maandag van de maand · vanaf ${bm.tijd.replace(':', '.')} uur</p>
      <p class="lead">${esc(bm.omschrijving)}</p>
      <p><a class="knop" href="/agenda/beermonday/">Meer over Beermonday</a></p>
    </div>
    <div>
      <h3 class="kop-3" style="color:var(--c-goud)">Volgende data</h3>
      <ul class="datalijst">${data.map((d) => `<li data-eind="${d}"><span>${esc(datumBlokTekst(d))}</span>${bm.brouwerijPerDatum?.[d] ? `<span>${esc(bm.brouwerijPerDatum[d])}</span>` : ''}</li>`)}</ul>
    </div>
  </div>
</section>` : ''}
${nieuwsbriefBlok(ctx, { id: 'nb-agenda', lead: `Hoor als eerste over nieuwe evenementen${ctx.beermonday ? ', proeverijen en Beermonday' : ' en proeverijen'}.` })}`;

  return pagina(ctx, {
    pad: '/agenda/',
    titel: 'Agenda & evenementen in Kerkrade',
    omschrijving: `Evenementen bij Dé Wieëtsjaf in Kerkrade: ${bm ? 'Beermonday elke eerste maandag van de maand, ' : ''}proeverijen, kerstdiner en carnavalsontbijt. Bekijk de agenda.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel), ...lijst.filter((e) => e.bevestigd).map((e) => evenementJsonLd(ctx, e))],
    bodyKlasse: 'pagina-agenda',
    modules: nieuwsbriefAan(ctx) ? ['nieuwsbrief-aanmelden'] : [],
  });
}

/**
 * Video's van eerdere Beermondays. Het voorplaatje is een gewone link naar het mp4-bestand (werkt zonder
 * JavaScript); js/modules/video.js vervangt hem bij een klik door een speler. Zo laadt er niets van de
 * video tot iemand erop klikt.
 */
function beermondayVideos(videos) {
  if (!videos?.length) return '';
  const duurTekst = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  // Maker van de video's: één regel onder het overzicht als het voor alle video's dezelfde is, anders per video
  const makerLink = (m) => (m.url
    ? `<a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.naam)}<span class="sr-only"> (opent in een nieuw tabblad)</span></a>`
    : esc(m.naam));
  const makers = new Set(videos.map((v) => v.maker?.naam ?? ''));
  const gedeeldeMaker = makers.size === 1 && videos[0].maker ? videos[0].maker : null;
  return html`
<section class="sectie--krap bm-videos" aria-labelledby="bm-videos-titel">
  <div class="container stapel">
    <h2 class="kop-3" id="bm-videos-titel">Eerdere Beermondays</h2>
    <p>Elke maand een andere brouwerij aan de bar. Kijk mee bij een paar eerdere edities.</p>
    <ul class="bm-videos__raster">
      ${videos.map((v) => {
    const p = v.datum ? datumDelen(v.datum) : null;
    const datum = p ? `${p.dag} ${p.maand} ${p.jaar}` : '';
    return html`
      <li class="video">
        <a class="video__start" href="${esc(v.bestand)}" data-video="${esc(v.id)}">
          ${picture(v.poster, { klasse: 'foto video__beeld', decoratief: true, sizes: '(min-width: 44rem) 34rem, 92vw' })}
          <span class="video__knop" aria-hidden="true">${icoon('afspelen', 'video__icoon')}</span>
          <span class="video__duur" aria-hidden="true">${duurTekst(v.duur)}</span>
          <span class="sr-only">Speel video af: <span data-video-naam>${esc(v.titel)}${datum ? `, ${datum}` : ''}</span> (${v.duur} seconden${v.ondertiteld ? ', met ondertitels' : ''})</span>
        </a>
        <p class="video__bijschrift"><strong>${esc(v.titel)}</strong>${datum ? ` · ${datum}` : ''}${!gedeeldeMaker && v.maker ? ` · video: ${makerLink(v.maker)}` : ''}</p>
      </li>`;
  })}
    </ul>
    ${gedeeldeMaker ? `<p class="bm-videos__maker">Video's gemaakt door ${makerLink(gedeeldeMaker)}</p>` : ''}
  </div>
  ${spelerSjabloon()}
</section>`;
}

/** Bediening van de eigen videospeler. js/modules/video.js kloont dit sjabloon na een klik op een voorplaatje. */
function spelerSjabloon() {
  return html`
  <template id="speler-sjabloon">
    <div class="speler donker" role="group" data-staat="laden">
      <video class="speler__video" playsinline preload="auto"></video>
      <span class="speler__groot video__knop" aria-hidden="true">${icoon('afspelen', 'video__icoon')}</span>
      <span class="speler__laden" aria-hidden="true"></span>
      <div class="speler__balk">
        <button type="button" class="speler__knop" data-actie="afspelen" aria-label="Afspelen">${icoon('afspelen', 'speler__icoon speler__icoon--afspelen')}${icoon('pauzeren', 'speler__icoon speler__icoon--pauzeren')}</button>
        <input type="range" class="speler__schuif" min="0" max="0" step="any" value="0" aria-label="Positie in de video">
        <span class="speler__tijd" aria-hidden="true"><span data-tijd="nu">0:00</span><span class="speler__totaal"> / <span data-tijd="totaal">0:00</span></span></span>
        <button type="button" class="speler__knop" data-actie="geluid" aria-label="Geluid uitzetten">${icoon('geluid-aan', 'speler__icoon speler__icoon--geluid-aan')}${icoon('geluid-uit', 'speler__icoon speler__icoon--geluid-uit')}</button>
        <button type="button" class="speler__knop" data-actie="scherm" aria-label="Volledig scherm">${icoon('volledig-scherm', 'speler__icoon speler__icoon--scherm-aan')}${icoon('volledig-scherm-uit', 'speler__icoon speler__icoon--scherm-uit')}</button>
      </div>
    </div>
  </template>`;
}

/** Detailpagina's: één per evenement, plus Beermonday. */
export function paginas(ctx) {
  const uit = [];
  const bm = ctx.agenda.terugkerend.find((t) => t.id === 'beermonday');
  const bmData = terugkerendeData(bm, ctx.vandaag, 6);
  if (bm && bmData.length) {
    const kruimel = [{ label: 'Agenda', href: '/agenda/' }, { label: 'Beermonday', href: '/agenda/beermonday/' }];
    const [eerste, ...daarna] = bmData;
    const d = datumDelen(eerste);
    const tijd = bm.tijd.replace(':', '.');
    const volgende = { id: bm.id, soort: 'terugkerend', titel: bm.titel, start: `${eerste}T${bm.tijd}`, omschrijving: bm.omschrijving, kort: bm.kort, link: '/agenda/beermonday/', gratis: bm.gratis };
    uit.push({
      pad: '/agenda/beermonday/',
      html: pagina(ctx, {
        pad: '/agenda/beermonday/',
        actief: '/agenda/',
        titel: 'Beermonday: speciaalbier proeven in Kerkrade',
        modules: bm.videos?.length ? ['video'] : [],
        omschrijving: `Beermonday bij Dé Wieëtsjaf in Kerkrade: elke eerste maandag van de maand komt er een brouwerij langs. Vrije inloop vanaf ${tijd} uur, met 2 proefglazen.`,
        jsonld: [kruimelJsonLd(ctx, kruimel), ...(bm.bevestigd ? [evenementJsonLd(ctx, volgende)] : [])],
        inhoud: html`
${paginakop(ctx, { titel: 'Beermonday', lead: `Elke eerste maandag van de maand, vanaf ${tijd} uur. Een brouwerij komt langs en vertelt over haar bieren, en jij proeft mee.`, kruimel })}
<section class="sectie bm-volgende" aria-labelledby="bm-volgende-titel" data-meetzone="beermonday">
  <div class="container bm-volgende__raster">
    <div class="bm-volgende__blok donker" data-terugkerend="beermonday" data-eind="${eerste}">
      <h2 class="ondertitel" id="bm-volgende-titel">Eerstvolgende Beermonday</h2>
      <p class="bm-volgende__datum"><span data-bm="weekdag">${d.weekdag}</span> <span class="bm-volgende__dag" data-bm="dag">${d.dag}</span> <span data-bm="maandlang">${d.maand}</span></p>
      <p class="bm-volgende__tijd">Vanaf ${tijd} uur · vrije inloop${bm.gratis ? ' · gratis proefglazen' : ''}</p>
      <p class="bm-volgende__brouwerij"><span class="sr-only">Brouwerij: </span><span data-bm="brouwerijnaam">${esc(bm.brouwerijPerDatum?.[eerste] || 'Brouwerij volgt')}</span></p>
    </div>
    <div class="proza stapel">
      <dl class="feiten">
        <div><dt>Wanneer</dt><dd>Elke eerste maandag van de maand, vanaf ${tijd} uur</dd></div>
        <div><dt>Aanmelden</dt><dd>Hoeft niet: het is vrije inloop</dd></div>
        <div><dt>Je krijgt</dt><dd>2 proefglazen${bm.gratis ? ', gratis' : ''}</dd></div>
        <div><dt>Brouwerij</dt><dd>Elke maand een andere. Welke, maken we vooraf bekend op <a href="${esc(ctx.site.social.instagram)}" rel="noopener">Instagram</a> en <a href="${esc(ctx.site.social.facebook)}" rel="noopener">Facebook</a></dd></div>
        <div><dt>Waar</dt><dd>${esc(ctx.site.naam)}, ${esc(ctx.site.adres.straat)}, ${esc(ctx.site.adres.plaats)}</dd></div>
      </dl>
      ${daarna.length ? html`<h2 class="kop-3">Daarna</h2>
      <ul class="datalijst datalijst--licht" data-terugkerend-lijst="beermonday">${daarna.map((x) => `<li data-datum="${x}"><span data-bm="datum">${esc(fmtDatum(x))}</span><span data-bm="brouwerijnaam">${esc(bm.brouwerijPerDatum?.[x] || '')}</span></li>`)}</ul>` : ''}
      <p class="klein">Wijkt een datum af, bijvoorbeeld door een feestdag, dan zie je dat hier. Geniet, maar drink met mate. NIX18.</p>
    </div>
  </div>
</section>
${beermondayVideos(bm.videos)}
<section class="sectie--krap bm-meer">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 class="kop-3">Op andere dagen</h2>
      <p>Ook zonder Beermonday proef je bij ons elke dag speciaalbier. Aan de bar zitten ${ctx.site.aanbod.tappunten} tappunten en in de <a href="/walk-in-fridge/">walk-in fridge</a> liggen ${esc(ctx.site.aanbod.bieren)} bieren.</p>
      <p><a class="tekstlink" href="/bierkaart/">Bekijk de bierkaart</a></p>
    </div>
    ${picture('team-tap', { klasse: 'foto foto--43', sizes: '(min-width: 56rem) 24rem, 90vw' })}
  </div>
</section>`,
      }),
    });
  }
  for (const e of ctx.agenda.evenementen) {
    const eind = (e.eindOnbekend ? e.start : (e.eind || e.start)).slice(0, 10);
    const voorbij = eind < ctx.vandaag;
    if (voorbij) continue; // voorbije evenementen worden niet meer gebouwd (oude URL's: zie redirects)
    const kruimel = [{ label: 'Agenda', href: '/agenda/' }, { label: e.titel, href: `/agenda/${e.id}/` }];
    const uitverkocht = isUitverkocht(e);
    uit.push({
      pad: `/agenda/${e.id}/`,
      html: pagina(ctx, {
        pad: `/agenda/${e.id}/`,
        actief: '/agenda/',
        titel: passendeTitel(e.titel, datumBlokTekst(e.start)),
        omschrijving: passendeOmschrijving(`${e.kort} ${ctx.site.naam}, ${ctx.site.adres.straat}, Kerkrade.`, e.kort),
        jsonld: [kruimelJsonLd(ctx, kruimel), ...(e.bevestigd ? [evenementJsonLd(ctx, e)] : [])],
        ogType: 'article',
        inhoud: html`
${paginakop(ctx, { titel: esc(e.titel), lead: esc(e.datumTekst || fmtDatum(e.start)), kruimel })}
<section class="sectie">
  <div class="container raster-7-5">
    <div class="proza stapel">
      <p class="lead">${esc(e.omschrijving)}</p>
      <dl class="feiten">
        ${e.feiten ? e.feiten.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('') : html`
        <div><dt>Wanneer</dt><dd>${esc(e.datumTekst || fmtDatum(e.start))}</dd></div>
        ${e.prijs ? `<div><dt>Prijs</dt><dd>${esc(e.prijs)}</dd></div>` : ''}
        <div><dt>Reserveren</dt><dd>${uitverkocht ? 'Uitverkocht' : e.reserveren?.verplicht ? 'Verplicht. Vol is vol.' : 'Aanbevolen'}</dd></div>`}
        <div><dt>Waar</dt><dd>${esc(ctx.site.naam)}, ${esc(ctx.site.adres.straat)}, ${esc(ctx.site.adres.plaats)}</dd></div>
      </dl>
      ${e.reeks === 'high-wine' ? '<p class="klein">Meer over de opzet: <a href="/high-wine/">High Wine bij Dé Wieëtsjaf</a>.</p>' : ''}
      ${uitverkocht ? `<p class="uitverkocht-melding">${uitverkochtLabel()} Alle plaatsen zijn vergeven.</p>` : ''}
      <div class="knoppen">
        ${uitverkocht ? '<a class="knop" href="/agenda/">Bekijk de agenda</a>' : (e.reserveren?.diensten || [{ label: 'Reserveer', service: e.reserveren?.guestplanService }]).map((d, i) => d.uitverkocht ? uitverkochtLabel(`${d.label.replace(/^Reserveer\s*/i, '') || d.kort}: uitverkocht`) : reserveerKnop(ctx, { tekst: d.label, klasse: i ? 'knop knop--rand' : 'knop', service: d.service, bron: `evenement-${e.id}-${i}` })).join('')}
        ${ctx.linkBestaat(e.link) ? `<a class="knop knop--rand" href="${esc(e.link)}">Bekijk het menu</a>` : ''}
        ${uitverkocht ? '' : `<a class="knop knop--rand" href="tel:${ctx.site.telefoon.e164}">Of bel ${esc(ctx.site.telefoon.weergave)}</a>`}
      </div>
    </div>
    ${e.afbeelding ? picture(e.afbeelding, { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 24rem, 90vw' }) : ''}
  </div>
</section>`,
      }),
    });
  }
  return uit;
}
