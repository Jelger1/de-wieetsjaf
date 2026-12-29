import { esc, html, icoon } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop } from '../templates/layout.mjs';
import { vegVan, keukenSamenvatting, keukenLatereDag } from '../templates/componenten.mjs';
import { itemsVan, metInhoud, menudeel, kaartwissel } from '../templates/kaart.mjs';
import { menuJsonLd } from '../templates/seo.mjs';
import { zoekwoorden } from '../../js/lib/menu-zoek.js';
import { CHEFSMENU_ID, arrPad, periodeTekst } from '../../js/lib/arrangement-regels.js';

// Deze woorden zeggen los niets over een drankje: 'warme lunch' of 'rood vlees' hoort niet naar de drankenkaart te wijzen
const GEWOON = new Set(('van met onze the its god club double strong dark hot warm warme winter verse speciale specials verkeerd limburgse italian irish spanish french'
  + ' rood wit zoet fruitig tropisch').split(' '));
/** Alle woorden uit de namen op de drankenkaart: zo wijst het zoekvak bij 'mojito' of 'cappuccino' naar die kaart */
const drankwoorden = (d) => [...new Set(zoekwoorden(d.kaarten.flatMap((k) => k.groepen.flatMap((g) => [k.titel, g.titel, ...g.items.map((i) => i.naam)])).join(' ')))].filter((w) => w.length > 2 && !GEWOON.has(w)).join(' ');

const BEELD = { lunch: 'lunchplank', diner: 'gerecht-wild', borrel: 'cocktails', kids: null, desserts: 'gerecht-dessert' };

/** Vlak boven de kaart met het Chefsmenu: wat eet je, tot wanneer en waar staat het hele menu. Is het voorbij, dan staat er niets. */
function chefvlak(a) {
  if (!a) return '';
  const gerechten = (a.menus?.[0]?.gangen || []).map(([, naam]) => naam);
  return html`<aside class="chefvlak kaart donker geen-print" aria-labelledby="chef-titel"${a.tot ? ` data-eind="${esc(a.tot)}"` : ''}>
    <div>
      <h2 class="chefvlak__titel" id="chef-titel"><a class="titellink" href="${arrPad(CHEFSMENU_ID)}">${esc(a.titel)}</a></h2>
      <p class="chefvlak__wat"><strong>Menu van de maand</strong>${a.tot ? ` · ${periodeTekst(a.tot).replace('Tot en met', 't/m').replace(/ \d{4}$/, '')}` : ''}${a.prijs ? ` · ${esc(a.prijs)}` : ''}</p>
      ${gerechten.length ? `<p>${gerechten.map(esc).join(' · ')}</p>` : ''}
    </div>
    <span class="knop" aria-hidden="true">Bekijk het menu</span>
  </aside>`;
}

/** De woorden van het Chefsmenu, voor het zoekvak: de gerechten met hun uitleg, en hoe mensen het menu noemen */
const chefwoorden = (a) => ['chefsmenu chefmenu chef maandmenu menu van de maand', ...(a.menus?.[0]?.gangen || []).flatMap(([, ...rest]) => rest)].filter(Boolean).join(' ');

