// Herbruikbare bouwstenen voor pagina's.
import { esc, html, fmtPrijs, fmtEuro, fmtBedrag, datumDelen, fmtDatum, picture, icoon, beeldPad, tijdMetPunt, hoofdletter } from '../lib/html.mjs';
import { normaliseer } from '../../js/lib/menu-zoek.js';
import { dagUitverkocht } from '../../js/lib/agenda-regels.js';
import { SANCTUS } from '../../js/lib/bier-regels.js';
import { WEEKVOLGORDE, DAGNAMEN, fmtBereik, fmtOpen, fmtTijd, terugkerendeData, komendeAfwijkingen, kopAfwijkend, keukenSamenvatting, keukenLatereDag } from '../../js/modules/tijden.js';

/* ---------------------------------------------------------- Menukaart */
const VEG_LABEL = { V: 'Vegetarisch', 'V*': 'Vegetarisch mogelijk' };

/** Vegetarisch-teken van een gerecht. Zegt de naam het al (Vega club sandwich), dan hoeft het in het beheer niet nog eens aan te staan. */
export const vegVan = (item) => item.veg || (/\bveg[ae]/i.test(item.naam) ? 'V' : '');

export function vegTeken(veg) {
  if (!veg) return '';
  return `<abbr class="veg" title="${VEG_LABEL[veg]}"><span aria-hidden="true">${veg}</span><span class="sr-only">${VEG_LABEL[veg]}</span></abbr>`;
}

function prijsHtml(item) {
  if (item.prijzen) {
    return item.prijzen.map((p) => `<span class="gerecht__variant"><small>${esc(p.label)}</small> ${fmtPrijs(p.prijs)}</span>`).join('<span aria-hidden="true"> · </span>');
  }
  if (item.toeslag) return `<small>toeslag</small> +${fmtPrijs(item.toeslag)}`;
  if (item.prijs != null) return fmtPrijs(item.prijs);
  return '';
}

/** zoekTip: zoek ook in de regel eronder. Op de drankenkaart staan daar extra keuzes ('Met slagroom'), op de menukaart wijntips. */
export function gerecht(item, { allergenen = false, zoekTip = false } = {}) {
  const merken = [
    item.favoriet ? `<span class="gerecht__merk" title="Favoriet van het huis">${icoon('hart', 'merk-hart')}<span class="sr-only">Favoriet van het huis</span></span>` : '',
    item.streek ? `<span class="gerecht__merk" title="Lokaal recept">${icoon('pin', 'merk-pin')}<span class="sr-only">Lokaal recept</span></span>` : '',
  ].join('');
  const zoek = [item.naam, item.omschrijving, zoekTip && item.tip].filter(Boolean).join(' ').toLowerCase();
  return html`<li class="gerecht${item.prijzen ? ' gerecht--varianten' : ''}" data-zoek="${esc(zoek)}" data-veg="${vegVan(item)}">
    <span class="gerecht__naam">${merken}${esc(item.naam)} ${vegTeken(vegVan(item))}</span>
    <span class="gerecht__prijs">${prijsHtml(item)}</span>
    ${item.omschrijving ? `<span class="gerecht__oms">${esc(item.omschrijving)}</span>` : ''}
    ${item.tip ? `<span class="gerecht__tip">${esc(item.tip)}</span>` : ''}
    ${allergenen && Array.isArray(item.allergenen) ? `<span class="gerecht__allergenen">${item.allergenen.length ? `Bevat: ${esc(item.allergenen.join(', '))}` : 'Geen van de 14 hoofdallergenen'}</span>` : ''}
  </li>`;
}

export function gerechtenLijst(items, opties = {}) {
  return `<ul class="gerechten">${items.map((i) => gerecht(i, opties)).join('')}</ul>`;
}

/** Vind een gerecht op naam in de menukaartdata (voor uitlichtingen op andere pagina's). */
/** Het eerste gerecht met dit woord in de naam. Zonder accenten en hoofdletters, zodat een kleine naamswijziging in het beheer niets stukmaakt. */
export function zoekGerecht(menu, woord) {
  const w = normaliseer(woord);
  for (const k of menu.kaarten) for (const g of k.groepen) for (const i of (g.items || [])) if (normaliseer(i.naam).includes(w)) return i;
  return null;
}

