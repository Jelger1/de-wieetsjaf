// Controle rond de livegang van www.wieetsjaf.nl (zie docs/15-livegang.md).
//   node scripts/livegang-controle.mjs           DNS van mail en nieuwsbrief + waar de website nu draait
//   node scripts/livegang-controle.mjs --alles   ook alle doorverwijzingen van de oude site (na de livegang)
// Alleen lezen: het script verandert niets en verstuurt niets. Het vraagt de DNS op bij twee openbare
// resolvers (Cloudflare en Google), zodat je ook ziet of een wijziging al overal zichtbaar is.
// Wijzig je bewust een record (bijvoorbeeld een strenger DMARC-beleid), pas dan MOET_BLIJVEN hieronder aan.
import { Resolver } from 'node:dns/promises';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOMEIN = 'wieetsjaf.nl';
const WWW = 'https://www.wieetsjaf.nl';
const SERVER = { A: '185.182.56.184', AAAA: '2a0b:7280:200:0:428:98ff:fe00:d9f' }; // Versio: oude site én mail
const RESEND_DKIM = 'p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCs6r+uOxL9D7IwlPKdMDBVj2fan/VQoqvdXvM3ZRBoe/oSqI6U1focLa21H4ob3fS76ji9L18AaQ5kWEKjx49Z8WNhm6egl9DzBvDsFfYNGAehDeNd/TGmxk5cN/eHgBawHrztBCNZl92eqrq1FTOD4glW9gQAMjnmrK99/arCoQIDAQAB';

// Stand 16-12-2026 (opgevraagd van buitenaf). Deze records moeten bij de overstap exact blijven staan,
// en in Cloudflare op 'DNS only' (grijze wolk): anders werkt de mail niet meer.
const MOET_BLIJVEN = [
  ['wieetsjaf.nl', 'MX', '10 mail.wieetsjaf.nl', 'mail voor info@ komt binnen'],
  ['wieetsjaf.nl', 'SPF', 'v=spf1 a mx ip4:185.182.56.184 a:spf.spamexperts.axc.nl -all', 'SPF: wie mag mailen namens het domein'],
  ['mail.wieetsjaf.nl', 'A', SERVER.A, 'mailserver'],
  ['mail.wieetsjaf.nl', 'AAAA', SERVER.AAAA, 'mailserver (IPv6)'],
  ['smtp.wieetsjaf.nl', 'A', SERVER.A, 'uitgaande mail'],
  ['smtp.wieetsjaf.nl', 'AAAA', SERVER.AAAA, 'uitgaande mail (IPv6)'],
  ['pop.wieetsjaf.nl', 'A', SERVER.A, 'mail ophalen'],
  ['pop.wieetsjaf.nl', 'AAAA', SERVER.AAAA, 'mail ophalen (IPv6)'],
  ['ftp.wieetsjaf.nl', 'A', SERVER.A, 'bestanden op de oude hosting'],
  ['ftp.wieetsjaf.nl', 'AAAA', SERVER.AAAA, 'bestanden op de oude hosting (IPv6)'],
  ['_dmarc.wieetsjaf.nl', 'TXT', 'v=DMARC1; p=none;', 'DMARC'],
  ['resend._domainkey.wieetsjaf.nl', 'TXT', RESEND_DKIM, 'nieuwsbrief en sitemails (Resend): handtekening'],
  ['send.wieetsjaf.nl', 'MX', '10 feedback-smtp.eu-west-1.amazonses.com', 'nieuwsbrief: bounces'],
  ['send.wieetsjaf.nl', 'TXT', 'v=spf1 include:amazonses.com ~all', 'nieuwsbrief: SPF'],
  ['rsend.wieetsjaf.nl', 'CNAME', 'send.forge.rmta.net', 'nieuwsbrief (Resend)'],
  ['links.wieetsjaf.nl', 'CNAME', 'links2.resend-dns.com', 'nieuwsbrief: klikmeting'],
];

const alles = process.argv.includes('--alles');
const resolvers = Object.entries({ Cloudflare: '1.1.1.1', Google: '8.8.8.8' }).map(([naam, ip]) => {
  const r = new Resolver({ timeout: 5000, tries: 2 });
  r.setServers([ip]);
  return { naam, r };
});
let fouten = 0;
const goed = (t) => console.log(`  ✔ ${t}`);
const fout = (t) => { fouten++; console.log(`  ✘ ${t}`); };
const info = (t) => console.log(`  · ${t}`);
const schoon = (s) => s.replace(/\s+/g, ' ').trim();

