// Eerste eigenaar(s) van het beheer aanmaken en uitnodigen. Daarna nodigt een eigenaar iedereen uit via Beheer → Team.
//   node scripts/beheer/eigenaar-toevoegen.mjs --naam "Voornaam" adres@voorbeeld.nl [nog-een@voorbeeld.nl] [--zonder-mail] [--droog]
// Doet hetzelfde als de actie 'uitnodigen' in de functie (supabase/functions/beheer), maar zonder ingelogde eigenaar:
// account maken (of bestaand account terugzetten), rol 'eigenaar' geven en de uitnodiging met de wachtwoordlink mailen.
// --zonder-mail: account en rol klaarzetten zonder uitnodiging. Diegene vraagt dan zelf een wachtwoordlink aan via
//   <beheer>/#/vergeten?email=<adres> ('Stuur me de mail'), op een moment dat het uitkomt (de uitnodiging werkt maar een uur).
// --droog: alleen laten zien wat er zou gebeuren. Toont nooit sleutels of links.
import { leesEnv, supabase } from './lib.mjs';

const args = process.argv.slice(2);
const droog = args.includes('--droog');
const zonderMail = args.includes('--zonder-mail');
const naamIdx = args.indexOf('--naam');
const naam = naamIdx >= 0 ? String(args[naamIdx + 1] || '').replace(/\s+/g, ' ').trim().slice(0, 80) : '';
const adressen = args.filter((a, i) => !a.startsWith('--') && i !== naamIdx + 1).map((a) => a.trim().toLowerCase());
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
if (!naam || !adressen.length || !adressen.every(emailOk)) {
  console.error('Gebruik: node scripts/beheer/eigenaar-toevoegen.mjs --naam "Voornaam" adres@voorbeeld.nl [...] [--zonder-mail] [--droog]');
  process.exit(1);
}

const env = leesEnv();
if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY ontbreekt (in .env of ../nieuwsbrief/.env).');
const sb = supabase(env);
const BEHEER_URL = env.BEHEER_URL || 'https://jelger1.github.io/de-wieetsjaf/beheer/';
const AFZENDER = env.BEHEER_AFZENDER || 'Dé Wieëtsjaf website <beheer@wieetsjaf.nl>';
const LINK_GELDIG = 'een uur'; // = mailer_otp_exp in de Auth-instellingen (installeer.mjs)

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KLEUR = { groen: '#11271b', creme: '#f5e6c5', papier: '#f1eee7', inkt: '#30312c', lijn: '#c9bfae', goud: '#d0a550' };

