// Aanvraagformulier (De Kluis, de zaal en groepen). Volgorde: eerst de plannen (datum, tijd, aantal, waarvoor, wensen), dan wie je bent.
// Op de echte site verstuurt het via de Supabase-functie 'aanvraag' (Resend, zie api/lib/aanvraag.mjs); lokaal en in de
// tests via /api/aanvraag van de dev-server, die niets verstuurt. Lukt versturen niet, dan toont js/modules/aanvraag.js
// een terugval: mailprogramma openen, de aanvraag kopiëren of bellen.
import { esc } from '../lib/html.mjs';
import { SOORTEN } from '../../api/lib/aanvraag.mjs';

/** Lokale preview of test (localhost): formulieren posten dan naar de dev-server, die niets verstuurt. */
export const isLokaal = (ctx) => /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(ctx.basisUrl);

/** Waar het formulier naartoe post: lokaal de dev-server (verstuurt niets), anders de Supabase-functie. */
export function aanvraagEndpoint(ctx) {
  return isLokaal(ctx) ? '/api/aanvraag' : ctx.integraties.aanvraag?.endpoint || '/api/aanvraag';
}

/**
 * @param {object} ctx
 * @param {{ soort: 'kluis'|'zaal'|'groep', id: string, wensenVoorbeeld?: string, standaardDoel?: string }} o
 */
export function aanvraagFormulier(ctx, { soort, id, wensenVoorbeeld = '', standaardDoel = '' }) {
  const s = ctx.site;
  const def = SOORTEN[soort];
  const v = (naam) => `${id}-${naam}`;
  const mail = `mailto:${s.email}?subject=${encodeURIComponent(def.onderwerp)}`;
  const tel = `<a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a>`;
  const teVeel = def.teVeel || `Met meer dan ${def.maxPersonen} personen? Bel ons even, dan kijken we samen wat er kan.`;
  return `
<div class="aanvraag-blok" data-aanvraag-blok>
  <form class="aanvraag alleen-js" data-aanvraag data-endpoint="${esc(aanvraagEndpoint(ctx))}" data-onderwerp="${esc(def.onderwerp)}" data-email="${esc(s.email)}" novalidate>
    <input type="hidden" name="soort" value="${esc(soort)}">
    <div class="aanvraag__raster aanvraag__plannen">
      <div class="veld"><label for="${v('datum')}">Datum</label><input class="invoer" id="${v('datum')}" name="datum" type="date" required data-ongeldig="Kies een datum vanaf vandaag."></div>
      <div class="veld"><label for="${v('tijd')}">Hoe laat? <span class="optioneel">(optioneel)</span></label><input class="invoer" id="${v('tijd')}" name="tijd" type="time" step="900"></div>
      <div class="veld"><label for="${v('aantal')}">Aantal personen${def.teVeel ? ` <span class="optioneel">(max. ${def.maxPersonen})</span>` : ''}</label><input class="invoer" id="${v('aantal')}" name="aantal" type="number" inputmode="numeric" min="1" max="${def.maxPersonen}" required data-te-veel="${esc(teVeel)}"></div>
    </div>
    <fieldset class="filters aanvraag__doel" role="radiogroup" data-label="waarvoor je komt">
      <legend>Waarvoor?</legend>
      ${def.doelen.map((d) => `<label class="filter"><input type="radio" name="doel" value="${esc(d)}" required${d === standaardDoel ? ' checked' : ''}><span>${esc(d)}</span></label>`).join('')}
    </fieldset>
    <div class="veld"><label for="${v('wensen')}">Wensen <span class="optioneel">(optioneel)</span></label><textarea class="invoer aanvraag__wensen" id="${v('wensen')}" name="wensen" rows="2" maxlength="2000" data-meegroeien${wensenVoorbeeld ? ` placeholder="${esc(wensenVoorbeeld)}"` : ''}></textarea></div>
    <div class="aanvraag__raster aanvraag__wie">
      <div class="veld"><label for="${v('naam')}">Naam</label><input type="text" class="invoer" id="${v('naam')}" name="naam" autocomplete="name" maxlength="80" required></div>
      <div class="veld"><label for="${v('email')}">E-mail</label><input class="invoer" id="${v('email')}" name="email" type="email" autocomplete="email" inputmode="email" maxlength="120" required data-ongeldig="Dit e-mailadres klopt niet. Kijk het even na."></div>
      <div class="veld"><label for="${v('tel')}">Telefoon <span class="optioneel">(optioneel)</span></label><input class="invoer" id="${v('tel')}" name="telefoon" type="tel" autocomplete="tel" maxlength="30"></div>
    </div>
    <div class="aanvraag__val" aria-hidden="true"><label>Laat dit veld leeg <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
    <p class="aanvraag__fout" role="alert" data-aanvraag-fout hidden></p>
    <div class="knoppen"><button class="knop" type="submit" data-tekst-bezig="Versturen…">${esc(def.knop)}</button></div>
    <p class="klein">Vrijblijvend: het is nog geen reservering. We nemen zo snel mogelijk contact met je op. Lees in de <a href="/privacy/">privacyverklaring</a> wat we met je gegevens doen.</p>
  </form>

  <div class="aanvraag-uitslag aanvraag-uitslag--klaar" data-aanvraag-klaar role="status" tabindex="-1" hidden>
    <p class="aanvraag-uitslag__kop"><span class="aanvraag-uitslag__vink" aria-hidden="true"></span><span>Bedankt<span data-veld="voornaam"></span>! Je aanvraag is verstuurd.</span></p>
    <p data-bevestiging-ok>We hebben een bevestiging gestuurd naar <strong data-veld="email"></strong>. Zie je niets? Kijk dan even in je spam.</p>
    <p data-bevestiging-mislukt hidden>Je aanvraag is bij ons binnen, maar de bevestiging naar <strong data-veld="email"></strong> kwam niet aan. Klopt dat adres niet? Bel ons dan even op ${tel}.</p>
    <p>Dit is nog geen definitieve reservering. We nemen zo snel mogelijk contact met je op om alles rond te maken.</p>
  </div>

  <div class="aanvraag-uitslag aanvraag-uitslag--mislukt" data-aanvraag-mislukt tabindex="-1" hidden>
    <p class="aanvraag-uitslag__kop">Versturen lukt nu even niet</p>
    <p>Je aanvraag staat hieronder klaar. Stuur hem per mail naar <a href="${esc(mail)}">${esc(s.email)}</a> of bel ons op ${tel}.</p>
    <label class="sr-only" for="${v('tekst')}">Je aanvraag</label>
    <textarea class="invoer aanvraag-uitslag__tekst" id="${v('tekst')}" rows="9" readonly data-aanvraag-tekst></textarea>
    <div class="knoppen">
      <button class="knop" type="button" data-aanvraag-kopieer>Kopieer je aanvraag</button>
      <a class="knop knop--rand" href="${esc(mail)}" data-aanvraag-mailto>Open in je mailprogramma</a>
    </div>
    <p class="klein" data-aanvraag-gekopieerd role="status" hidden>Gekopieerd. Plak hem in een mail aan ${esc(s.email)}.</p>
    <p class="klein"><button class="linkknop" type="button" data-aanvraag-opnieuw>Terug naar het formulier</button></p>
  </div>

  <noscript><p><a class="knop" href="${esc(mail)}">Mail je aanvraag</a></p><p class="klein">Vermeld je naam, de datum, het aantal personen en waarvoor je komt. Of bel ${tel}.</p></noscript>
</div>`;
}