async function waarden(r, naam, type) {
  try {
    if (type === 'MX') return (await r.resolveMx(naam)).map((m) => `${m.priority} ${m.exchange}`);
    if (type === 'TXT' || type === 'SPF') {
      const t = (await r.resolveTxt(naam)).map((d) => schoon(d.join('')));
      return type === 'SPF' ? t.filter((x) => x.startsWith('v=spf1')) : t;
    }
    if (type === 'CNAME') return await r.resolveCname(naam);
    if (type === 'A') return await r.resolve4(naam);
    if (type === 'AAAA') return await r.resolve6(naam);
    if (type === 'NS') return (await r.resolveNs(naam)).sort();
  } catch (e) {
    return [`(geen: ${e.code || e.message})`];
  }
  return [];
}

// 1. Nameservers --------------------------------------------------------------------------------------
console.log(`\nNameservers van ${DOMEIN}`);
for (const { naam, r } of resolvers) {
  const ns = await waarden(r, DOMEIN, 'NS');
  const bij = ns.some((n) => n.endsWith('.ns.cloudflare.com')) ? 'Cloudflare' : ns.some((n) => n.includes('versio')) ? 'Versio' : 'onbekend';
  info(`${naam}: ${bij} (${ns.join(', ')})`);
}

// 2. Mail en nieuwsbrief ------------------------------------------------------------------------------
console.log('\nMail en nieuwsbrief (moeten blijven zoals ze waren)');
for (const [naam, type, verwacht, uitleg] of MOET_BLIJVEN) {
  const per = await Promise.all(resolvers.map(async ({ naam: rn, r }) => ({ rn, w: await waarden(r, naam, type) })));
  const mis = per.filter(({ w }) => (type === 'SPF' ? !(w.length === 1 && w[0] === schoon(verwacht)) : !w.includes(verwacht)));
  if (!mis.length) goed(`${naam} ${type === 'SPF' ? 'TXT' : type} (${uitleg})`);
  else fout(`${naam} ${type === 'SPF' ? 'TXT' : type} (${uitleg}): verwacht ${verwacht}, ${mis.map(({ rn, w }) => `${rn} geeft ${w.join(' | ') || 'niets'}`).join('; ')}`);
}

// 3. Website ------------------------------------------------------------------------------------------
async function haal(url, opties = {}) {
  try {
    return await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'wieetsjaf-livegang-controle' }, ...opties });
  } catch (e) {
    return { status: 0, headers: new Headers(), text: async () => '', fout: e.cause?.code || e.message };
  }
}

console.log('\nWebsite');
const home = await haal(`${WWW}/`);
const nieuw = home.headers.get('server') === 'cloudflare' && (home.headers.get('content-security-policy') || '').includes('guestplan');
if (!home.status) fout(`${WWW}/ niet bereikbaar (${home.fout})`);
else if (!nieuw) info(`${WWW}/ toont nog de oude site (server: ${home.headers.get('server') || '?'}, HTTP ${home.status}). Na stap 3 hoort hier de nieuwe site.`);
else {
  goed(`${WWW}/ toont de nieuwe site (Cloudflare Pages, HTTP ${home.status})`);
  if (home.status !== 200) fout(`home geeft HTTP ${home.status}, verwacht 200`);
  const robotsKop = home.headers.get('x-robots-tag') || '';
  if (/noindex/i.test(robotsKop)) fout(`home heeft X-Robots-Tag: ${robotsKop} (wordt niet gevonden in Google: staat LIVE in de workflow op 'ja'?)`);
  else goed('vindbaar: geen noindex-kop');
  if ((home.headers.get('strict-transport-security') || '').includes('max-age')) goed('HSTS aan'); else fout('geen Strict-Transport-Security-kop');
  const html = await home.text();
  const canon = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (canon === `${WWW}/`) goed(`canonical ${canon}`); else fout(`canonical is ${canon || 'leeg'}, verwacht ${WWW}/`);
  if (/<meta name="robots" content="[^"]*noindex/i.test(html)) fout('meta robots noindex in de pagina'); else goed('geen noindex in de pagina');

  const kaal = await haal(`https://${DOMEIN}/menukaart/?proef=1`);
  const naar = kaal.headers.get('location') || '';
  if ([301, 308].includes(kaal.status) && naar === `${WWW}/menukaart/?proef=1`) goed(`https://${DOMEIN} stuurt door naar www (pad en ?-deel blijven)`);
  else fout(`https://${DOMEIN}/menukaart/?proef=1 geeft HTTP ${kaal.status} → ${naar || 'geen doorverwijzing'}`);

  const http = await haal('http://www.wieetsjaf.nl/contact/');
  if ([301, 302, 307, 308].includes(http.status) && (http.headers.get('location') || '').startsWith(`${WWW}/contact/`)) goed('http stuurt door naar https');
  else fout(`http://www.wieetsjaf.nl/contact/ geeft HTTP ${http.status} → ${http.headers.get('location') || '-'}`);

  const robots = await (await haal(`${WWW}/robots.txt`)).text();
  if (/^Disallow: \/\s*$/m.test(robots)) fout('robots.txt blokkeert de hele site'); else if (robots.includes('Sitemap:')) goed('robots.txt open, met sitemap'); else fout('robots.txt zonder sitemap');
  const sitemap = await haal(`${WWW}/sitemap.xml`);
  const sm = await sitemap.text();
  if (sitemap.status === 200 && sm.includes(`<loc>${WWW}/`)) goed(`sitemap.xml (${(sm.match(/<loc>/g) || []).length} adressen)`);
  else fout(`sitemap.xml: HTTP ${sitemap.status}${sm.includes('<loc>') ? ', maar met verkeerde adressen' : ''}`);

  const beheer = await haal(`${WWW}/beheer/`);
  if (beheer.status === 200) goed('/beheer/ bereikbaar'); else fout(`/beheer/ geeft HTTP ${beheer.status}`);
}
const pagesDev = await haal('https://wieetsjaf.pages.dev/');
if (/noindex/i.test(pagesDev.headers.get('x-robots-tag') || '')) goed('wieetsjaf.pages.dev blijft buiten Google (noindex)');
else fout(`wieetsjaf.pages.dev heeft geen noindex (HTTP ${pagesDev.status})`);