// Zelfde opmaak als mailHtml() in de functie
function mailHtml(titel, alineas, knop, naKnop) {
  const p = (t) => `<p style="margin:0 0 16px;">${t}</p>`;
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(titel)}</title></head>
<body style="margin:0;padding:0;background:${KLEUR.papier};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${KLEUR.papier};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:6px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:${KLEUR.inkt};font-size:16px;line-height:1.55;">
<tr><td style="background:${KLEUR.groen};padding:22px 28px;color:${KLEUR.creme};font-weight:bold;font-size:20px;letter-spacing:2px;text-transform:uppercase;">Dé Wieëtsjaf <span style="color:${KLEUR.goud};font-size:13px;letter-spacing:1px;">· beheer website</span></td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:${KLEUR.groen};">${esc(titel)}</h1>
${alineas.map(p).join('')}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="background:${KLEUR.goud};border-radius:6px;">
<a href="${esc(knop.url)}" style="display:inline-block;padding:14px 24px;color:${KLEUR.groen};font-weight:bold;text-decoration:none;font-size:16px;">${esc(knop.tekst)}</a></td></tr></table>
${naKnop.map((t) => `<p style="margin:0 0 12px;font-size:14px;color:#5b5c55;">${t}</p>`).join('')}
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid ${KLEUR.lijn};font-size:13px;color:#5b5c55;">Beheer van wieetsjaf.nl · gemaakt door JelgersDesign</td></tr>
</table></td></tr></table></body></html>`;
}

function mailUitnodiging(email, url) {
  const voornaam = naam.split(' ')[0];
  const onderwerp = 'Je account voor het beheer van de Wieëtsjaf-website';
  const html = mailHtml(`Welkom, ${voornaam}!`, [
    'Je account voor het beheer van de website van Dé Wieëtsjaf staat klaar. Je bent <strong>eigenaar</strong>: je zet evenementen in de agenda en je nodigt collega’s uit.',
    'Kies eerst een wachtwoord. Daarna krijg je een korte rondleiding.',
  ], { tekst: 'Kies je wachtwoord', url }, [
    `De knop werkt ${LINK_GELDIG}. Te laat? Ga naar <a href="${esc(BEHEER_URL)}" style="color:${KLEUR.groen};">het beheer</a> en kies ‘Wachtwoord vergeten of nog geen wachtwoord?’.`,
    `Je logt in met dit e-mailadres: <strong>${esc(email)}</strong>.`,
  ]);
  const tekst = `Welkom, ${voornaam}!\n\nJe account voor het beheer van de website van Dé Wieëtsjaf staat klaar. Je bent eigenaar.\n\nKies je wachtwoord (de link werkt ${LINK_GELDIG}):\n${url}\n\nJe logt in met: ${email}\n`;
  return { onderwerp, html, tekst };
}

async function maakLink(type, email) {
  const r = await sb.auth('admin/generate_link', { method: 'POST', body: { type, email } });
  if (!r.ok) return { ok: false, status: r.status, bericht: `${r.json?.error_code || r.json?.code || ''} ${r.json?.msg || r.json?.message || ''}` };
  const p = r.json.properties || r.json;
  const u = r.json.user || r.json;
  return { ok: true, tokenHash: p.hashed_token, type: p.verification_type || type, userId: u.id };
}

for (const email of adressen) {
  const [bestaand] = await sb.rest(`beheerders?email=eq.${encodeURIComponent(email)}&select=user_id,rol`);
  if (bestaand?.rol === 'eigenaar') { console.log(`${email}: is al eigenaar. Kwijt? Gebruik ‘Wachtwoord vergeten’ op het inlogscherm.`); continue; }
  if (droog) { console.log(`${email}: zou ${bestaand ? 'eigenaar worden' : 'een account krijgen als eigenaar'} en ${zonderMail ? 'géén mail krijgen' : `een uitnodiging ontvangen (link naar ${BEHEER_URL})`}.`); continue; }

  let link = await maakLink('invite', email);
  if (!link.ok && (link.status === 422 || /exist|registered/i.test(link.bericht))) link = await maakLink('recovery', email);
  if (!link.ok) throw new Error(`${email}: link maken mislukt (HTTP ${link.status}) ${link.bericht}`);

  const ban = await sb.auth(`admin/users/${link.userId}`, { method: 'PUT', body: { ban_duration: 'none' } });
  if (!ban.ok) throw new Error(`${email}: blokkade opheffen mislukt (HTTP ${ban.status})`);
  await sb.rest('beheerders?on_conflict=user_id', {
    method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
    body: { user_id: link.userId, email, naam, rol: 'eigenaar', onboarding_klaar: false },
  });

  if (zonderMail) { console.log(`${email}: eigenaar, account staat klaar. Geen mail verstuurd.`); continue; }

  const url = `${BEHEER_URL}#/link?token_hash=${encodeURIComponent(link.tokenHash)}&type=${encodeURIComponent(link.type)}&email=${encodeURIComponent(email)}`;
  const m = mailUitnodiging(email, url);
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: AFZENDER, to: [email], subject: m.onderwerp, html: m.html, text: m.tekst }),
  });
  if (!r.ok) throw new Error(`${email}: mail versturen mislukt (HTTP ${r.status}) ${(await r.text()).slice(0, 200)}`);
  await sb.rest('beheer_mails', { method: 'POST', body: { email, soort: 'uitnodiging' } });
  console.log(`${email}: eigenaar, uitnodiging verstuurd.`);
}
