// Aanvraagformulier (De Kluis en groepen). Verstuurt via /api/aanvraag (Resend, zie api/lib/aanvraag.mjs).
// Lukt versturen niet (bijvoorbeeld op een host zonder server), dan toont js/modules/aanvraag.js een terugval:
// mailprogramma openen, de aanvraag kopiëren of bellen.
import { esc } from '../lib/html.mjs';
import { SOORTEN } from '../../api/lib/aanvraag.mjs';

/**
 * @param {object} ctx
 * @param {{ soort: 'kluis'|'groep', id: string, wensenVoorbeeld?: string, standaardDoel?: string }} o
 */
export function aanvraagFormulier(ctx, { soort, id, wensenVoorbeeld = '', standaardDoel = '' }) {
  const s = ctx.site;
  const def = SOORTEN[soort];
  const v = (naam) => `${id}-${naam}`;
  const mail = `mailto:${s.email}?subject=${encodeURIComponent(def.onderwerp)}`;
  const tel = `<a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a>`;
  return `
<div class="aanvraag-blok" data-aanvraag-blok>
  <form class="aanvraag alleen-js" data-aanvraag data-onderwerp="${esc(def.onderwerp)}" data-email="${esc(s.email)}" novalidate>
    <input type="hidden" name="soort" value="${esc(soort)}">
    <div class="aanvraag__raster">
      <div class="veld"><label for="${v('naam')}">Naam</label><input class="invoer" id="${v('naam')}" name="naam" autocomplete="name" maxlength="80" required></div>
      <div class="veld"><label for="${v('email')}">E-mail</label><input class="invoer" id="${v('email')}" name="email" type="email" autocomplete="email" inputmode="email" maxlength="120" required></div>
      <div class="veld"><label for="${v('tel')}">Telefoon <span class="optioneel">(optioneel)</span></label><input class="invoer" id="${v('tel')}" name="telefoon" type="tel" autocomplete="tel" maxlength="30"></div>
      <div class="veld"><label for="${v('aantal')}">Aantal personen</label><input class="invoer" id="${v('aantal')}" name="aantal" type="number" inputmode="numeric" min="1" max="${def.maxPersonen}" required></div>
      <div class="veld"><label for="${v('datum')}">Datum</label><input class="invoer" id="${v('datum')}" name="datum" type="date" required></div>
      <div class="veld"><label for="${v('tijd')}">Hoe laat ongeveer? <span class="optioneel">(optioneel)</span></label><input class="invoer" id="${v('tijd')}" name="tijd" type="time" step="900"></div>
      <div class="veld aanvraag__breed"><label for="${v('doel')}">Waarvoor?</label><select class="invoer" id="${v('doel')}" name="doel">${def.doelen.map((d) => `<option${d === standaardDoel ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select></div>
    </div>
    <div class="veld"><label for="${v('wensen')}">Wensen <span class="optioneel">(optioneel)</span></label><textarea class="invoer" id="${v('wensen')}" name="wensen" rows="4" maxlength="2000"${wensenVoorbeeld ? ` placeholder="${esc(wensenVoorbeeld)}"` : ''}></textarea></div>
    <div class="aanvraag__val" aria-hidden="true"><label>Laat dit veld leeg <input name="website" tabindex="-1" autocomplete="off"></label></div>
    <p class="aanvraag__fout" role="alert" data-aanvraag-fout hidden></p>
    <div class="knoppen"><button class="knop" type="submit" data-tekst-bezig="Versturen…">Aanvraag versturen</button></div>
    <p class="klein">Je krijgt meteen een bevestiging per mail. Dit is nog geen definitieve reservering: we nemen contact met je op om het rond te maken. Lees in de <a href="/privacy/">privacyverklaring</a> wat we met je gegevens doen.</p>
  </form>

  <div class="aanvraag-uitslag aanvraag-uitslag--klaar" data-aanvraag-klaar role="status" tabindex="-1" hidden>
    <p class="aanvraag-uitslag__kop"><span class="aanvraag-uitslag__vink" aria-hidden="true"></span>Bedankt<span data-veld="voornaam"></span>! Je aanvraag is verstuurd.</p>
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
