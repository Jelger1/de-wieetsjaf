// Aanvraagformulier (De Kluis, de zaal en groepen). Twee groepen: 'Je plannen' en 'Je gegevens'. Klopt er iets niet, dan
// staat dat in één zin bij het veld zelf.
// Op de echte site verstuurt het via de Supabase-functie 'aanvraag' (Resend, zie api/lib/aanvraag.mjs); lokaal en in de
// tests via /api/aanvraag van de dev-server, die niets verstuurt. Lukt versturen niet, dan toont js/modules/aanvraag.js
// een terugval: mailprogramma openen, de aanvraag kopiëren of bellen.
import { esc } from '../lib/html.mjs';
import { veld, foutregel, optioneel } from './velden.mjs';
import { SOORTEN } from '../../api/lib/aanvraag.mjs';

/** Lokale preview of test (localhost): formulieren posten dan naar de dev-server, die niets verstuurt. */
export const isLokaal = (ctx) => /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(ctx.basisUrl);

/** Waar het formulier naartoe post: lokaal de dev-server (verstuurt niets), anders de Supabase-functie. */
export function aanvraagEndpoint(ctx) {
  return isLokaal(ctx) ? '/api/aanvraag' : ctx.integraties.aanvraag?.endpoint || '/api/aanvraag';
}

/**
 * @param {object} ctx
 * @param {{ soort: 'kluis'|'zaal'|'groep', id: string, wensenVoorbeeld?: string, datumUitleg?: string }} o
 */
export function aanvraagFormulier(ctx, { soort, id, wensenVoorbeeld = '', datumUitleg = '' }) {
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
    <div class="aanvraag__groep" role="group" aria-labelledby="${v('plannen')}">
      <h3 class="aanvraag__titel" id="${v('plannen')}">Je plannen</h3>
      <div class="aanvraag__raster aanvraag__plannen">
        ${veld(v('datum'), 'datum', 'Datum', 'type="date" required data-leeg="Kies een datum." data-ongeldig="Kies een datum vanaf vandaag."')}
        ${veld(v('tijd'), 'tijd', `Tijd ${optioneel}`, 'type="time" step="900"')}
        ${veld(v('aantal'), 'aantal', `Aantal personen${def.teVeel ? ` <span class="optioneel">(max. ${def.maxPersonen})</span>` : ''}`, `type="number" inputmode="numeric" min="1" max="${def.maxPersonen}" required data-leeg="Vul in met hoeveel jullie komen." data-te-veel="${esc(teVeel)}"`)}
      </div>${datumUitleg ? `
      <p class="klein aanvraag__uitleg">${esc(datumUitleg)}</p>` : ''}
      <fieldset class="filters aanvraag__doel" role="radiogroup" aria-describedby="${v('doel')}-fout" data-leeg="Kies waarvoor je komt.">
        <legend>Waarvoor?</legend>
        ${def.doelen.map((d) => `<label class="filter"><input type="radio" name="doel" value="${esc(d)}" required><span>${esc(d)}</span></label>`).join('')}
        ${foutregel(v('doel'))}
      </fieldset>
      <div class="veld"><label for="${v('wensen')}">Wensen ${optioneel}</label><textarea class="invoer aanvraag__wensen" id="${v('wensen')}" name="wensen" rows="2" maxlength="2000" aria-describedby="${v('wensen')}-fout" data-meegroeien${wensenVoorbeeld ? ` placeholder="${esc(wensenVoorbeeld)}"` : ''}></textarea>${foutregel(v('wensen'))}</div>
    </div>
    <div class="aanvraag__groep" role="group" aria-labelledby="${v('gegevens')}">
      <h3 class="aanvraag__titel" id="${v('gegevens')}">Je gegevens</h3>
      <div class="aanvraag__raster aanvraag__wie">
        ${veld(v('naam'), 'naam', 'Naam', 'type="text" autocomplete="name" maxlength="80" required data-leeg="Vul je naam in."')}
        ${veld(v('email'), 'email', 'E-mail', 'type="email" autocomplete="email" inputmode="email" maxlength="120" pattern="[^\\s@]+@[^\\s@]+\\.[A-Za-z]{2,}" required data-leeg="Vul je e-mailadres in." data-ongeldig="Dit e-mailadres klopt niet. Kijk het even na."')}
        ${veld(v('telefoon'), 'telefoon', `Telefoon ${optioneel}`, 'type="tel" autocomplete="tel" maxlength="30" pattern="[0-9+\\(\\)\\s.\\-]{6,}" data-ongeldig="Dit telefoonnummer klopt niet."')}
      </div>
    </div>
    <div class="aanvraag__val" aria-hidden="true"><label>Laat dit veld leeg <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
    <div class="aanvraag__slot">
      <p class="aanvraag__fout" role="alert" data-aanvraag-fout hidden></p>
      <button class="knop" type="submit" data-tekst-bezig="Versturen…">${esc(def.knop)}</button>
      <p class="klein">Dit is nog geen reservering. In de <a href="/privacy/">privacyverklaring</a> lees je wat we met je gegevens doen.</p>
    </div>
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