/* ------------------------------------------------------- Openingstijden */
export function tijdenTabel(tijden, soort = 'zaak', { caption = '', id = '' } = {}) {
  return html`<table class="tijden"${id ? ` id="${id}"` : ''} data-tijden="${soort}">
    ${caption ? `<caption>${esc(caption)}</caption>` : ''}
    <tbody>
      ${WEEKVOLGORDE.map((d) => `<tr data-dag="${d}"><th scope="row">${DAGNAMEN[d]}</th><td>${fmtBereik(tijden[soort][d])}</td></tr>`)}
    </tbody>
  </table>`;
}

export { keukenSamenvatting, keukenLatereDag };

/** 'van 11.00 tot 17.00 uur' voor een kaart (lunch, diner …). Leeg als er geen tijden bij staan. */
export function kaartTijd(tijden, id) {
  const t = tijden.kaarten?.[id];
  return t ? `van ${fmtTijd(t[0])} tot ${fmtTijd(t[1])} uur` : '';
}
/** 'op maandag vanaf 12.00 uur' als de keuken op één dag pas opengaat na het begin van deze kaart; anders leeg */
export function kaartLatereDag(tijden, id) {
  const start = tijden.kaarten?.[id]?.[0];
  const later = start ? WEEKVOLGORDE.filter((d) => tijden.keuken[d]?.[0] > start) : [];
  return later.length === 1 ? `op ${DAGNAMEN[later[0]].toLowerCase()} vanaf ${fmtTijd(tijden.keuken[later[0]][0])} uur` : '';
}
/** De tijd naast het grote woord (LUNCH, DINER) op de homepage en de menukaart. Bij de lunch staat de uitzondering eronder. */
export function kaartkopTijd(tijden, id) {
  const t = tijden.kaarten?.[id], later = id === 'lunch' && kaartLatereDag(tijden, id);
  return t ? `<span class="kaartkop__tijd">${fmtBereik(t)}${later ? ` <small>${later}</small>` : ''}</span>` : '';
}

/**
 * Feestdagen en andere afwijkende dagen als rustige lijst: dag, datum, open of gesloten. Bewust zonder iconen, losse
 * links en kleuren. Leeg als er niets aankomt; voorbije dagen (en vandaag na sluitingstijd) verbergt js/modules/agenda.js.
 */
export function feestdagen(ctx, { id = '', zone = '', gewoon = '/contact/#openingstijden' } = {}) {
  const dagen = komendeAfwijkingen(ctx.tijden, ctx.vandaag);
  if (!dagen.length) return '';
  const kop = kopAfwijkend(dagen);
  const datum = (d, kort) => {
    const [a, b] = [datumDelen(d.start), datumDelen(d.eind)];
    const dag = (x, maand) => `${kort ? x.weekdag.slice(0, 2) : x.weekdag} ${x.dag}${maand ? ` ${kort ? x.maandKort : x.maand}` : ''}`;
    if (d.start === d.eind) return dag(a, true);
    const buren = Date.parse(d.eind) - Date.parse(d.start) <= 864e5;
    return `${dag(a, a.maand !== b.maand)} ${buren ? 'en' : kort ? 't/m' : 'tot en met'} ${dag(b, true)}`;
  };
  return html`<section class="feestdagen"${id ? ` id="${id}"` : ''} aria-label="${esc(kop)}" data-eind="${dagen.at(-1).eind}"${zone ? ` data-meetzone="${zone}"` : ''}>
  <div class="container feestdagen__raster">
    <div class="feestdagen__intro">
      <h2 class="feestdagen__kop">${esc(kop)}</h2>
      <p>Op de andere dagen gelden de <a href="${gewoon}">reguliere openingstijden</a>.</p>
    </div>
    <ul class="feestdagen__lijst">
      ${dagen.map((d) => {
        const [open, erbij] = fmtOpen(d.tijden, d.toelichting);
        return `<li class="feestdag" data-eind="${d.eind}"${d.tijden?.[1] ? ` data-tot="${d.tijden[1]}"` : ''}>
        <p class="feestdag__dag"><strong>${esc(d.label)}</strong> <span aria-hidden="true">${datum(d, true)}</span><span class="sr-only">${datum(d)}</span></p>
        <p class="feestdag__tijd"><strong>${open.replace(' uur', '&nbsp;uur')}</strong>${esc(erbij)}</p>
      </li>`;
      }).join('')}
    </ul>
  </div>
</section>`;
}