// 4. Doorverwijzingen van de oude site (alleen met --alles, en alleen als de nieuwe site draait) -------
if (alles && !nieuw) info('Doorverwijzingen overgeslagen: www.wieetsjaf.nl toont nog de oude site.');
if (alles && nieuw) {
  console.log('\nDoorverwijzingen (oude adressen → nieuwe pagina\'s)');
  const b = spawnSync('node', ['scripts/build.mjs'], { cwd: ROOT, encoding: 'utf8' });
  if (b.status !== 0) { fout('lokale bouw voor de lijst met doorverwijzingen mislukt'); process.exit(1); }
  const regels = fs.readFileSync(path.join(ROOT, 'dist/_redirects'), 'utf8').split('\n').filter((r) => r.trim() && !r.startsWith('#')).map((r) => r.trim().split(/\s+/));
  let ok = 0;
  const mis = [];
  for (let i = 0; i < regels.length; i += 12) {
    await Promise.all(regels.slice(i, i + 12).map(async ([van, doel, code]) => {
      const r = await haal(WWW + van.replace('*', 'iets-ouds/'));
      const loc = new URL(r.headers.get('location') || '/', WWW);
      const verwacht = new URL(doel.replace(':splat', 'iets-ouds/'), WWW);
      if (String(r.status) === String(code || 301) && loc.pathname + loc.hash === verwacht.pathname + verwacht.hash) ok++;
      else mis.push(`${van} → HTTP ${r.status} ${r.headers.get('location') || ''} (verwacht ${code || 301} ${doel})`);
    }));
  }
  if (mis.length) { fout(`${mis.length} van ${regels.length} doorverwijzingen kloppen niet:`); mis.slice(0, 20).forEach((m) => info(m)); }
  else goed(`alle ${regels.length} doorverwijzingen kloppen`);
  const doelen = [...new Set(regels.map(([, d]) => d.split('#')[0]).filter((d) => d.startsWith('/') && !d.includes(':')))];
  const kapot = [];
  for (let i = 0; i < doelen.length; i += 12) {
    await Promise.all(doelen.slice(i, i + 12).map(async (d) => { const r = await haal(WWW + d, { redirect: 'follow' }); if (r.status !== 200) kapot.push(`${d} (HTTP ${r.status})`); }));
  }
  if (kapot.length) fout(`doelpagina's zonder HTTP 200: ${kapot.join(', ')}`); else goed(`alle ${doelen.length} doelpagina's geven HTTP 200`);
}

console.log(fouten ? `\n${fouten} punt(en) om na te kijken.` : '\nAlles in orde.');
process.exit(fouten ? 1 : 0);
