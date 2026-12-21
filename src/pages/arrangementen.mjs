import { esc, html, picture, icoon, fmtEuro } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop, passendeTitel } from '../templates/layout.mjs';
import { naadlogo } from '../templates/componenten.mjs';

const actueel = (ctx, a) => a.actief !== false && (!a.tot || a.tot >= ctx.vandaag);

function gangenLijst(m) {
  return html`<section class="gangen" aria-label="${esc(m.titel)}">
    <h3 class="gangen__titel">${esc(m.titel)}</h3>
    ${m.prijs != null || m.noot ? `<p class="gangen__prijs">${m.prijs != null ? `<strong>${fmtEuro(m.prijs)} p.p.</strong>` : ''}${m.prijs != null && m.noot ? ' · ' : ''}${m.noot ? esc(m.noot) : ''}</p>` : ''}
    <ol class="gangen__lijst">${m.gangen.map(([label, titel, oms]) => `<li>${label ? `<span class="gangen__label">${esc(label)}</span>` : ''}<span class="gangen__naam">${esc(titel)}</span>${oms ? `<span class="gangen__oms">${esc(oms)}</span>` : ''}</li>`)}</ol>
  </section>`;
}

/**
 * Beeld bovenaan de gondelpagina: een foto (laadt meteen, telt als grootste beeld voor de snelheid) met
 * daaroverheen een stille, rondlopende video zonder bediening (bewuste keuze: alleen een loop).
 * js/modules/held-video.js start die pas na het laden van de pagina, en niet bij 'minder beweging' of
 * databesparing: dan blijft de foto staan. De bronnen staan in data-src-webm/-mp4 (nog geen <source>), zodat
 * geen enkele browser de video ophaalt voordat het script hem start; zonder JavaScript laadt er niets van.
 */
function heldMedia(ctx, a) {
  const foto = a.held?.afbeelding || a.afbeeldingen[0];
  const fotoHtml = picture(foto, { klasse: 'held-media__foto', sizes: '(min-width: 60rem) 46vw, 100vw', laden: 'eager', prioriteit: true });
  if (!a.held?.video) return `<div class="naadblok__foto held-media">${fotoHtml}</div>`;
  const v = `/assets/video/${a.held.video}`;
  return html`<div class="naadblok__foto held-media" data-held-video>
    ${fotoHtml}
    <video class="held-media__video" muted loop playsinline preload="none" disablepictureinpicture disableremoteplayback aria-hidden="true" tabindex="-1"
      data-src-webm="${v}.webm?v=${ctx.versie}" data-src-mp4="${v}.mp4?v=${ctx.versie}"></video>
  </div>`;
}

/**
 * Gondelpagina: twee opties naast elkaar (Bites & Drinks en het Alpine Shared Menu), elk met eigen prijs,
 * tijden, aanbetaling en reserveerknoppen. De ids van de kaarten zijn ankers (#bites-drinks, #shared-menu),
 * zodat advertenties en de nieuwsbrief direct naar één optie kunnen linken. Daaronder: al gereserveerd?
 */
function gondelOpties(ctx, a) {
  const tel = `<a href="tel:${ctx.site.telefoon.e164}">${esc(ctx.site.telefoon.weergave)}</a>`;
  return html`
<section class="sectie gondel-kies" id="kiezen" aria-labelledby="gk-titel">
  <div class="container">
    <h2 id="gk-titel" class="gondel-kies__titel">Borrelen of <span class="accent streep">dineren?</span></h2>
    <p class="lead gondel-kies__lead">Bij allebei zitten jullie in je eigen verwarmde gondel en begin je met de Alpenplank. Daarna kiezen jullie zelf.</p>
    <div class="gondel-opties">
      ${a.opties.map((o) => html`
      <article class="gondel-optie${o.label ? ' gondel-optie--uitgelicht donker' : ''}" id="${esc(o.id)}" aria-labelledby="go-${esc(o.id)}">
        ${o.label ? `<p class="label gondel-optie__label">${esc(o.label)}</p>` : ''}
        <h3 id="go-${esc(o.id)}" class="gondel-optie__titel">${esc(o.titel)}</h3>
        <p class="gondel-optie__prijs">${esc(o.prijs)}</p>
        <p>${esc(o.kort)}</p>
        <ul class="gondel-optie__punten">${o.punten.map((p) => `<li>${esc(p)}</li>`)}</ul>
        <div class="gondel-optie__actie">
          <div class="knoppen">${o.diensten.map((d, i) => reserveerKnop(ctx, { tekst: d.label, klasse: i ? 'knop knop--rand' : 'knop', service: d.service, bron: `arr-${a.id}-${o.id}-${i}` }))}</div>
          ${o.noot ? `<p class="klein">${esc(o.noot)} ${tel}</p>` : ''}
        </div>
      </article>`)}
    </div>
    ${a.wisselen?.length ? html`<div class="kader gondel-wisselen"><h3 class="kader__kop">Al gereserveerd?</h3>${a.wisselen.map((t) => `<p>${esc(t)}</p>`)}</div>` : ''}
  </div>
</section>`;
}