/* ---------------------------------------------------------------- Agenda */
export function komendeEvenementen(ctx, { max = 20 } = {}) {
  const vandaag = ctx.vandaag;
  const lijst = [];
  for (const e of ctx.agenda.evenementen) {
    const eind = (e.eindOnbekend ? e.start : (e.eind || e.start)).slice(0, 10);
    if (eind >= vandaag) lijst.push({ ...e, soort: 'evenement' });
  }
  for (const t of ctx.agenda.terugkerend) {
    if (t.regel !== 'eerste-maandag') continue;
    const [eerst] = terugkerendeData(t, vandaag, 1);
    if (eerst) {
      lijst.push({
        id: t.id, soort: 'terugkerend', titel: t.titel, start: `${eerst}T${t.tijd}`, tijd: t.tijd,
        kort: t.kort, brouwerij: t.brouwerijPerDatum?.[eerst] || null, link: `/agenda/${t.id}/`, bevestigd: t.bevestigd, gratis: t.gratis,
        omschrijving: t.omschrijving, datumTekst: `${fmtDatum(eerst)}, vanaf ${t.tijd.replace(':', '.')} uur`,
      });
    }
  }
  return lijst.sort((a, b) => a.start.localeCompare(b.start)).slice(0, max);
}

export function evenementLink(e) { return e.link && e.soort === 'terugkerend' ? e.link : `/agenda/${e.id}/`; }

/* De datum staat groot links in de rij. De regel onder de titel herhaalt hem daarom niet, maar zegt alleen hoe laat
   en wat het kost. Voor schermlezers staat de volledige datum er wel: het blok links is voor hen verborgen.
   Een datum met extra uitleg ('Zaterdagavond 6 of zondagmiddag 7 maart 2027') blijft gewoon staan. */
const MND = 'januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december';
const GEWONE_DATUM = new RegExp(`^((?:(?:(?:maan|dins|woens|donder|vrij|zater|zon)dag|\\d{1,2}|&|en|t/m|${MND})\\s+)+\\d{4})(?:,\\s*(\\S.*))?$`, 'i');
function agendaMeta(e) {
  const tekst = tijdMetPunt(e.datumTekst || fmtDatum(e.start));
  const [, datum, rest] = GEWONE_DATUM.exec(tekst) || [];
  const zichtbaar = [datum ? hoofdletter(rest) : tekst, e.prijs].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join(' ');
  return `<p class="agenda__meta${zichtbaar ? ' puntregel' : ' sr-only'}">${datum ? `<span class="sr-only" data-bm="datumtekst">${esc(datum)}, </span>` : ''}${zichtbaar}</p>`;
}

/** De korte tekst zonder de prijs aan het eind, want die staat in de lijst al op de regel erboven. */
const zonderPrijs = (e) => (e.prijs && e.kort?.endsWith(` ${e.prijs}.`) ? e.kort.slice(0, -(e.prijs.length + 2)) : e.kort);

export function agendaRij(ctx, e, { kop = 'h3', knop = true } = {}) {
  const d = datumDelen(e.start);
  const eindDelen = e.eind && !e.eindOnbekend && e.eind.slice(0, 10) !== e.start.slice(0, 10) ? datumDelen(e.eind) : null;
  const dagTekst = eindDelen ? `${d.dag}–${eindDelen.dag}` : String(d.dag);
  const maandTekst = eindDelen && eindDelen.maandKort !== d.maandKort ? `${d.maandKort}–${eindDelen.maandKort}` : d.maandKort;
  const dagen = eindDelen ? (Date.parse(e.eind.slice(0, 10)) - Date.parse(e.start.slice(0, 10))) / 864e5 : 0;
  const weekdagTekst = eindDelen ? `${d.weekdag.slice(0, 2)} ${dagen === 1 ? 'en' : 't/m'} ${eindDelen.weekdag.slice(0, 2)}` : d.weekdag;
  const eindIso = (e.eindOnbekend ? e.start : (e.eind || e.start)).slice(0, 10);
  // Terugkerende evenementen (Beermonday) werkt de browser bij als de bouw ouder is dan de eerstvolgende editie (js/modules/agenda.js)
  const bm = e.soort === 'terugkerend' ? ` data-terugkerend="${esc(e.id)}"` : '';
  return html`<li class="agenda__item${e.soort === 'terugkerend' ? ' agenda__item--vast' : ''}" data-start="${esc(e.start.slice(0, 10))}" data-eind="${eindIso}"${bm}>
    <p class="datumblok" aria-hidden="true"><span class="datumblok__dag${eindDelen ? ' datumblok__dag--bereik' : ''}" data-bm="dag">${dagTekst}</span><span class="datumblok__maand" data-bm="maand">${maandTekst}</span><span class="datumblok__wd" data-bm="weekdag">${weekdagTekst}</span></p>
    <div class="agenda__tekst">
      <${kop}${kop === 'h3' ? '' : ' class="kop kop-3"'}><a class="titellink" href="${evenementLink(e)}">${esc(e.titel)}<span data-bm="brouwerij">${e.brouwerij ? `: ${esc(e.brouwerij)}` : ''}</span></a></${kop}>
      ${agendaMeta(e)}
      ${e.kort ? `<details class="agenda__meer"><summary>Meer info<span class="sr-only"> over ${esc(e.titel)}</span></summary><p>${esc(zonderPrijs(e))}</p>${isUitverkocht(e) ? '' : `<p><a class="tekstlink" href="${evenementLink(e)}">Alles over ${esc(e.titel)}</a></p>`}</details>` : ''}
    </div>
    ${knop && (e.reserveren?.verplicht || isUitverkocht(e)) ? `<div class="agenda__actie">${isUitverkocht(e) ? uitverkochtLabel() : reserveerLink(ctx, e)}</div>` : ''}
  </li>`;
}

