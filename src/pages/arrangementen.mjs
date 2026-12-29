import { esc, html, picture, fmtEuro } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop, passendeTitel, passendeOmschrijving, eigenReservering } from '../templates/layout.mjs';
import { naadlogo, uitverkochtLabel } from '../templates/componenten.mjs';
import { fotoLink } from '../templates/fotos.mjs';
import { GONDEL_ID, CHEFSMENU_ID, arrPad, periodeTekst } from '../../js/lib/arrangement-regels.js';

const actueel = (ctx, a) => !a.tot || a.tot >= ctx.vandaag;

/** Het menu op een kaart. Heet het menu precies zoals de pagina, dan staat die naam er niet nog een keer boven. */
function gangenLijst(m, paginaTitel) {
  return html`<section class="gangen" aria-label="${esc(m.titel)}">
    ${m.titel === paginaTitel ? '' : `<h2 class="gangen__titel">${esc(m.titel)}</h2>`}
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
  if (!a.held?.video) return `<div class="naadblok__foto held-media vt-beeld">${fotoHtml}</div>`;
  const v = `/assets/video/${a.held.video}`;
  return html`<div class="naadblok__foto held-media vt-beeld" data-held-video>
    ${fotoHtml}
    <video class="held-media__video" muted loop playsinline preload="none" disablepictureinpicture disableremoteplayback aria-hidden="true" tabindex="-1"
      data-src-webm="${v}.webm?v=${ctx.versie}" data-src-mp4="${v}.mp4?v=${ctx.versie}"></video>
  </div>`;
}

const keuzes = (a) => (a.opties || []).filter((o) => !o.verborgen);

/**
 * Gondelpagina: twee opties naast elkaar (Bites & Drinks en het Alpine Shared Menu), elk met eigen prijs,
 * tijden, aanbetaling en reserveerknoppen. Een keuze kan in het beheer uit; dan past de kop zich aan. De ids van de kaarten zijn ankers (#bites-drinks, #shared-menu),
 * zodat advertenties en de nieuwsbrief direct naar één optie kunnen linken. Daaronder: al gereserveerd?
 */
function gondelOpties(ctx, a) {
  const opties = keuzes(a);
  return html`
<section class="sectie gondel-kies" id="kiezen" aria-labelledby="gk-titel">
  <div class="container">
    <h2 id="gk-titel" class="gondel-kies__titel">${opties.length > 1 ? 'Kies uit <span class="accent streep">twee opties</span>' : 'Reserveer jullie <span class="accent streep">gondel</span>'}</h2>
    <p class="lead gondel-kies__lead">${opties.length > 1 ? 'Bij allebei is de gondel alleen voor jullie en staat eerst de Alpenplank op tafel. Het verschil is wat er daarna komt.' : 'De gondel is alleen voor jullie, en de Alpenplank staat als eerste op tafel.'}</p>
    <div class="gondel-opties">
      ${opties.map((o) => html`
      <article class="gondel-optie${o.label ? ' gondel-optie--uitgelicht donker' : ''}" id="${esc(o.id)}" aria-labelledby="go-${esc(o.id)}">
        ${o.label ? `<p class="label gondel-optie__label">${esc(o.label)}</p>` : ''}
        <h3 id="go-${esc(o.id)}" class="gondel-optie__titel">${esc(o.titel)}</h3>
        <p class="gondel-optie__prijs">${esc(o.prijs)}</p>
        <p>${esc(o.kort)}</p>
        <ul class="gondel-optie__punten">${o.punten.map((p) => `<li>${esc(p)}</li>`)}</ul>
        <div class="gondel-optie__actie">
          <div class="knoppen">${o.uitverkocht ? uitverkochtLabel() : o.diensten.map((d, i) => reserveerKnop(ctx, { tekst: d.label, klasse: i ? 'knop knop--rand' : 'knop', service: d.service, bron: `arr-${a.id}-${o.id}-${i}`, aria: `${d.label}: ${o.titel}` }))}</div>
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
${paginakop(ctx, { titel: 'Arrangementen', lead: `Speciale menu’s en uitjes, voor een korte tijd of op een feestdag.${lijst.length ? ' Dit kun je nu boeken:' : ''}`, kruimel })}
<section class="sectie">
  <div class="container arr-lijst">
    ${lijst.map((a, i) => html`
    <article class="arr kaart ${i % 2 ? 'arr--om' : ''}" data-overgang data-eind="${esc(a.tot || '9999-12-31')}">
      ${a.afbeeldingen?.[0] ? picture(a.afbeeldingen[0], { klasse: 'foto foto--43 arr__foto', sizes: '(min-width: 48rem) 34rem, 100vw', ...(i === 0 ? { laden: 'eager', prioriteit: true } : {}) }) : `<div class="arr__typo">${naadlogo()}</div>`}
      <div class="arr__tekst stapel">
        <h2><a class="titellink" href="/arrangementen/${a.id}/">${esc(a.titel)}</a></h2>
        <p>${esc(a.kort)}</p>
        ${a.prijs ? `<p class="arr__prijs">${esc(a.prijs)}</p>` : ''}
        <div class="knoppen">
          <span class="knop" aria-hidden="true">Bekijk ${a.menus?.length ? 'het menu' : 'alle details'}</span>${a.uitverkocht ? uitverkochtLabel() : ''}
        </div>
      </div>
    </article>`)}
    ${lijst.length ? '' : '<p class="melding">Er staat op dit moment geen arrangement open voor reserveringen. Kijk in de <a href="/agenda/">agenda</a> voor wat er binnenkort gebeurt.</p>'}
  </div>
</section>
<section class="sectie--krap arr-vast" aria-labelledby="vast-titel">
  <div class="container">
    <h2 id="vast-titel" class="kop-3">Op vaste data</h2>
    <ul class="arr-vast__lijst">
      ${ctx.beermonday ? '<li><a href="/agenda/beermonday/">Beermonday</a><span>Elke eerste maandag van de maand komt er een brouwerij langs. Vrije inloop.</span></li>' : ''}
      <li><a href="/high-wine/">High Wine</a><span>5 wijnen met bijpassende gerechtjes. Reserveren is verplicht.</span></li>
    </ul>
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/arrangementen/',
    titel: 'Arrangementen: seizoensmenu’s en High Wine',
    omschrijving: `Arrangementen bij Dé Wieëtsjaf in Kerkrade: speciale menu’s, High Wine${ctx.beermonday ? ' en Beermonday' : ' en meer'}. Bekijk wat er nu loopt en hoe je reserveert.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-arrangementen',
  });
}

