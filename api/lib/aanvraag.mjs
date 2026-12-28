// Kern van het aanvraagformulier (De Kluis, de zaal en groepen).
// Gebruikt door de Supabase-functie supabase/functions/aanvraag (de echte site) en scripts/dev-server.mjs (lokaal: verstuurt niets).
//
// Per aanvraag gaan er twee mails via Resend:
//   1. naar de zaak (AANVRAAG_NAAR), met 'antwoorden' naar de gast;
//   2. een bevestiging naar de gast, met 'antwoorden' naar de zaak.
// De bevestiging bevat alleen gecontroleerde velden (datum, tijd, aantal, keuze), nooit vrije tekst van de gast:
// zo kan niemand het formulier gebruiken om eigen teksten naar andermans mailadres te sturen.
//
// Geheimen van de functie (zet scripts/beheer/installeer.mjs): RESEND_API_KEY, en optioneel AANVRAAG_NAAR
// (standaard info@wieetsjaf.nl; tot de livegang het adres van JelgersDesign) en AANVRAAG_AFZENDER.
// Dit bestand importeert niets: het wordt ongewijzigd naast de Supabase-functies geplaatst (ook naast nieuwsbrief-aanmelden,
// die de huisstijl van de mails hieruit gebruikt).

/** Gegevens van de zaak in de mails. Een unittest controleert dat dit gelijk is aan data/site.json. */
export const ZAAK = {
  naam: 'Dé Wieëtsjaf',
  email: 'info@wieetsjaf.nl',
  telefoon: '045 888 85 42',
  telefoonE164: '+31458888542',
  straat: 'Markt 47',
  postcodePlaats: '6461 ED Kerkrade',
};

export const SOORTEN = {
  kluis: {
    naam: 'De Kluis',
    onderwerp: 'Aanvraag De Kluis',
    doelen: ['Vergadering of overleg', 'Proeverij (bier of wijn)', 'Groepsuitje', 'Besloten feest', 'Iets anders'],
    maxPersonen: 25, // eigenaar 15-12-2026: De Kluis is voor 25 personen
    teVeel: 'De Kluis is voor maximaal 25 personen. Met meer mensen? Kijk bij De zaal of bel ons even.',
    knop: 'Vraag De Kluis aan',
  },
  zaal: {
    naam: 'De zaal',
    onderwerp: 'Aanvraag De zaal',
    doelen: ['Feest', 'Repetitie', 'Vergadering of bijeenkomst', 'Iets anders'],
    maxPersonen: 75, // eigenaar 28-12-2026: staand 75, zittend 45
    teVeel: 'In de zaal passen maximaal 75 personen. Met meer mensen? Bel ons even.',
    knop: 'Vraag de zaal aan',
  },
  groep: {
    naam: 'Met een groep',
    onderwerp: 'Aanvraag groep',
    doelen: ['Etentje met familie of vrienden', 'Vereniging', 'Bedrijfsfeest of borrel', 'Zakelijke lunch of diner', 'Iets anders'],
    oudeDoelen: ['Bedrijfsfeest of kerstborrel'], // stond tot eind december 2026 op de site; wie die pagina nog open heeft, kan gewoon versturen
    maxPersonen: 250,
    knop: 'Vraag een plek voor je groep aan',
  },
};

const LIMIET = { naam: 80, email: 120, telefoon: 30, wensen: 2000 };
const MIN_INVULTIJD_MS = 2000;

const vandaagIso = (nu) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(nu);

export function datumTekst(iso) {
  const [j, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(j, m - 1, d)));
}

const tekst = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
export const eenRegel = (v) => tekst(v).replace(/\s+/g, ' ').trim();

/**
 * Controleert de invoer. Geeft { waarden, fouten, spam } terug.
 * fouten: { veldnaam: 'melding' } in gewone taal; leeg object = alles goed.
 */
