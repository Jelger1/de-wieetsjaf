// Kern van het aanmelden voor de nieuwsbrief, met dubbele bevestiging (double opt-in):
//   1. iemand vult op de site zijn e-mailadres (en eventueel voornaam) in;
//   2. hij krijgt een mail met een bevestigingslink naar /nieuwsbrief/bevestigen/?a=<code>;
//   3. pas na een klik op de knop op die pagina komt hij op de lijst (tabel nieuwsbrief_contacten, status 'actief').
// Gebruikt door de Supabase-functie supabase/functions/nieuwsbrief-aanmelden en scripts/dev-server.mjs (lokaal: verstuurt niets).
// Importeert alleen ./aanvraag.mjs (huisstijl van de mails); beide bestanden komen bij het plaatsen naast de functie.
import { ZAAK, KLEUR, aanhef, eenRegel, escHtml, htmlMail } from './aanvraag.mjs';

/** Hoe lang de bevestigingslink werkt (staat ook zo in de mail). */
export const GELDIG_UREN = 72;
const MIN_INVULTIJD_MS = 1500; // e-mailadres invullen gaat snel (automatisch invullen), dus korter dan bij de aanvraag
const LIMIET = { email: 120, voornaam: 40 };
const EMAIL = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[a-z]{2,}$/i;

/** Alleen een voornaam die er als een gewone naam uitziet, anders niets (dan wordt de aanhef 'Hoi,'). */
export function schoneVoornaam(v) {
  const eerste = eenRegel(v).split(' ')[0] || '';
  return /^[\p{L}][\p{L}'’-]{0,24}$/u.test(eerste) ? eerste : '';
}

/** Controleert de invoer. Geeft { waarden, fouten, spam } terug; fouten in gewone taal per veld. */
export function controleerAanmelding(invoer) {
  const i = invoer && typeof invoer === 'object' ? invoer : {};
  const fouten = {};
  // Spamvallen: een verborgen veld en een formulier dat sneller dan 1,5 seconde is verstuurd.
  // 'duur' = hoe lang het formulier open stond, gemeten in de browser (geen tijdstip: de klok van de bezoeker kan afwijken).
  const duur = Number(i.duur);
  const spam = eenRegel(i.website) !== '' || (i.duur != null && i.duur !== '' && Number.isFinite(duur) && duur >= 0 && duur < MIN_INVULTIJD_MS);

  const email = eenRegel(i.email).toLowerCase();
  if (!email) fouten.email = 'Vul je e-mailadres in.';
  else if (email.length > LIMIET.email || !EMAIL.test(email)) fouten.email = 'Dit e-mailadres klopt niet. Kijk het even na.';

  const voornaamRuw = eenRegel(i.voornaam);
  if (voornaamRuw.length > LIMIET.voornaam) fouten.voornaam = `Je voornaam mag maximaal ${LIMIET.voornaam} tekens zijn.`;

  return { waarden: { email, voornaam: schoneVoornaam(voornaamRuw) }, fouten, spam };
}

/** Willekeurige code voor de link (43 tekens) en de hash daarvan: alleen de hash gaat de database in. */
export function maakCode() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export const CODE = /^[A-Za-z0-9_-]{43}$/;
export async function hashCode(code) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** De bevestigingsmail. Bevat alleen gecontroleerde gegevens (een voornaam of niets), nooit vrije tekst. */
export function bevestigMail({ voornaam, link }) {
  const onderwerp = 'Bevestig je aanmelding voor de nieuwsbrief';
  const dagen = GELDIG_UREN / 24;
  const text = [
    aanhef(voornaam),
    '',
    `Fijn dat je je aanmeldt voor de nieuwsbrief van ${ZAAK.naam}! Je hoort dan als eerste over Beermonday, nieuwe menu’s en evenementen.`,
    '',
    'Bevestig je aanmelding via deze link. Pas daarna sta je op de lijst:',
    link,
    '',
    `De link werkt ${dagen} dagen.`,
    '',
    'Heb je je niet aangemeld? Dan hoef je niets te doen. Zonder bevestiging sturen we je niets.',
    '',
    'Groetjes,',
    `Team ${ZAAK.naam}`,
    `${ZAAK.straat}, ${ZAAK.postcodePlaats}`,
  ].join('\n');
  const html = htmlMail(onderwerp, `
<p style="margin:0 0 14px;">${escHtml(aanhef(voornaam))}</p>
<p style="margin:0 0 14px;">Fijn dat je je aanmeldt voor de nieuwsbrief van ${escHtml(ZAAK.naam)}! Je hoort dan als eerste over Beermonday, nieuwe menu’s en evenementen.</p>
<p style="margin:0 0 20px;">Bevestig je aanmelding met de knop hieronder. Pas daarna sta je op de lijst.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px;"><tr><td style="background:${KLEUR.groen};border-radius:4px;">
<a href="${escHtml(link)}" style="display:inline-block;padding:14px 24px;color:${KLEUR.creme};font-weight:bold;text-decoration:none;font-size:16px;">Ja, ik wil de nieuwsbrief</a>
</td></tr></table>
<p style="margin:0 0 14px;font-size:14px;color:#5b5c55;">Werkt de knop niet? Kopieer dan deze link in je browser:<br><a href="${escHtml(link)}" style="color:${KLEUR.groen};word-break:break-all;">${escHtml(link)}</a></p>
<p style="margin:0 0 14px;font-size:14px;color:#5b5c55;">De link werkt ${dagen} dagen. Heb je je niet aangemeld? Dan hoef je niets te doen. Zonder bevestiging sturen we je niets.</p>
<p style="margin:0;">Groetjes,<br>Team ${escHtml(ZAAK.naam)}</p>`);
  return { onderwerp, text, html };
}

/** Het bericht voor Resend. */
export function bevestigBericht({ email, voornaam, link, env = {} }) {
  const m = bevestigMail({ voornaam, link });
  return {
    from: env.NIEUWSBRIEF_AFZENDER || `${ZAAK.naam} <nieuwsbrief@wieetsjaf.nl>`,
    to: [email],
    reply_to: ZAAK.email,
    subject: m.onderwerp,
    text: m.text,
    html: m.html,
    tags: [{ name: 'soort', value: 'nieuwsbrief_bevestigen' }],
  };
}