export default function menukaart(ctx) {
  const m = ctx.menu;
  const kaarten = metInhoud(m);
  const later = keukenLatereDag(ctx.tijden);
  // Bij deze groepen verwacht een vegetariër iets, maar op de kaart staat (nog) bij geen enkel gerecht een V.
  // Zet de keuken er een V bij (beheer), dan verdwijnt de zin vanzelf.
  const zonderV = ['desserts-items', 'extras'].map((id) => kaarten.flatMap((k) => k.groepen).find((g) => g.id === id)).filter((g) => g && itemsVan(m, g).length && !itemsVan(m, g).some((i) => vegVan(i))).map((g) => esc(g.titel.toLowerCase()));
  const kruimel = [{ label: 'Menukaart', href: '/menukaart/' }];
  const tel = `<a href="tel:${ctx.site.telefoon.e164}">${esc(ctx.site.telefoon.weergave)}</a>`;

  const inhoud = html`
${paginakop(ctx, {
    titel: 'Menukaart',
    lead: `Lunch, diner, borrel en desserts. ${keukenSamenvatting(ctx.tijden)}${later ? `; ${later}` : ''}. ${esc(m.prijsnotitie)}`,
    kruimel,
    extra: kaartwissel('/menukaart/'),
  })}

<nav class="menunav" aria-label="Onderdelen van de menukaart">
  <div class="container menunav__rij">
    <ul class="menunav__lijst">${kaarten.map((k) => `<li><a href="#${k.id}">${esc(k.titel)}</a></li>`)}<li><a href="#allergenen">Allergenen</a></li></ul>
    ${reserveerKnop(ctx, { klasse: 'knop menunav__reserveer', bron: 'menukaart-balk' })}
  </div>
</nav>

<div class="container menukaart">
  ${chefvlak(ctx.chefsmenu)}
  <div class="menukaart__gereedschap alleen-js" data-menugereedschap data-dranken="${esc(drankwoorden(ctx.dranken))}">
    <div class="veld">
      <label for="menuzoek">Zoek een gerecht</label>
      <div class="zoekveld">${icoon('zoek')}<input class="invoer" id="menuzoek" type="search" autocomplete="off" placeholder="Bijvoorbeeld burger of zalm" data-menuzoek></div>
    </div>
    <label class="filter"><input type="checkbox" data-menuveg><span>Vegetarisch</span></label>
    <div class="menukaart__uitkomst" aria-live="polite">
      <p class="klein" data-menuteller></p>
      <p class="menukaart__leeg" data-menuleeg hidden><span data-menuleeg-tekst>Geen gerechten gevonden. Probeer een ander woord of zet het filter uit.</span> Zoek je een drankje? Kijk op de <a href="/drankenkaart/">drankenkaart</a> of de <a href="/bierkaart/">bierkaart</a>.</p>
      <p data-menumelding="vegkan" hidden>Bij V* maken we het gerecht vegetarisch als je erom vraagt.</p>
      ${zonderV.length ? `<p data-menumelding="zonderv" hidden>Bij de ${zonderV.join(' en ')} staat op onze kaart geen V. Vraag ons gerust wat vegetarisch is.</p>` : ''}
      ${ctx.chefsmenu ? html`<p data-menumelding="chef" data-woorden="${esc(chefwoorden(ctx.chefsmenu))}" hidden>Dit vind je op het <a href="${arrPad(CHEFSMENU_ID)}">Chefsmenu</a>, ons menu van de maand.</p>` : ''}
      <p data-menumelding="drank" hidden>Drankjes staan op de <a href="/drankenkaart/">drankenkaart</a>, met prijzen. De speciaalbieren vind je op de <a href="/bierkaart/">bierkaart</a>.</p>
      <p data-menumelding="allergie" hidden><strong>Allergie of dieet?</strong> Dit zoekvak kijkt alleen naar de woorden op de kaart, niet naar allergenen. Bel ons op ${tel} of zet het bij je reservering, dan houden we er rekening mee.</p>
    </div>
  </div>
  <p class="menukaart__extra klein geen-print">
    <a href="#allergenen">Heb je een allergie?</a>
    ${m.pdf?.pad ? `<span><a href="${esc(m.pdf.pad)}" data-meet="menukaart_pdf" download>De papieren kaart als pdf</a> (${esc(m.pdf.versie)}, ${esc(m.pdf.grootte)})</span>` : ''}
    <button class="linkknop alleen-js menukaart__print" type="button" data-print>Deze kaart printen</button>
  </p>

  <h2 class="sr-only">Uitleg van de tekens</h2>
  <dl class="legenda">
    <div><dt>${icoon('hart', 'merk-hart')}<span class="sr-only">Hartje</span></dt><dd>Favoriet van het huis</dd></div>
    <div><dt>${icoon('pin', 'merk-pin')}<span class="sr-only">Pin</span></dt><dd>Lokaal recept</dd></div>
    <div><dt><span class="veg" aria-hidden="true">V</span><span class="sr-only">V</span></dt><dd>Vegetarisch</dd></div>
    <div><dt><span class="veg" aria-hidden="true">V*</span><span class="sr-only">V met sterretje</span></dt><dd>Vegetarisch mogelijk</dd></div>
  </dl>

  ${kaarten.map((k) => menudeel(ctx, m, k, { beeld: BEELD[k.id] }))}

  <section class="menu-onder" aria-label="Goed om te weten">
    <div class="kader" id="allergenen">
      <h2 class="kader__kop">Allergenen</h2>
      <p>${esc(m.allergenen.melding)}</p>
      <p>Heb je een allergie of dieetwens? Bel ons vooraf op ${tel} of zet het bij je reservering, dan houden we er rekening mee. Ben je er al? Vraag het een van onze collega’s, dan vertellen we je precies wat erin zit.</p>
    </div>
    <p>Met 10 personen of meer? Bekijk de <a href="/groepen/">mogelijkheden voor groepen</a>.</p>
  </section>

  <div class="menukaart__cta geen-print">
    <p class="kop kop-3">Zin gekregen?</p>
    <div class="knoppen">${reserveerKnop(ctx, { bron: 'menukaart' })}<a class="knop knop--rand" href="/drankenkaart/">Bekijk de drankenkaart</a></div>
  </div>
</div>`;

  return pagina(ctx, {
    pad: '/menukaart/',
    titel: 'Menukaart: lunchen en dineren in Kerkrade',
    omschrijving: 'Menukaart van Dé Wieëtsjaf in Kerkrade: lunchplankje, Limburgs zuurvlees, Wieëtsjaf burger, diner, borrelhapjes, kids en desserts. Met prijzen.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel), menuJsonLd(ctx)],
    modules: ['menukaart'],
    ogBeeld: '/assets/og/og-menukaart.jpg',
    bodyKlasse: 'pagina-menukaart',
  });
}