export function controleer(invoer, nu = new Date()) {
  const i = invoer && typeof invoer === 'object' ? invoer : {};
  const fouten = {};
  const soort = eenRegel(i.soort);
  const def = SOORTEN[soort];
  if (!def) return { waarden: null, fouten: { soort: 'Onbekend soort aanvraag.' }, spam: false };

  // Spamvallen: een verborgen veld dat mensen niet zien, en een formulier dat binnen 2 seconden is ingevuld
  // 'duur' = hoe lang het formulier open stond (gemeten in de browser). Bewust geen tijdstip: loopt de klok van de gast
  // voor, dan zou een echte aanvraag anders als spam worden weggegooid.
  const duur = Number(i.duur);
  const spam = eenRegel(i.website) !== '' || (i.duur != null && i.duur !== '' && Number.isFinite(duur) && duur >= 0 && duur < MIN_INVULTIJD_MS);

  const naam = eenRegel(i.naam);
  if (naam.length < 2) fouten.naam = 'Vul je naam in.';
  else if (naam.length > LIMIET.naam) fouten.naam = `Je naam mag maximaal ${LIMIET.naam} tekens zijn.`;

  const email = eenRegel(i.email).toLowerCase();
  if (!email) fouten.email = 'Vul je e-mailadres in.';
  else if (email.length > LIMIET.email || !/^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[a-z]{2,}$/i.test(email)) fouten.email = 'Dit e-mailadres klopt niet. Kijk het even na.';

  const telefoon = eenRegel(i.telefoon);
  if (telefoon && (telefoon.length > LIMIET.telefoon || !/^[0-9+()\s.-]{6,}$/.test(telefoon))) fouten.telefoon = 'Dit telefoonnummer klopt niet.';

  const datum = eenRegel(i.datum);
  const vandaag = vandaagIso(nu);
  const maxDatum = `${Number(vandaag.slice(0, 4)) + 2}${vandaag.slice(4)}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || Number.isNaN(Date.parse(`${datum}T12:00:00Z`)) || new Date(`${datum}T12:00:00Z`).toISOString().slice(0, 10) !== datum) fouten.datum = 'Kies een datum.';
  else if (datum < vandaag) fouten.datum = 'Deze datum is al geweest.';
  else if (datum > maxDatum) fouten.datum = 'Zo ver vooruit plannen we nog niet. Bel ons even.';

  const tijd = eenRegel(i.tijd);
  if (tijd && !/^([01]\d|2[0-3]):[0-5]\d$/.test(tijd)) fouten.tijd = 'Deze tijd klopt niet.';

  const aantal = Number(eenRegel(i.aantal));
  if (!Number.isInteger(aantal) || aantal < 1) fouten.aantal = 'Vul het aantal personen in.';
  else if (aantal > def.maxPersonen) fouten.aantal = def.teVeel || `Met meer dan ${def.maxPersonen} personen? Bel ons even, dan kijken we samen wat er kan.`;

  const doel = eenRegel(i.doel);
  if (!def.doelen.includes(doel) && !def.oudeDoelen?.includes(doel)) fouten.doel = 'Kies waarvoor je komt.';

  const wensen = tekst(i.wensen).replace(/\r\n?/g, '\n').trim();
  if (wensen.length > LIMIET.wensen) fouten.wensen = `Je wensen mogen maximaal ${LIMIET.wensen} tekens zijn.`;

  return { waarden: { soort, naam, email, telefoon, datum, tijd, aantal, doel, wensen }, fouten, spam };
}

// ---------- mails ----------

export const escHtml = (s) => tekst(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Voornaam alleen als die er als een gewone naam uitziet; anders een algemene aanhef. */
export function aanhef(naam) {
  const voornaam = eenRegel(naam).split(' ')[0];
  return /^[\p{L}][\p{L}'’-]{0,24}$/u.test(voornaam) ? `Hoi ${voornaam},` : 'Hoi,';
}

function samenvatting(w) {
  const def = SOORTEN[w.soort];
  return [
    ['Waarvoor', `${def.naam}: ${w.doel}`],
    ['Datum', datumTekst(w.datum)],
    w.tijd ? ['Hoe laat', `ongeveer ${w.tijd.replace(':', '.')} uur`] : null,
    ['Aantal personen', String(w.aantal)],
  ].filter(Boolean);
}

export const KLEUR = { groen: '#11271b', creme: '#f5e6c5', papier: '#f1eee7', inkt: '#30312c', lijn: '#c9bfae', goud: '#d0a550' };

export function htmlMail(kop, blokken) {
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escHtml(kop)}</title></head>
<body style="margin:0;padding:0;background:${KLEUR.papier};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${KLEUR.papier};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:6px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:${KLEUR.inkt};font-size:16px;line-height:1.55;">
<tr><td style="background:${KLEUR.groen};padding:22px 28px;color:${KLEUR.creme};font-weight:bold;font-size:20px;letter-spacing:2px;text-transform:uppercase;">${escHtml(ZAAK.naam)}</td></tr>
<tr><td style="padding:28px;">${blokken}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid ${KLEUR.lijn};font-size:13px;color:#5b5c55;">${escHtml(ZAAK.naam)} · ${escHtml(ZAAK.straat)}, ${escHtml(ZAAK.postcodePlaats)} · <a href="tel:${ZAAK.telefoonE164}" style="color:#5b5c55;white-space:nowrap;">${escHtml(ZAAK.telefoon)}</a></td></tr>
</table></td></tr></table></body></html>`;
}

