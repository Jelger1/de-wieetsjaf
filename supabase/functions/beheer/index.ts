// Supabase Edge Function 'beheer': alles rond accounts van het websitebeheer (/beheer/) dat de geheime sleutel
// nodig heeft, plus het seintje 'zet de website bij'.
//
//   wachtwoord-vergeten   iedereen     stuurt een link om een (nieuw) wachtwoord te kiezen, alleen naar bekende beheerders
//   uitnodigen            eigenaar     maakt een account (of geeft een bestaand account toegang) en stuurt de uitnodiging
//   opnieuw-uitnodigen    eigenaar     stuurt een nieuwe link
//   rol-wijzigen          eigenaar     eigenaar <-> redacteur (nooit de laatste eigenaar)
//   toegang-intrekken     eigenaar     haalt iemand uit het beheer en blokkeert inloggen (nooit jezelf of de laatste eigenaar)
//   publiceer             beheerder    vraagt de website om opnieuw te bouwen (GitHub Actions of Cloudflare-deployhook)
//
// Mails gaan via Resend (domein wieetsjaf.nl), in de huisstijl. Links bevatten een eenmalige code (token_hash) die pas
// wordt gebruikt als de beheerpagina hem inwisselt: virusscanners die links in mails openen, verbruiken hem dus niet.
// Plaatsen en geheimen zetten: node scripts/beheer/installeer.mjs

const SB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('BEHEER_DB_KEY')!;
const RESEND = Deno.env.get('RESEND_API_KEY')!;
const AFZENDER = Deno.env.get('BEHEER_AFZENDER') || 'Dé Wieëtsjaf website <beheer@wieetsjaf.nl>';
const BEHEER_URL = Deno.env.get('BEHEER_URL')!;
const HERKOMST = (Deno.env.get('BEHEER_HERKOMST') || '').split(',').map((s) => s.trim()).filter(Boolean);
const GITHUB_TOKEN = Deno.env.get('GITHUB_TOKEN') || '';
const GITHUB_REPO = Deno.env.get('GITHUB_REPO') || 'Jelger1/de-wieetsjaf';
const GITHUB_WORKFLOW = Deno.env.get('GITHUB_WORKFLOW') || 'github-pages.yml';
const DEPLOY_HOOK = Deno.env.get('CLOUDFLARE_DEPLOY_HOOK') || '';

const LINK_GELDIG = 'een uur'; // = mailer_otp_exp (3600 s) in de Auth-instellingen
const adminKop = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

type Beheerder = { user_id: string; email: string; naam: string; rol: 'eigenaar' | 'redacteur' };
class Fout extends Error { constructor(public status: number, bericht: string) { super(bericht); } }

// ------------------------------------------------------------------------------------------- helpers
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
const schoonEmail = (e: unknown) => String(e ?? '').trim().toLowerCase();
const schoonNaam = (n: unknown) => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

