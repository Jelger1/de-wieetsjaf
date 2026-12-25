// Aanmeldblok voor de nieuwsbrief (Over ons en de agenda). Dubbele bevestiging: na het versturen krijgt de bezoeker
// een mail met een link naar /nieuwsbrief/bevestigen/; pas na een klik op de knop daar staat hij op de lijst.
// Op de echte site post het formulier naar de Supabase-functie 'nieuwsbrief-aanmelden' (zie api/lib/nieuwsbrief.mjs),
// lokaal en in de tests naar /api/nieuwsbrief-aanmelden van de dev-server, die niets verstuurt.
// Werkt met js/modules/nieuwsbrief-aanmelden.js (zet die in modules[] van de pagina).
import { esc } from '../lib/html.mjs';
import { isLokaal } from './aanvraag.mjs';

export function nieuwsbriefEndpoint(ctx) {
  return isLokaal(ctx) ? '/api/nieuwsbrief-aanmelden' : ctx.integraties.nieuwsbrief?.aanmeldEndpoint || '/api/nieuwsbrief-aanmelden';
}

/** Staat het aanmelden aan? (data/site.json → nieuwsbrief.aanmelden) */
export const nieuwsbriefAan = (ctx) => Boolean(ctx.site.nieuwsbrief?.aanmelden);

/**
 * @param {object} ctx
 * @param {{ id: string, donker?: boolean, lead?: string }} o  id: uniek voorvoegsel voor de velden op de pagina
 */
export function nieuwsbriefBlok(ctx, { id, donker = false, lead = `Hoor als eerste over ${ctx.beermonday ? 'Beermonday, ' : ''}nieuwe menu’s en evenementen.` }) {
  const s = ctx.site;
  const v = (naam) => `${id}-${naam}`;
  const social = `<a href="${esc(s.social.instagram)}" rel="noopener">Instagram</a> of <a href="${esc(s.social.facebook)}" rel="noopener">Facebook</a>`;
  const kop = `<h2 id="${v('titel')}">Meld je aan voor de nieuwsbrief</h2>`;
  if (!nieuwsbriefAan(ctx)) {
    return `
<section class="sectie${donker ? ' donker' : ''} nieuwsbrief" id="nieuwsbrief" aria-labelledby="${v('titel')}">
  <div class="container stapel">
    <h2 id="${v('titel')}">Als eerste weten wat er speelt?</h2>
    <p class="lead">Nieuws over ${ctx.beermonday ? 'Beermonday, ' : ''}nieuwe menu’s en evenementen delen we op Instagram en Facebook.</p>
    <div class="knoppen"><a class="knop" href="${esc(s.social.instagram)}" rel="noopener">Volg ons op Instagram</a><a class="knop knop--rand" href="${esc(s.social.facebook)}" rel="noopener">Facebook</a></div>
  </div>
</section>`;
  }
  const mail = `mailto:${s.email}?subject=${encodeURIComponent('Aanmelden nieuwsbrief')}`;
  return `
<section class="sectie${donker ? ' donker' : ' vlak nieuwsbrief--licht'} nieuwsbrief" id="nieuwsbrief" aria-labelledby="${v('titel')}">
  <div class="container nieuwsbrief__raster" data-nb-blok>
    <div class="stapel">
      ${kop}
      <p class="lead">${esc(lead)}</p>
    </div>
    <div class="nieuwsbrief__form">
    <form class="nb-form alleen-js" data-nb-aanmelden data-endpoint="${esc(nieuwsbriefEndpoint(ctx))}" novalidate>
      <div class="nb-form__velden">
        <div class="veld"><label for="${v('email')}">E-mailadres</label><input class="invoer" id="${v('email')}" name="email" type="email" autocomplete="email" inputmode="email" maxlength="120" required></div>
        <div class="veld"><label for="${v('voornaam')}">Voornaam <span class="optioneel">(optioneel)</span></label><input type="text" class="invoer" id="${v('voornaam')}" name="voornaam" autocomplete="given-name" maxlength="40"></div>
      </div>
      <div class="aanvraag__val" aria-hidden="true"><label>Laat dit veld leeg <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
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