export default function arrangementen(ctx) {
  const kruimel = [{ label: 'Arrangementen', href: '/arrangementen/' }];
  const lijst = ctx.arrangementen.filter((a) => actueel(ctx, a));
  const inhoud = html`
${paginakop(ctx, { titel: 'Arrangementen', lead: 'Speciale menu’s en uitjes, voor een korte tijd of op een feestdag. Je reserveert ze apart. Dit kun je nu boeken:', kruimel })}
<section class="sectie">
  <div class="container arr-lijst">
    ${lijst.map((a, i) => html`
    <article class="arr ${i % 2 ? 'arr--om' : ''}" data-eind="${esc(a.tot || '9999-12-31')}">
      ${a.afbeeldingen?.[0] ? picture(a.afbeeldingen[0], { klasse: 'foto foto--43 arr__foto', sizes: '(min-width: 56rem) 34rem, 100vw', ...(i === 0 ? { laden: 'eager', prioriteit: true } : {}) }) : `<div class="arr__typo" aria-hidden="true"><span>${esc(a.titel)}</span></div>`}
      <div class="arr__tekst stapel">
        <p class="ondertitel">${esc(a.ondertitel || '')}</p>
        <h2><a href="/arrangementen/${a.id}/">${esc(a.titel)}</a></h2>
        <p>${esc(a.kort)}</p>
        ${a.prijs ? `<p class="arr__prijs">${esc(a.prijs)}</p>` : ''}
        <div class="knoppen">
          <a class="knop" href="/arrangementen/${a.id}/">Bekijk ${esc(a.titel.toLowerCase().startsWith('kerst') || a.titel.toLowerCase().startsWith('chef') ? 'het menu' : 'alle details')}</a>
        </div>
      </div>
    </article>`)}
    ${lijst.length ? '' : '<p class="melding">Er staat op dit moment geen arrangement open voor reserveringen. Kijk in de <a href="/agenda/">agenda</a> voor wat er binnenkort gebeurt.</p>'}
  </div>
</section>
<section class="sectie--krap arr-vast" aria-labelledby="vast-titel">
  <div class="container">
    <h2 id="vast-titel" class="kop-3">Steeds terug</h2>
    <ul class="arr-vast__lijst">
      <li><a href="/agenda/beermonday/">Beermonday</a><span>Elke eerste maandag van de maand komt er een brouwerij langs. Vrije inloop.</span></li>
      <li><a href="/high-wine/">High Wine</a><span>Een reeks wijnen met bijpassende gerechtjes, op vaste data. Reserveren verplicht.</span></li>
      <li><a href="/de-kluis/">De Kluis</a><span>Vergaderen of een besloten gezelschap in de oude bankkluis, op aanvraag.</span></li>
    </ul>
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/arrangementen/',
    titel: 'Arrangementen: seizoensmenu’s en High Wine',
    omschrijving: `Arrangementen bij Dé Wieëtsjaf in Kerkrade: ${lijst.map((x) => x.titel).join(', ') || 'speciale menu’s'}, plus Beermonday en High Wine op vaste data.`.slice(0, 158),
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-arrangementen',
  });
}

export function paginas(ctx) {
  return ctx.arrangementen.filter((a) => actueel(ctx, a) || a.archiveren).map((a) => {
    const kruimel = [{ label: 'Arrangementen', href: '/arrangementen/' }, { label: a.titel, href: `/arrangementen/${a.id}/` }];
    const verlopen = !actueel(ctx, a);
    const isGondel = a.id === 'alpine-gondel-dining';
    const diensten = a.reserveren?.diensten;
    const reserveer = verlopen ? '' : isGondel && a.opties?.length
      ? '<a class="knop" href="#kiezen">Kies en reserveer</a>'
      : (diensten
      ? diensten.map((d, i) => reserveerKnop(ctx, { tekst: d.label, klasse: i ? 'knop knop--rand' : 'knop', service: d.service, bron: `arr-${a.id}-${i}` })).join('')
      : reserveerKnop(ctx, { tekst: 'Reserveer', service: a.reserveren?.guestplanService, bron: `arr-${a.id}` }));
    const feiten = a.feiten?.length ? `<dl class="feiten">${a.feiten.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
    const inhoud = html`
${isGondel ? html`
<section class="gondel-held naadblok donker">
  <div class="container container--smal gondel-held__kop">
    <nav class="kruimel" aria-label="Kruimelpad"><ol><li><a href="/">Home</a></li><li><a href="/arrangementen/">Arrangementen</a></li><li aria-current="page">${esc(a.titel)}</li></ol></nav>
    <h1>Alpine<br><span class="accent streep">Gondel</span></h1>
  </div>
  ${heldMedia(ctx, a)}
  <div class="naadblok__band">
    ${naadlogo('naadblok__logo', { laden: 'eager' })}
    <div class="container container--smal naadblok__tekst">
      <p class="ondertitel">${esc(a.ondertitel)}</p>
      <p class="lead">${esc(a.kort)}</p>
      <div class="knoppen naadblok__knoppen">${reserveer}</div>
    </div>
  </div>
</section>` : paginakop(ctx, { titel: esc(a.titel), lead: esc(a.kort), kruimel })}
${verlopen ? '<div class="container" style="margin-top:var(--s-6)"><p class="melding">Dit arrangement is op dit moment niet te boeken.</p></div>' : ''}

${isGondel && !verlopen && a.opties?.length ? gondelOpties(ctx, a) : ''}
${isGondel ? html`
<section class="sectie gondel-info">
  <div class="container raster-7-5">
    <div class="proza stapel">
      ${a.verhaal.map((p) => `<p${p === a.verhaal[0] ? ' class="lead"' : ''}>${esc(p)}</p>`)}
      ${feiten}
    </div>
    ${picture(a.afbeeldingen[1], { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 26rem, 90vw' })}
  </div>
</section>
<section class="sectie donker gondel-menu" aria-labelledby="gm-titel">
  <div class="container">
    <h2 id="gm-titel">Altijd eerst de <span class="accent streep">Alpenplank</span></h2>
    <p class="lead gondel-menu__plank"><strong>${esc(a.gangen[0].titel)}:</strong> ${esc(a.gangen[0].tekst)}</p>
    <ol class="gondel-gangen">${(a.opties || []).map((o) => `<li><p class="ondertitel">Daarna bij ${esc(o.titel)}</p><h3>${esc(o.daarna.titel)}</h3><p>${esc(o.daarna.tekst)}</p></li>`)}</ol>
    <p class="klein gondel-menu__noot">Dranken worden apart berekend.</p>
  </div>
</section>
<section class="sectie gondel-weten" aria-labelledby="gw-titel">
  <div class="container">
    <h2 id="gw-titel">Goed om te weten</h2>
    <ul class="weetjes">
      <li>${icoon('gondel-4-tot-6', 'weetjes__icoon')}<h3>2 tot 6 personen</h3><p>Bites & Drinks al vanaf 2 personen, het menu vanaf 4. De gondel is alleen voor jullie.</p></li>
      <li>${icoon('brettl-plank', 'weetjes__icoon')}<h3>Geen verplicht diner</h3><p>Bij Bites & Drinks bestel je na de plank wat je wilt. Of je borrelt gewoon gezellig.</p></li>
      <li>${icoon('glazen', 'weetjes__icoon')}<h3>Dranken</h3><p>Worden apart berekend.</p></li>
      <li>${icoon('allergie', 'weetjes__icoon')}<h3>Allergieën?</h3><p>Geef ze vooraf door bij je reservering.</p></li>
    </ul>
    <div class="gondel-galerij">${a.afbeeldingen.slice(2, 5).map((k) => picture(k, { klasse: 'foto foto--23', sizes: '(min-width: 56rem) 22rem, 45vw' }))}</div>
    <div class="knoppen" style="margin-top:var(--s-7)">${reserveer}<a class="knop knop--rand" href="tel:${ctx.site.telefoon.e164}">Vragen? Bel ${esc(ctx.site.telefoon.weergave)}</a></div>
  </div>
</section>` : html`
<section class="sectie">
  <div class="container arr-menus">
    ${(a.menus || []).map(gangenLijst)}
  </div>
  <div class="container" style="margin-top:var(--s-7)">
    ${feiten ? `<div style="max-width:var(--max-tekst);margin-bottom:var(--s-6)">${feiten}</div>` : ''}
    <div class="knoppen">${reserveer}<a class="knop knop--rand" href="tel:${ctx.site.telefoon.e164}">Of bel ${esc(ctx.site.telefoon.weergave)}</a></div>
    <p class="klein" style="margin-top:var(--s-4)">Allergieën of dieetwensen? Geef ze door bij je reservering.</p>
  </div>
</section>`}`;

    return {
      pad: `/arrangementen/${a.id}/`,
      html: pagina(ctx, {
        pad: `/arrangementen/${a.id}/`,
        actief: '/arrangementen/',
        titel: isGondel ? 'Alpine Gondel: borrelen of dineren in Kerkrade' : passendeTitel(a.titel, a.ondertitel, `${a.titel} in Kerkrade`),
        omschrijving: `${a.kort}`.slice(0, 158),
        inhoud,
        jsonld: [kruimelJsonLd(ctx, kruimel)],
        ogBeeld: isGondel ? '/assets/og/og-gondel.jpg' : undefined,
        noindex: verlopen,
        bodyKlasse: isGondel ? 'pagina-gondel' : 'pagina-arrangement',
        modules: isGondel && a.held?.video ? ['held-video'] : [],
      }),
      geenSitemap: verlopen,
    };
  });
}