export function paginas(ctx) {
  return ctx.speciaal.filter((a) => actueel(ctx, a) || a.archiveren).map((a) => {
    const pad = arrPad(a.id);
    const isChef = a.id === CHEFSMENU_ID;
    const thuis = isChef ? { label: 'Menukaart', href: '/menukaart/' } : { label: 'Arrangementen', href: '/arrangementen/' };
    const kruimel = [thuis, { label: a.titel, href: pad }];
    const verlopen = !actueel(ctx, a);
    const isGondel = a.id === GONDEL_ID;
    const diensten = a.reserveren?.diensten;
    const reserveer = verlopen ? '' : a.uitverkocht ? uitverkochtLabel() : isGondel && a.opties?.length
      ? '<a class="knop" href="#kiezen">Kies en reserveer</a>'
      : (diensten
      ? diensten.map((d, i) => reserveerKnop(ctx, { tekst: d.label, klasse: i ? 'knop knop--rand' : 'knop', service: d.service, bron: `arr-${a.id}-${i}` })).join('')
      : reserveerKnop(ctx, { tekst: 'Reserveer', service: a.reserveren?.guestplanService, bron: `arr-${a.id}` }));
    // Op de gondelpagina staat het aantal personen al bij elke keuze; dan niet nog een keer in de lijst
    // Het Chefsmenu wisselt elke maand: de periode komt vanzelf uit de laatste dag, dus die hoeft niemand nog eens in te vullen
    const regels = [
      ...(isChef && a.tot && !(a.feiten || []).some(([k]) => k === 'Wanneer') ? [['Wanneer', periodeTekst(a.tot)]] : []),
      ...(a.feiten || []).filter(([k]) => !(isGondel && a.opties?.length && k === 'Gezelschap')),
    ];
    const feiten = regels.length ? `<dl class="feiten">${regels.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
    const inhoud = html`
${isGondel ? html`
<section class="gondel-held naadblok donker">
  <div class="container container--smal gondel-held__kop">
    <nav class="kruimel" aria-label="Kruimelpad"><ol><li><a href="/">Home</a></li><li><a href="/arrangementen/">Arrangementen</a></li><li aria-current="page">${esc(a.titel)}</li></ol></nav>
    <h1>${a.kop ? `${esc(a.kop[0])}<br><span class="accent streep">${esc(a.kop[1])}</span>` : esc(a.titel)}</h1>
  </div>
  ${heldMedia(ctx, a)}
  <div class="naadblok__band">
    ${naadlogo('naadblok__logo', { laden: 'eager' })}
    <div class="container container--smal naadblok__tekst">
      <p class="lead">${esc(a.kort)}</p>
      <div class="knoppen naadblok__knoppen">${reserveer}</div>
    </div>
  </div>
</section>` : paginakop(ctx, { titel: esc(a.titel), lead: esc(a.kort), kruimel })}
${verlopen ? '<div class="container" style="margin-top:var(--s-6)"><p class="melding">Dit arrangement is op dit moment niet te boeken.</p></div>' : ''}

${isGondel && !verlopen && a.opties?.length ? gondelOpties(ctx, a) : ''}
${isGondel ? html`
${a.plank ? html`
<section class="sectie donker gondel-plank" aria-labelledby="gp-titel">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="gp-titel">Wat ligt er op de <span class="accent streep">Alpenplank?</span></h2>
      <p class="lead">${esc(a.plank.tekst)}</p>
      <p>${esc(a.plank.uitleg)}</p>
      <p class="gondel-plank__prijs">${esc(a.plank.prijs)}</p>
    </div>
    ${fotoLink(a.afbeeldingen[2], { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 26rem, 90vw' })}
  </div>
</section>` : ''}
<section class="sectie gondel-feiten" aria-labelledby="gf-titel">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="gf-titel">Goed om te weten</h2>
      ${feiten}
    </div>
    ${fotoLink(a.afbeeldingen[1], { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 26rem, 90vw' })}
  </div>
</section>
<section class="sectie gondel-sfeer" aria-labelledby="gs-titel">
  <div class="container">
    <h2 id="gs-titel">Zo ziet het eruit</h2>
    ${(a.verhaal || []).map((p) => `<p class="lead gondel-sfeer__lead">${esc(p)}</p>`)}
    <div class="gondel-galerij">${[a.afbeeldingen[3], a.afbeeldingen[4], a.afbeeldingen[5]].filter(Boolean).map((k) => fotoLink(k, { klasse: 'foto foto--23', sizes: '(min-width: 48rem) 22rem, 45vw' }))}</div>
    <div class="knoppen" style="margin-top:var(--s-7)">${reserveer}<a class="knop knop--rand" href="tel:${ctx.site.telefoon.e164}">Vragen? Bel ${esc(ctx.site.telefoon.weergave)}</a></div>
  </div>
</section>` : html`
<section class="sectie">
  <div class="container arr-detail${a.menus?.length > 1 ? ' arr-detail--breed' : ''}">
    ${a.menus?.length ? `<div class="arr-menus">${a.menus.map((m) => gangenLijst(m, a.titel)).join('')}</div>` : ''}
    ${a.afbeeldingen?.[0] ? fotoLink(a.afbeeldingen[0], { klasse: 'foto foto--45 arr-detail__foto vt-beeld', sizes: '(min-width: 48rem) 28rem, 92vw', laden: 'eager', prioriteit: true }) : ''}
    <div class="arr-detail__info stapel">
      ${a.tekst ? a.tekst.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join('') : ''}
      ${feiten}
      <div class="knoppen reserveerplek" id="reserveren">${reserveer}<a class="knop knop--rand" href="tel:${ctx.site.telefoon.e164}">Of bel ${esc(ctx.site.telefoon.weergave)}</a></div>
      ${verlopen ? '' : '<p class="klein">Allergieën of dieetwensen? Geef ze door bij je reservering.</p>'}
      ${isChef ? '<p><a href="/menukaart/">Bekijk ook onze menukaart</a></p>' : ''}
    </div>
  </div>
</section>`}`;

    return {
      pad,
      html: pagina(ctx, {
        pad,
        actief: isChef ? pad : '/arrangementen/',
        titel: isGondel ? 'Alpine Gondel: borrelen of dineren in Kerkrade' : passendeTitel(a.titel, a.ondertitel, `${a.titel} in Kerkrade`),
        omschrijving: passendeOmschrijving(`${a.kort} ${ctx.site.naam}, ${ctx.site.adres.straat}, Kerkrade.`, a.kort),
        inhoud,
        jsonld: [kruimelJsonLd(ctx, kruimel)],
        ogBeeld: isGondel ? '/assets/og/og-gondel.jpg' : undefined,
        noindex: verlopen,
        bodyKlasse: isGondel ? 'pagina-gondel' : 'pagina-arrangement',
        modules: isGondel && a.held?.video ? ['held-video'] : [],
        reserveerAnker: verlopen ? null
          : a.uitverkocht ? { href: '/arrangementen/', tekst: 'Bekijk de arrangementen', kort: 'Arrangementen' }
          : isGondel && a.opties?.length ? { href: '#kiezen', tekst: 'Reserveer een gondel' }
          : eigenReservering(diensten || [{ service: a.reserveren?.guestplanService }], 'Reserveer dit arrangement'),
      }),
      geenSitemap: verlopen,
    };
  });
}