const tabel = (rijen) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:8px 0 20px;border-collapse:collapse;">${rijen.map(([k, v]) => `<tr><td style="padding:7px 12px 7px 0;border-bottom:1px solid ${KLEUR.lijn};color:#5b5c55;white-space:nowrap;vertical-align:top;">${escHtml(k)}</td><td style="padding:7px 0;border-bottom:1px solid ${KLEUR.lijn};font-weight:bold;">${escHtml(v)}</td></tr>`).join('')}</table>`;

export function mailVoorZaak(w) {
  const def = SOORTEN[w.soort];
  const rijen = [
    ['Naam', w.naam],
    ['E-mail', w.email],
    w.telefoon ? ['Telefoon', w.telefoon] : null,
    ...samenvatting(w),
  ].filter(Boolean);
  const onderwerp = `${def.onderwerp}: ${datumTekst(w.datum)}, ${w.aantal} personen (${w.naam})`;
  const text = [
    `Nieuwe aanvraag via de website (${def.naam}).`,
    '',
    ...rijen.map(([k, v]) => `${k}: ${v}`),
    w.wensen ? `\nWensen:\n${w.wensen}` : null,
    '',
    `Antwoorden op deze mail gaat naar ${w.email}. De gast heeft automatisch een ontvangstbevestiging gekregen.`,
  ].filter((r) => r !== null).join('\n');
  const html = htmlMail(onderwerp, `
<p style="margin:0 0 6px;font-size:13px;letter-spacing:1px;text-transform:uppercase;color:#5b5c55;">Nieuwe aanvraag via de website</p>
<h1 style="margin:0 0 12px;font-size:22px;color:${KLEUR.groen};">${escHtml(def.naam)}: ${escHtml(datumTekst(w.datum))}, ${escHtml(String(w.aantal))} personen</h1>
${tabel(rijen)}
${w.wensen ? `<p style="margin:0 0 4px;font-weight:bold;">Wensen</p><p style="margin:0 0 20px;white-space:pre-wrap;">${escHtml(w.wensen)}</p>` : ''}
<p style="margin:0;font-size:14px;color:#5b5c55;">Antwoorden op deze mail gaat naar ${escHtml(w.email)}. De gast heeft automatisch een ontvangstbevestiging gekregen.</p>`);
  return { onderwerp, text, html };
}

export function mailVoorGast(w) {
  const onderwerp = `We hebben je aanvraag ontvangen | ${ZAAK.naam}`;
  const rijen = samenvatting(w);
  const text = [
    aanhef(w.naam),
    '',
    'Bedankt voor je aanvraag! We hebben hem goed ontvangen.',
    '',
    ...rijen.map(([k, v]) => `${k}: ${v}`),
    '',
    'Let op: dit is nog geen definitieve reservering. We nemen zo snel mogelijk contact met je op om alles rond te maken.',
    '',
    `Iets wijzigen of een vraag? Antwoord gewoon op deze mail of bel ${ZAAK.telefoon}.`,
    '',
    'Groetjes,',
    `Team ${ZAAK.naam}`,
    `${ZAAK.straat}, ${ZAAK.postcodePlaats}`,
  ].join('\n');
  const html = htmlMail(onderwerp, `
<p style="margin:0 0 14px;">${escHtml(aanhef(w.naam))}</p>
<p style="margin:0 0 14px;">Bedankt voor je aanvraag! We hebben hem goed ontvangen.</p>
${tabel(rijen)}
<p style="margin:0 0 14px;padding:12px 14px;background:${KLEUR.papier};border-left:4px solid ${KLEUR.goud};"><strong>Let op:</strong> dit is nog geen definitieve reservering. We nemen zo snel mogelijk contact met je op om alles rond te maken.</p>
<p style="margin:0 0 14px;">Iets wijzigen of een vraag? Antwoord gewoon op deze mail of bel <a href="tel:${ZAAK.telefoonE164}" style="color:${KLEUR.groen};font-weight:bold;">${escHtml(ZAAK.telefoon)}</a>.</p>
<p style="margin:0;">Groetjes,<br>Team ${escHtml(ZAAK.naam)}</p>`);
  return { onderwerp, text, html };
}