/* Uitverkocht: zet "uitverkocht": true op een evenement in data/agenda.json, of op één dienst in 'diensten'.
   Dan verdwijnt de reserveerknop en staat er 'Uitverkocht' (ook voor Google). */
export function isUitverkocht(e) {
  const diensten = e.reserveren?.diensten;
  return Boolean(e.uitverkocht || (diensten?.length && diensten.every((d) => d.uitverkocht)));
}
/** 'Gewoon binnenlopen' in het beheer: er valt niets te reserveren, dus staat er ook geen reserveerknop */
export const isBinnenlopen = (e) => !isUitverkocht(e) && e.reserveren?.verplicht === false && ![e.reserveren.guestplanService, ...(e.reserveren.diensten || []).map((d) => d.service)].some(Boolean);
export const uitverkochtLabel = (tekst = 'Uitverkocht') => `<span class="uitverkocht">${esc(tekst)}</span>`;

/** 'Za 6 maart' op een knop zegt niet wat er gebeurt: 'Reserveer za 6 maart' */
const dagKnop = (d) => (/^(ma|di|wo|do|vr|za|zo)\b/i.test(d.kort || '') ? `Reserveer ${d.kort.charAt(0).toLowerCase()}${d.kort.slice(1)}` : d.kort || d.label);

function reserveerLink(ctx, e) {
  const g = ctx.integraties.reserveren.guestplan;
  const diensten = e.reserveren?.diensten;
  if (diensten?.length) {
    return diensten.map((d) => d.uitverkocht ? uitverkochtLabel(dagUitverkocht(d)) : `<a class="knop knop--rand" href="${esc(g.serviceLink.replace('{service}', d.service).replace('{accessKey}', g.accessKey))}" data-reserveer data-service="${esc(d.service)}" data-bron="agenda-${esc(e.id)}" rel="noopener">${esc(dagKnop(d))}<span class="sr-only">: ${esc(e.titel)}</span></a>`).join('');
  }
  const service = e.reserveren?.guestplanService;
  const href = service ? g.serviceLink.replace('{service}', service).replace('{accessKey}', g.accessKey) : g.directeLink;
  return `<a class="knop knop--rand" href="${esc(href)}" data-reserveer${service ? ` data-service="${esc(service)}"` : ''} data-bron="agenda-${esc(e.id)}" rel="noopener">Reserveer<span class="sr-only"> voor ${esc(e.titel)}</span></a>`;
}