async function rest(pad: string, init: { method?: string; body?: unknown; prefer?: string } = {}) {
  const r = await fetch(`${SB}/rest/v1/${pad}`, {
    method: init.method || 'GET',
    headers: { ...adminKop, ...(init.prefer ? { Prefer: init.prefer } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`REST ${pad.split('?')[0]} ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

function corsKop(origin: string): Record<string, string> {
  const toegestaan = HERKOMST.includes(origin) ? origin : HERKOMST[0] || '*';
  return {
    'Access-Control-Allow-Origin': toegestaan,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
const antwoord = (body: unknown, status: number, kop: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...kop, 'Content-Type': 'application/json; charset=utf-8' } });

/** Wie roept aan? Geeft de beheerder terug, of null (niet ingelogd of geen beheerder). */
async function wieIsHet(req: Request): Promise<Beheerder | null> {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt || jwt.startsWith('sb_') || jwt.split('.').length !== 3) return null;
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${jwt}` } });
  if (!r.ok) return null;
  const user = await r.json();
  const rijen = await rest(`beheerders?user_id=eq.${user.id}&select=user_id,email,naam,rol`);
  return rijen[0] || null;
}
async function eis(req: Request, rol: 'beheerder' | 'eigenaar') {
  const wie = await wieIsHet(req);
  if (!wie) throw new Fout(401, 'Je bent niet (meer) ingelogd. Log opnieuw in.');
  if (rol === 'eigenaar' && wie.rol !== 'eigenaar') throw new Fout(403, 'Alleen een beheerder van het team kan dit.');
  return wie;
}

/** Eenmalige link maken. type: invite (nieuw account) of recovery (bestaand account). */
async function maakLink(type: 'invite' | 'recovery', email: string) {
  const r = await fetch(`${SB}/auth/v1/admin/generate_link`, { method: 'POST', headers: adminKop, body: JSON.stringify({ type, email }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false as const, status: r.status, code: j.error_code || j.code || '', bericht: j.msg || j.message || '' };
  const p = j.properties || j;
  const u = j.user || j;
  return { ok: true as const, tokenHash: p.hashed_token as string, type: (p.verification_type || type) as string, userId: u.id as string };
}
const linkUrl = (tokenHash: string, type: string, email: string) =>
  `${BEHEER_URL}#/link?token_hash=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(type)}&email=${encodeURIComponent(email)}`;

async function zetBlokkade(userId: string, aan: boolean) {
  const r = await fetch(`${SB}/auth/v1/admin/users/${userId}`, {
    method: 'PUT', headers: adminKop, body: JSON.stringify({ ban_duration: aan ? '876000h' : 'none' }),
  });
  if (!r.ok) throw new Error(`blokkade ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

async function telMails(email: string) {
  const sinds = new Date(Date.now() - 3600_000).toISOString();
  const perAdres = await rest(`beheer_mails?email=eq.${encodeURIComponent(email)}&op=gte.${sinds}&select=op&order=op.desc`);
  const totaal = await rest(`beheer_mails?op=gte.${sinds}&select=id`);
  return { perAdres, totaal: totaal.length };
}

// ---------------------------------------------------------------------------------------------- mails
const KLEUR = { groen: '#11271b', creme: '#f5e6c5', papier: '#f1eee7', inkt: '#30312c', lijn: '#c9bfae', goud: '#d0a550' };
function mailHtml(titel: string, alineas: string[], knop: { tekst: string; url: string }, naKnop: string[]) {
  const p = (t: string) => `<p style="margin:0 0 16px;">${t}</p>`;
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

async function stuurMail(aan: string, soort: string, onderwerp: string, html: string, tekst: string, antwoordAan?: string) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: AFZENDER, to: [aan], subject: onderwerp, html, text: tekst, ...(antwoordAan ? { reply_to: antwoordAan } : {}) }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
  await rest('beheer_mails', { method: 'POST', body: { email: aan, soort } });
}

function mailUitnodiging(naam: string, email: string, door: Beheerder, url: string) {
  const voornaam = naam.split(' ')[0];
  const doorNaam = door.naam || door.email;
  const onderwerp = 'Je account voor het beheer van de Wieëtsjaf-website';
  const html = mailHtml(`Welkom${voornaam ? `, ${voornaam}` : ''}!`, [
    `${esc(doorNaam)} heeft je toegevoegd aan het beheer van de website van Dé Wieëtsjaf. Daar beheer je zelf de agenda, de arrangementen, de menukaart en de openingstijden.`,
    'Kies eerst een wachtwoord. Daarna krijg je een korte rondleiding.',
  ], { tekst: 'Kies je wachtwoord', url }, [
    `De knop werkt ${LINK_GELDIG}. Te laat? Ga naar <a href="${esc(BEHEER_URL)}" style="color:${KLEUR.groen};">het beheer</a> en kies ‘Wachtwoord vergeten of nog geen wachtwoord?’.`,
    `Je logt in met dit e-mailadres: <strong>${esc(email)}</strong>.`,
    `Vragen? Beantwoord deze mail, dan komt hij bij ${esc(doorNaam)}.`,
  ]);
  const tekst = `Welkom${voornaam ? `, ${voornaam}` : ''}!\n\n${doorNaam} heeft je toegevoegd aan het beheer van de website van Dé Wieëtsjaf.\n\nKies je wachtwoord (de link werkt ${LINK_GELDIG}):\n${url}\n\nJe logt in met: ${email}\n`;
  return { onderwerp, html, tekst };
}

function mailWachtwoord(naam: string, url: string) {
  const voornaam = naam.split(' ')[0];
  const onderwerp = 'Nieuw wachtwoord voor het beheer van de Wieëtsjaf-website';
  const html = mailHtml(`Hoi${voornaam ? ` ${voornaam}` : ''},`, [
    'Je vroeg om een nieuw wachtwoord voor het beheer van de website. Met de knop hieronder kies je er een.',
  ], { tekst: 'Kies een nieuw wachtwoord', url }, [
    `De knop werkt ${LINK_GELDIG} en maar één keer.`,
    'Heb je dit niet gevraagd? Dan hoef je niets te doen. Je wachtwoord blijft hetzelfde.',
  ]);
  const tekst = `Hoi${voornaam ? ` ${voornaam}` : ''},\n\nKies een nieuw wachtwoord voor het beheer van de website (de link werkt ${LINK_GELDIG}):\n${url}\n\nNiet gevraagd? Dan hoef je niets te doen.\n`;
  return { onderwerp, html, tekst };
}

// --------------------------------------------------------------------------------------------- acties
async function wachtwoordVergeten(invoer: Record<string, unknown>) {
  const email = schoonEmail(invoer.email);
  // Altijd hetzelfde antwoord: zo is niet te zien of een adres een account heeft
  const klaar = { ok: true };
  if (!emailOk(email)) throw new Fout(422, 'Vul een geldig e-mailadres in.');
  const [b] = await rest(`beheerders?email=eq.${encodeURIComponent(email)}&select=user_id,naam`);
  if (!b) return klaar;
  const { perAdres, totaal } = await telMails(email);
  if (totaal >= 40 || perAdres.length >= 3 || (perAdres[0] && Date.now() - Date.parse(perAdres[0].op) < 60_000)) return klaar;
  const link = await maakLink('recovery', email);
  if (!link.ok) { console.error('recovery-link', link.status, link.code, link.bericht); return klaar; }
  const m = mailWachtwoord(b.naam, linkUrl(link.tokenHash, link.type, email));
  await stuurMail(email, 'wachtwoord', m.onderwerp, m.html, m.tekst);
  return klaar;
}

async function uitnodigen(invoer: Record<string, unknown>, door: Beheerder) {
  const email = schoonEmail(invoer.email);
  const naam = schoonNaam(invoer.naam);
  const rol = invoer.rol === 'eigenaar' ? 'eigenaar' : 'redacteur';
  if (!naam) throw new Fout(422, 'Vul een naam in.');
  if (!emailOk(email)) throw new Fout(422, 'Vul een geldig e-mailadres in.');
  const [bestaand] = await rest(`beheerders?email=eq.${encodeURIComponent(email)}&select=user_id`);
  if (bestaand) throw new Fout(409, 'Dit e-mailadres heeft al toegang. Stuur eventueel een nieuwe uitnodiging vanuit de lijst.');
  const { totaal } = await telMails(email);
  if (totaal >= 40) throw new Fout(429, 'Er zijn het afgelopen uur veel mails verstuurd. Probeer het later nog eens.');

  let link = await maakLink('invite', email);
  if (!link.ok && (link.status === 422 || /exist|registered/i.test(link.bericht + link.code))) link = await maakLink('recovery', email);
  if (!link.ok) throw new Error(`link ${link.status} ${link.code} ${link.bericht}`);
  await zetBlokkade(link.userId, false);
  await rest('beheerders?on_conflict=user_id', {
    method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
    body: { user_id: link.userId, email, naam, rol, toegevoegd_door: door.user_id, onboarding_klaar: false },
  });
  const m = mailUitnodiging(naam, email, door, linkUrl(link.tokenHash, link.type, email));
  await stuurMail(email, 'uitnodiging', m.onderwerp, m.html, m.tekst, door.email);
  return { ok: true };
}

async function opnieuwUitnodigen(invoer: Record<string, unknown>, door: Beheerder) {
  const [b] = await rest(`beheerders?user_id=eq.${encodeURIComponent(String(invoer.user_id))}&select=user_id,email,naam`);
  if (!b) throw new Fout(404, 'Deze persoon staat niet (meer) in het team.');
  const { perAdres } = await telMails(b.email);
  if (perAdres[0] && Date.now() - Date.parse(perAdres[0].op) < 60_000) throw new Fout(429, 'Er is net al een mail verstuurd. Wacht een minuut.');
  const link = await maakLink('recovery', b.email);
  if (!link.ok) throw new Error(`link ${link.status} ${link.code} ${link.bericht}`);
  const m = mailUitnodiging(b.naam, b.email, door, linkUrl(link.tokenHash, link.type, b.email));
  await stuurMail(b.email, 'uitnodiging', m.onderwerp, m.html, m.tekst, door.email);
  return { ok: true };
}

async function aantalEigenaren() {
  return (await rest('beheerders?rol=eq.eigenaar&select=user_id')).length;
}

async function rolWijzigen(invoer: Record<string, unknown>, door: Beheerder) {
  const rol = invoer.rol === 'eigenaar' ? 'eigenaar' : 'redacteur';
  const [b] = await rest(`beheerders?user_id=eq.${encodeURIComponent(String(invoer.user_id))}&select=user_id,rol`);
  if (!b) throw new Fout(404, 'Deze persoon staat niet (meer) in het team.');
  if (b.rol === 'eigenaar' && rol !== 'eigenaar' && (await aantalEigenaren()) <= 1) throw new Fout(409, 'Er moet altijd minstens één beheerder zijn die mensen kan toevoegen.');
  await rest(`beheerders?user_id=eq.${b.user_id}`, { method: 'PATCH', body: { rol }, prefer: 'return=minimal' });
  return { ok: true, door: door.user_id };
}

async function toegangIntrekken(invoer: Record<string, unknown>, door: Beheerder) {
  const [b] = await rest(`beheerders?user_id=eq.${encodeURIComponent(String(invoer.user_id))}&select=user_id,rol`);
  if (!b) return { ok: true };
  if (b.user_id === door.user_id) throw new Fout(409, 'Je kunt jezelf niet uit het team halen.');
  if (b.rol === 'eigenaar' && (await aantalEigenaren()) <= 1) throw new Fout(409, 'Er moet altijd minstens één beheerder zijn die mensen kan toevoegen.');
  await rest(`beheerders?user_id=eq.${b.user_id}`, { method: 'DELETE', prefer: 'return=minimal' });
  await zetBlokkade(b.user_id, true);
  return { ok: true };
}

async function publiceer(door: Beheerder) {
  const resultaten: string[] = [];
  if (GITHUB_TOKEN) {
    const r = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/${GITHUB_WORKFLOW}/dispatches`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'wieetsjaf-beheer' },
      body: JSON.stringify({ ref: 'main' }),
    });
    resultaten.push(`github:${r.status}`);
  }
  if (DEPLOY_HOOK) {
    const r = await fetch(DEPLOY_HOOK, { method: 'POST' });
    resultaten.push(`cloudflare:${r.status}`);
  }
  await rest('site_publicaties', { method: 'POST', body: { door: door.user_id, via: resultaten.join(' ') || 'planning', resultaat: resultaten.join(' ') } });
  const direct = resultaten.some((r) => /:(200|201|204)$/.test(r));
  return { ok: true, direct };
}

