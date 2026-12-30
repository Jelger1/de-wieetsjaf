// Aanmeldblok voor de nieuwsbrief (onder de agenda). Dubbele bevestiging: na het versturen krijgt de bezoeker
// een mail met een link naar /nieuwsbrief/bevestigen/; pas na een klik op de knop daar staat hij op de lijst.
// Op de echte site post het formulier naar de Supabase-functie 'nieuwsbrief-aanmelden' (zie api/lib/nieuwsbrief.mjs),
// lokaal en in de tests naar /api/nieuwsbrief-aanmelden van de dev-server, die niets verstuurt.
// Werkt met js/modules/nieuwsbrief-aanmelden.js (zet die in modules[] van de pagina).
import { esc, icoon } from '../lib/html.mjs';
import { isLokaal } from './aanvraag.mjs';
import { veld, optioneel } from './velden.mjs';

const EMAIL = 'type="email" autocomplete="email" inputmode="email" maxlength="120" pattern="[^\\s@]+@[^\\s@]+\\.[A-Za-z]{2,}" required data-leeg="Vul je e-mailadres in." data-ongeldig="Dit e-mailadres klopt niet. Kijk het even na."';
const VAL = '<div class="aanvraag__val" aria-hidden="true"><label>Laat dit veld leeg <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>';

export function nieuwsbriefEndpoint(ctx) {
  return isLokaal(ctx) ? '/api/nieuwsbrief-aanmelden' : ctx.integraties.nieuwsbrief?.aanmeldEndpoint || '/api/nieuwsbrief-aanmelden';
}

/** Staat het aanmelden aan? (data/site.json → nieuwsbrief.aanmelden) */
export const nieuwsbriefAan = (ctx) => Boolean(ctx.site.nieuwsbrief?.aanmelden);

/**
 * @param {object} ctx
 * @param {{ id: string, lead?: string }} o  id: uniek voorvoegsel voor de velden op de pagina
 */
export function nieuwsbriefBlok(ctx, { id, lead = `Hoor als eerste over ${ctx.beermonday ? 'Beermonday, ' : ''}nieuwe menu’s en evenementen.` }) {
  const s = ctx.site;
  const v = (naam) => `${id}-${naam}`;
  const social = `<a href="${esc(s.social.instagram)}" rel="noopener">Instagram</a> of <a href="${esc(s.social.facebook)}" rel="noopener">Facebook</a>`;
  const kop = `<h2 id="${v('titel')}">Meld je aan voor de nieuwsbrief</h2>`;
  if (!nieuwsbriefAan(ctx)) {
    return `
<section class="sectie nieuwsbrief" id="nieuwsbrief" aria-labelledby="${v('titel')}">
  <div class="container stapel">
    <h2 id="${v('titel')}">Als eerste weten wat er speelt?</h2>
    <p class="lead">Nieuws over ${ctx.beermonday ? 'Beermonday, ' : ''}nieuwe menu’s en evenementen delen we op Instagram en Facebook.</p>
    <div class="knoppen"><a class="knop" href="${esc(s.social.instagram)}" rel="noopener">Volg ons op Instagram</a><a class="knop knop--rand" href="${esc(s.social.facebook)}" rel="noopener">Facebook</a></div>
  </div>
</section>`;
  }
  const mail = `mailto:${s.email}?subject=${encodeURIComponent('Aanmelden nieuwsbrief')}`;
  return `
<section class="sectie vlak nieuwsbrief" id="nieuwsbrief" aria-labelledby="${v('titel')}">
  <div class="container nieuwsbrief__raster" data-nb-blok>
    <div class="stapel">
      ${kop}
      <p class="lead">${esc(lead)}</p>
    </div>
    <div class="nieuwsbrief__form">
    <form class="nb-form alleen-js" data-nb-aanmelden data-endpoint="${esc(nieuwsbriefEndpoint(ctx))}" novalidate>
      <div class="nb-form__velden">
        ${veld(v('email'), 'email', 'E-mailadres', EMAIL)}
        ${veld(v('voornaam'), 'voornaam', `Voornaam ${optioneel}`, 'type="text" autocomplete="given-name" maxlength="40"')}
      </div>
      ${VAL}
      <p class="nb-form__fout" role="alert" data-nb-fout hidden></p>
      <div class="knoppen"><button class="knop" type="submit" data-tekst-bezig="Even geduld…">Aanmelden</button></div>
      <p class="klein">Je krijgt eerst een mail om je aanmelding te bevestigen. Afmelden kan altijd, met de link onderaan elke nieuwsbrief. Lees in de <a href="/privacy/">privacyverklaring</a> wat we met je gegevens doen.</p>
    </form>
    <div class="aanvraag-uitslag nb-klaar" data-nb-klaar role="status" tabindex="-1" hidden>
      <p class="aanvraag-uitslag__kop"><span class="aanvraag-uitslag__vink" aria-hidden="true"></span>Check je mail</p>
      <p>We hebben een mail gestuurd naar <strong data-veld="email"></strong>. Klik op de knop in die mail om je aanmelding te bevestigen. Pas dan sta je op de lijst.</p>
      <p class="klein">Zie je niets binnen een paar minuten? Kijk dan even in je spam.</p>
    </div>
    <noscript><p>Aanmelden kan ook per mail: stuur een mailtje naar <a href="${esc(mail)}">${esc(s.email)}</a>.</p></noscript>
    <p class="klein nb-social">Liever via social media? Volg ons op ${social}.</p>
    </div>
  </div>
</section>`;
}