export function evenementJsonLd(ctx, e) {
  const plaats = {
    '@type': 'Place', name: ctx.site.naam,
    address: { '@type': 'PostalAddress', streetAddress: ctx.site.adres.straat, postalCode: ctx.site.adres.postcode, addressLocality: ctx.site.adres.plaats, addressCountry: 'NL' },
  };
  const tijd = (iso) => (iso.length > 10 ? `${iso}:00${offsetAmsterdam(iso)}` : iso);
  // Kies je tussen losse dagen (High Wine: zaterdagavond of zondagmiddag), dan alleen de datums. Met tijden erbij leest
  // Google het als één evenement dat van zaterdagavond tot zondagmiddag doorgaat.
  const losseDagen = (e.reserveren?.diensten?.length || 0) > 1 && String(e.eind || '').slice(0, 10) > e.start.slice(0, 10);
  // Alleen een datum, maar wel een aanvangstijd bekend (zoals bij het kerstdiner)? Dan die tijd erbij.
  const begin = losseDagen ? e.start.slice(0, 10) : e.start.length === 10 && /^\d{2}:\d{2}$/.test(e.tijd || '') ? `${e.start}T${e.tijd}` : e.start;
  const j = {
    '@context': 'https://schema.org', '@type': 'Event', name: e.brouwerij ? `${e.titel}: ${e.brouwerij}` : e.titel, description: e.omschrijving || e.kort,
    startDate: tijd(begin), eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: plaats,
    organizer: { '@type': 'Organization', name: ctx.site.naam, url: ctx.basisUrl },
    url: ctx.basisUrl + evenementLink(e),
    image: [ctx.basisUrl + (e.afbeelding ? beeldPad(e.afbeelding) : '/assets/og/og-standaard.jpg')],
  };
  if (e.eind && !e.eindOnbekend) j.endDate = tijd(losseDagen ? e.eind.slice(0, 10) : e.eind);
  if (e.gratis) j.isAccessibleForFree = true;
  if (e.prijsWaarde != null) j.offers = { '@type': 'Offer', price: e.prijsWaarde.toFixed(2), priceCurrency: 'EUR', url: ctx.basisUrl + evenementLink(e), availability: `https://schema.org/${isUitverkocht(e) ? 'SoldOut' : 'InStock'}` };
  return j;
}

/** UTC-offset van Europe/Amsterdam op een datum (zomertijd: laatste zondag maart t/m laatste zondag oktober). */
function offsetAmsterdam(iso) {
  const [j, m, d] = iso.slice(0, 10).split('-').map(Number);
  const laatsteZondag = (maand) => { const x = new Date(Date.UTC(j, maand, 0)); return x.getUTCDate() - x.getUTCDay(); };
  const zomer = (m > 3 && m < 10) || (m === 3 && d >= laatsteZondag(3)) || (m === 10 && d < laatsteZondag(10));
  return zomer ? '+02:00' : '+01:00';
}

/* ---------------------------------------------------------- Sanctus-lenzen */

export function lenzen({ kop = 'h3', compact = false } = {}) {
  return html`<ul class="lenzen${compact ? ' lenzen--compact' : ''}">
    ${SANCTUS.map((b) => `<li class="lens">${picture(`lens-${b.id}`, { sizes: compact ? '(max-width: 34rem) 6.5rem, 8rem' : '(max-width: 34rem) 6.5rem, 13rem', alt: `Taplens van ${b.naam}` })}
      <${kop}>${b.naam.replace('Sanctus ', 'Sanctus <br>')}</${kop}>
      <p><strong>${b.stijl} · ${b.abv}</strong><br>${b.smaak}</p></li>`)}
  </ul>`;
}

/** Rond logo 'EAT • DRINK • PARTY' op de naad tussen foto en vlak (zoals in de social posts). Decoratief. */
export function naadlogo(klasse = '', { laden = 'lazy' } = {}) {
  return `<img class="naadlogo ${klasse}" src="/assets/images/logo-rond-128.png" srcset="/assets/images/logo-rond-128.webp 128w, /assets/images/logo-rond-256.webp 256w" sizes="7.5rem" width="128" height="128" alt="" loading="${laden}">`;
}

/** Logo's van makers (op naam). Zo staat het logo er overal waar iemand als maker genoemd wordt. */
const MAKER_LOGOS = { Filmerij: '/assets/brand/filmerij.svg' };

/** Naam van een maker (foto's, video's) met een klein logo ervoor; een link als er een website bij staat. */
export function makerLink({ naam, url }) {
  const logo = MAKER_LOGOS[naam] ? `<img src="${MAKER_LOGOS[naam]}" width="20" height="20" alt="" loading="lazy">` : '';
  return url
    ? `<a class="maker" href="${esc(url)}" target="_blank" rel="noopener">${logo}${esc(naam)}<span class="sr-only"> (opent in een nieuw tabblad)</span></a>`
    : `<span class="maker">${logo}${esc(naam)}</span>`;
}

export function datumBlokTekst(iso) { const d = datumDelen(iso); return `${d.weekdag} ${d.dag} ${d.maand}`; }
/** Eén dag: 'zaterdag 6 maart'. Meer dagen: '6 en 7 maart 2027' of '6 t/m 9 maart 2027' (na middernacht telt nog als dezelfde avond). */
export function dagenTekst(e) {
  const eind = e.eind && !e.eindOnbekend && !/T0[0-5]:/.test(e.eind) ? e.eind.slice(0, 10) : '';
  const start = e.start.slice(0, 10);
  if (!eind || eind <= start) return datumBlokTekst(e.start);
  const [a, b] = [datumDelen(start), datumDelen(eind)];
  const naastElkaar = Date.parse(eind) - Date.parse(start) === 864e5;
  return `${a.dag}${a.maand === b.maand ? '' : ` ${a.maand}`} ${naastElkaar ? 'en' : 't/m'} ${b.dag} ${b.maand} ${eind.slice(0, 4)}`;
}
export { fmtEuro, fmtDatum };