// ----------------------------------------------------------------------------------------------- start
Deno.serve(async (req) => {
  const kop = corsKop(req.headers.get('origin') || '');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: kop });
  if (req.method !== 'POST') return antwoord({ ok: false, fout: 'Alleen POST.' }, 405, kop);
  let invoer: Record<string, unknown>;
  try { invoer = await req.json(); } catch { return antwoord({ ok: false, fout: 'Ongeldig verzoek.' }, 400, kop); }
  try {
    switch (invoer.actie) {
      case 'wachtwoord-vergeten': return antwoord(await wachtwoordVergeten(invoer), 200, kop);
      case 'uitnodigen': return antwoord(await uitnodigen(invoer, await eis(req, 'eigenaar')), 200, kop);
      case 'opnieuw-uitnodigen': return antwoord(await opnieuwUitnodigen(invoer, await eis(req, 'eigenaar')), 200, kop);
      case 'rol-wijzigen': return antwoord(await rolWijzigen(invoer, await eis(req, 'eigenaar')), 200, kop);
      case 'toegang-intrekken': return antwoord(await toegangIntrekken(invoer, await eis(req, 'eigenaar')), 200, kop);
      case 'publiceer': return antwoord(await publiceer(await eis(req, 'beheerder')), 200, kop);
      default: return antwoord({ ok: false, fout: 'Onbekende actie.' }, 400, kop);
    }
  } catch (e) {
    if (e instanceof Fout) return antwoord({ ok: false, fout: e.message }, e.status, kop);
    console.error(e);
    return antwoord({ ok: false, fout: 'Er ging iets mis. Probeer het zo nog eens.' }, 500, kop);
  }
});