// Hier geen popup: waar je iets invult of een keuze maakt (reserveren, een aanvraag, de gondel), waar het formulier al
// staat, op pagina's waar je iets naleest of via een persoonlijke link komt, en bij een wandelroute die je loopt.
const RUSTIG = /^\/(reserveren|privacy|cookies|toegankelijkheid|voorwaarden|werken-bij|wandelen\/[^/]+)\//;
const MET_FORMULIER = /data-aanvraag-blok|data-nb-aanmelden|gondel-opties/;

/**
 * De popup voor de nieuwsbrief, klaar in de pagina. Hij komt pas na een tijdje (js/modules/nieuwsbrief-popup.js).
 * Aan of uit: data/site.json → nieuwsbrief.popup.
 */
export function nieuwsbriefPopup(ctx, { pad, inhoud, noindex }) {
  if (!nieuwsbriefAan(ctx) || !ctx.site.nieuwsbrief.popup || noindex || RUSTIG.test(pad) || MET_FORMULIER.test(inhoud)) return '';
  return `
<template data-nb-popup>
<aside class="nb-popup donker" aria-labelledby="nb-popup-titel" data-nb-blok>
  <button type="button" class="nb-popup__sluit" data-nb-sluit aria-label="Sluiten">${icoon('sluiten')}</button>
  <form class="nb-popup__form" data-nb-aanmelden data-endpoint="${esc(nieuwsbriefEndpoint(ctx))}" novalidate>
    <h2 class="kop-3" id="nb-popup-titel">Ontvang onze nieuwsbrief</h2>
    <p>Hoor als eerste over nieuwe menu’s${ctx.beermonday ? ', evenementen en Beermonday' : ' en evenementen'}.</p>
    <div class="nb-popup__regel">
      ${veld('nb-popup-email', 'email', 'E-mailadres', EMAIL)}
      <button class="knop" type="submit" data-tekst-bezig="Even geduld…">Aanmelden</button>
    </div>
    ${VAL}
    <p class="nb-form__fout" role="alert" data-nb-fout hidden></p>
    <p class="nb-popup__klein">Je krijgt eerst een mail om te bevestigen. Afmelden kan altijd. <a href="/privacy/">Privacy</a></p>
  </form>
  <div class="nb-popup__klaar" data-nb-klaar role="status" tabindex="-1" hidden>
    <p class="kop-3">Check je mail</p>
    <p>Klik op de knop in de mail aan <strong data-veld="email"></strong>. Pas dan sta je op de lijst.</p>
    <p class="nb-popup__klein">Niets te zien? Kijk even in je spam.</p>
    <button type="button" class="knop" data-nb-sluit>Sluiten</button>
  </div>
</aside>
</template>`;
}