/**
 * De drie plekken voor een groep, met dezelfde regels bij elke plek zodat je kunt vergelijken.
 * Op /groepen/ met personen, prijs en rolstoel; compact (homepage) alleen foto, naam en één zin.
 * De ids (#in-de-zaak staat bij de uitleg, #zaal en #kluis hier) zijn oude ankers van /groepen/ en blijven werken.
 */
export function groepsplekken(ctx, { compact = false } = {}) {
  const { kluis: k, zaal } = ctx.site;
  const plekken = [
    { id: 'zaak', naam: 'In de zaak', href: compact ? '/groepen/#in-de-zaak' : '#in-de-zaak', beeld: 'interieur-zaal', tekst: 'Samen eten in het restaurant, met gerechten om te delen.', knop: 'Zo werkt het', personen: 'Vanaf 10', prijs: 'Je betaalt wat je eet en drinkt', rolstoel: 'Ja', kort: 'Vanaf 10 personen. Je betaalt wat je eet en drinkt.' },
    { id: 'zaal', naam: 'De zaal', href: '/de-zaal/', beeld: '360-zaal', tekst: 'Een zaal met eigen bar, voor een feest, vergadering of repetitie.', knop: 'Bekijk de zaal', personen: `Zittend tot ${zaal.maxZittend}, staand tot ${zaal.maxStaand}`, prijs: 'Op aanvraag', rolstoel: 'Ja', kort: `Zittend tot ${zaal.maxZittend} personen, staand tot ${zaal.maxStaand}. Prijs op aanvraag.` },
    { id: 'kluis', naam: 'De Kluis', href: '/de-kluis/', beeld: '360-kluis', tekst: 'Vergaderen, besloten eten of een feest in de oude bankkluis.', knop: 'Bekijk De Kluis', personen: `Tot ${k.maxPersonen}`, prijs: `${fmtBedrag(k.zaalhuur)}, gratis vanaf ${fmtBedrag(k.zaalhuurOnder)} aan eten en drinken`, rolstoel: 'Nee, alleen met de trap', kort: `Tot ${k.maxPersonen} personen. Huur ${fmtBedrag(k.zaalhuur)}, gratis vanaf ${fmtBedrag(k.zaalhuurOnder)} aan eten en drinken. Alleen met de trap.` },
  ];
  return html`<ul class="plekken${compact ? ' plekken--compact' : ''}">
    ${plekken.map((p) => html`<li class="plek kaart" data-overgang${compact ? '' : ` id="${p.id}"`}>
      ${picture(p.beeld, { klasse: 'foto plek__foto', sizes: '(min-width: 48rem) 24rem, 8rem', ...(compact ? {} : { laden: 'eager' }) })}
      <div class="plek__tekst">
        <h3 class="plek__naam"><a class="titellink" href="${p.href}"${p.id === 'kluis' ? ' data-meet="kluis_interesse"' : ''}>${esc(p.naam)}</a></h3>
        <p class="plek__uitleg">${esc(p.tekst)}</p>
        ${compact ? '' : html`<p class="plek__kort">${esc(p.kort)}</p>
        <dl class="plek__feiten">
          <div><dt>Personen</dt><dd>${esc(p.personen)}</dd></div>
          <div><dt>Prijs</dt><dd>${esc(p.prijs)}</dd></div>
          <div><dt>Rolstoel</dt><dd>${esc(p.rolstoel)}</dd></div>
        </dl>
        <span class="knop${p.id === 'zaak' ? ' knop--rand' : ''} plek__knop" aria-hidden="true">${esc(p.knop)}</span>`}
      </div>
    </li>`)}
  </ul>`;
}

/** De annuleerregel van High Wine: op de pagina zelf en bij elke datum in de agenda dezelfde zin. */
export const highWineAnnuleren = (site) => `<p class="klein">Annuleer je tot ${site.reserveren.highWineGratisTot} dagen van tevoren, dan krijg je je aanbetaling terug. Daarna helaas niet meer.</p>`;