// ---------- versturen ----------

async function sleutelVan(w) {
  const data = new TextEncoder().encode(JSON.stringify([w.soort, w.naam, w.email, w.datum, w.tijd, w.aantal, w.doel, w.wensen]));
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function resend(env, fetchImpl, bericht, idempotentie) {
  const r = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      ...(idempotentie ? { 'Idempotency-Key': idempotentie } : {}),
    },
    body: JSON.stringify(bericht),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}`);
  return r.json().catch(() => ({}));
}

/** Eenvoudige rem per IP-adres (per server-instantie): maximaal 5 aanvragen per 10 minuten.
 *  Na die 10 minuten wordt het IP-adres weer vergeten (zie de privacyverklaring). */
export function maakRem({ max = 5, venster = 10 * 60 * 1000 } = {}) {
  const log = new Map();
  const rem = (sleutel, nu = Date.now()) => {
    for (const [k, tijden] of log) if (nu - tijden[tijden.length - 1] >= venster) log.delete(k);
    const recent = (log.get(sleutel) || []).filter((t) => nu - t < venster);
    if (recent.length >= max) { log.set(sleutel, recent); return false; }
    recent.push(nu); log.set(sleutel, recent);
    if (log.size > 5000) log.clear();
    return true;
  };
  rem.aantalAdressen = () => log.size;
  return rem;
}

/**
 * Verwerkt een aanvraag. Antwoord: { status, body }.
 * opties.versturen === false: stelt de mails op maar verstuurt niets (lokaal en in de tests).
 */
export async function verwerkAanvraag(invoer, { env = {}, fetchImpl = fetch, versturen = true, nu = new Date() } = {}) {
  const { waarden: w, fouten, spam } = controleer(invoer, nu);
  if (Object.keys(fouten).length) return { status: 422, body: { ok: false, fouten } };
  // Spam: doe alsof het gelukt is, maar verstuur niets
  if (spam) return { status: 200, body: { ok: true, bevestiging: true } };

  const zaak = mailVoorZaak(w);
  const gast = mailVoorGast(w);
  const naar = env.AANVRAAG_NAAR || ZAAK.email;
  const afzender = env.AANVRAAG_AFZENDER || `${ZAAK.naam} <aanvraag@wieetsjaf.nl>`;
  const berichten = {
    zaak: { from: afzender, to: [naar], reply_to: w.email, subject: zaak.onderwerp, text: zaak.text, html: zaak.html, tags: [{ name: 'soort', value: `aanvraag_${w.soort}` }] },
    gast: { from: afzender, to: [w.email], reply_to: naar, subject: gast.onderwerp, text: gast.text, html: gast.html, tags: [{ name: 'soort', value: 'aanvraag_bevestiging' }] },
  };

  if (!versturen) return { status: 200, body: { ok: true, bevestiging: true, voorbeeld: berichten } };
  if (!env.RESEND_API_KEY) return { status: 503, body: { ok: false, reden: 'niet-ingesteld' } };

  const sleutel = await sleutelVan(w);
  try {
    await resend(env, fetchImpl, berichten.zaak, `aanvraag-zaak-${sleutel}`);
  } catch {
    return { status: 502, body: { ok: false, reden: 'versturen-mislukt' } };
  }
  // De aanvraag is binnen. Lukt de bevestiging niet, dan zeggen we dat eerlijk tegen de gast.
  let bevestiging = true;
  try { await resend(env, fetchImpl, berichten.gast, `aanvraag-gast-${sleutel}`); } catch { bevestiging = false; }
  return { status: 200, body: { ok: true, bevestiging } };
}
