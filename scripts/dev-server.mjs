// Lokale ontwikkelserver zonder afhankelijkheden.
// - Serveert dist/ op http://localhost:4321
// - /api/bierkaart via dezelfde kern als in productie (api/lib/untappd.mjs), met .env voor de sleutels. Zonder sleutels (zoals
//   in de tests) blijft de lijst uit data/bierkaart.json staan
// - /api/aanvraag en /api/nieuwsbrief-aanmelden: dezelfde controle als de Supabase-functies, maar er wordt niets verstuurd
//   of opgeslagen (voorbeelden van de mails in .cache/)
// - Bouwt automatisch opnieuw bij wijzigingen (met --watch)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { bierkaart, antwoordVoor } from '../api/lib/untappd.mjs';
import { verwerkAanvraag } from '../api/lib/aanvraag.mjs';
import { controleerAanmelding, bevestigBericht, maakCode, CODE } from '../api/lib/nieuwsbrief.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const args = new Set(process.argv.slice(2));
const PORT = Number(process.env.PORT || 4321);

// .env inlezen (alleen lokaal; nooit committen). De tests (ZONDER_ENV=1) draaien bewust zonder, zodat ze overal hetzelfde uitkomen.
const env = { ...process.env };
const envPad = path.join(ROOT, '.env');
if (!process.env.ZONDER_ENV && fs.existsSync(envPad)) {
  for (const regel of fs.readFileSync(envPad, 'utf8').split(/\r?\n/)) {
    const m = regel.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !m[2].startsWith('#')) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
// Net als in productie: hooguit één keer per minuut naar Untappd
const bewaard = new Map();
const bewaar = { lees: async (k) => { const b = bewaard.get(k); return b && b.tot > Date.now() ? b.tekst : null; }, schrijf: async (k, tekst, s) => { bewaard.set(k, { tekst, tot: Date.now() + s * 1000 }); } };

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
};

// Bouwen gaat één voor één. Ondertussen wisselen de bestanden in dist/: een verzoek wacht daarom tot de bouw klaar is.
let laatsteBouw = Promise.resolve();
function bouw() {
  laatsteBouw = laatsteBouw.then(() => new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(ROOT, 'scripts/build.mjs')], { stdio: 'inherit' });
    p.on('exit', resolve);
  }));
  return laatsteBouw;
}

function globaleHeaders(pad = '/') {
  const f = path.join(DIST, '_headers');
  if (!fs.existsSync(f)) return {};
  // Eerste blok ('/*') uit dist/_headers: dezelfde beveiligingsheaders als in productie. Een wandelroute mag bovendien
  // naar je locatie vragen: dat staat in een eigen blok, met '! naam' om de algemene regel eerst weg te halen.
  const [eerste, ...rest] = fs.readFileSync(f, 'utf8').split(/\n(?=\S)/).map((b) => b.split('\n'));
  const eigen = rest.find(([p]) => p.startsWith('/wandelen/') && pad.startsWith(p.replace(/\*$/, '')))?.slice(1).filter((r) => !r.trim().startsWith('!')) || [];
  const blok = [...eerste.slice(1), ...eigen];
  return Object.fromEntries(blok.map((r) => r.trim()).filter(Boolean)
    .map((r) => [r.slice(0, r.indexOf(':')), r.slice(r.indexOf(':') + 1).trim()])
    .filter(([k]) => k !== 'X-Robots-Tag')
    // Lokaal is er geen https: zonder deze regel zou WebKit localhost-verzoeken naar https omzetten
    .map(([k, v]) => [k, k === 'Content-Security-Policy' ? v.replace(/;\s*upgrade-insecure-requests/, '') : v]));
}

function redirects() {
  const f = path.join(DIST, '_redirects');
  if (!fs.existsSync(f)) return new Map();
  return new Map(fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((r) => { const [van, naar, code] = r.split(/\s+/); return [van, { naar, code: Number(code) || 301 }]; }));
}
/** Net als Cloudflare: eerst de vaste regel, anders de eerste regel met een sterretje die past. */
function redirectVoor(p) {
  const alle = redirects();
  if (alle.has(p)) return alle.get(p);
  for (const [van, doel] of alle) if (van.includes('*')) { const [begin, eind] = van.split('*'); if (p.startsWith(begin) && p.endsWith(eind) && p.length >= begin.length + eind.length) return doel; }
  return null;
}

/** Een bestand dat net wordt vervangen, mag één pagina missen maar niet de server laten stoppen. */
const mislukt = (res) => (fout) => {
  console.log(`  verzoek mislukt: ${fout.message}`);
  if (!res.headersSent) res.writeHead(503, { 'Retry-After': '1' });
  res.end();
};
const server = http.createServer((req, res) => { antwoord(req, res).catch(mislukt(res)); });

async function antwoord(req, res) {
  await laatsteBouw;
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let p = decodeURIComponent(url.pathname);

  // Aanvraagformulier: zelfde kern als in productie. Lokaal wordt er niets verstuurd (tenzij AANVRAAG_ECHT=1 in .env);
  // de opgestelde mails komen als voorbeeld in .cache/aanvragen/.
  if (p === '/api/aanvraag') {
    if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }); return res.end(); }
    const delen = [];
    let lengte = 0;
    for await (const stuk of req) { delen.push(stuk); lengte += stuk.length; if (lengte > 20_000) break; }
    const ruw = Buffer.concat(delen).toString('utf8');
    let invoer = null;
    try { invoer = JSON.parse(ruw); } catch { /* ongeldig */ }
    const echt = env.AANVRAAG_ECHT === '1';
    const { status, body } = invoer ? await verwerkAanvraag(invoer, { env, versturen: echt }) : { status: 400, body: { ok: false, reden: 'ongeldig' } };
    if (body.voorbeeld) {
      const map = path.join(ROOT, '.cache/aanvragen');
      fs.mkdirSync(map, { recursive: true });
      const stempel = new Date().toISOString().replace(/[:.]/g, '-');
      for (const [wie, m] of Object.entries(body.voorbeeld)) fs.writeFileSync(path.join(map, `${stempel}-${wie}.html`), m.html);
      console.log(`  aanvraag (niet verstuurd): voorbeelden in .cache/aanvragen/${stempel}-*.html`);
    }
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(body));
  }

  // Nieuwsbrief aanmelden: zelfde controle en mail als de Supabase-functie nieuwsbrief-aanmelden, maar zonder database
  // en zonder versturen. De bevestigingsmail komt als voorbeeld in .cache/nieuwsbrief/. Bevestigen (formulier met a=<code>)
  // stuurt bij een geldige code door naar /nieuwsbrief/welkom/, anders naar /nieuwsbrief/verlopen/.
  if (p === '/api/nieuwsbrief-aanmelden') {
    if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }); return res.end(); }
    const delen = [];
    let lengte = 0;
    for await (const stuk of req) { delen.push(stuk); lengte += stuk.length; if (lengte > 5_000) break; }
    const ruw = Buffer.concat(delen).toString('utf8');
    if (String(req.headers['content-type'] || '').includes('application/x-www-form-urlencoded')) {
      const code = new URLSearchParams(ruw).get('a') || '';
      res.writeHead(303, { Location: CODE.test(code) ? '/nieuwsbrief/welkom/' : '/nieuwsbrief/verlopen/', 'Cache-Control': 'no-store' });
      return res.end();
    }
    let invoer = null;
    try { invoer = JSON.parse(ruw); } catch { /* ongeldig */ }
    const { waarden, fouten, spam } = invoer ? controleerAanmelding(invoer) : { fouten: { email: 'Ongeldig verzoek.' } };
    let status = 200;
    let body = { ok: true };
    if (Object.keys(fouten).length) { status = 422; body = { ok: false, fouten }; }
    else if (!spam) {
      const bericht = bevestigBericht({ ...waarden, link: `http://localhost:${PORT}/nieuwsbrief/bevestigen/?a=${maakCode()}` });
      const map = path.join(ROOT, '.cache/nieuwsbrief');
      fs.mkdirSync(map, { recursive: true });
      const bestand = `${new Date().toISOString().replace(/[:.]/g, '-')}-bevestigen.html`;
      fs.writeFileSync(path.join(map, bestand), bericht.html);
      console.log(`  nieuwsbrief-aanmelding (niet verstuurd): voorbeeld in .cache/nieuwsbrief/${bestand}`);
      body = { ok: true, voorbeeld: bericht };
    }
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(body));
  }

  if (p === '/api/bierkaart') {
    let data = JSON.parse(await bewaar.lees('nu') || 'null');
    if (!data) { data = await bierkaart({ env, bewaar }); await bewaar.schrijf('nu', JSON.stringify(data), 60); }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(antwoordVoor(data, url.searchParams.get('heb'))));
  }

  const r = redirectVoor(p);
  if (r) { res.writeHead(r.code, { Location: r.naar }); return res.end(); }

  let bestand = path.join(DIST, p);
  if (!bestand.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(bestand) && fs.statSync(bestand).isDirectory()) {
    if (!p.endsWith('/')) { res.writeHead(301, { Location: `${p}/${url.search}` }); return res.end(); }
    bestand = path.join(bestand, 'index.html');
  }
  if (!fs.existsSync(bestand)) {
    res.writeHead(404, { 'Content-Type': TYPES['.html'] });
    const nf = path.join(DIST, '404.html');
    return res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : 'Niet gevonden');
  }
  const ext = path.extname(bestand);
  const kopjes = { ...(ext === '.html' ? globaleHeaders(p) : {}), 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': /\/(assets|css|js)\//.test(p) ? 'public, max-age=31536000, immutable' : 'no-cache', ...(process.env.MEET ? {} : { 'X-Robots-Tag': 'noindex' }) };
  // Comprimeren zoals een echte host (brotli of gzip) voor tekstbestanden
  const tekst = ['.html', '.css', '.js', '.json', '.svg', '.xml', '.txt', '.webmanifest'].includes(ext);
  const acc = String(req.headers['accept-encoding'] || '');
  const stroom = () => fs.createReadStream(bestand).on('error', mislukt(res));
  if (tekst && /\bbr\b/.test(acc)) {
    res.writeHead(200, { ...kopjes, 'Content-Encoding': 'br', Vary: 'Accept-Encoding' });
    return stroom().pipe(zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } })).pipe(res);
  }
  if (tekst && /\bgzip\b/.test(acc)) {
    res.writeHead(200, { ...kopjes, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    return stroom().pipe(zlib.createGzip({ level: 9 })).pipe(res);
  }
  // Video: byte-ranges zoals een echte host (nodig om te spoelen, en voor Safari). Per verzoek hooguit
  // 2 MB, in één keer gelezen: zo blijft er geen bestand open staan terwijl de browser de download
  // pauzeert. Een open bestand in dist/ blokkeert op Windows het wisselen van de map bij een nieuwe bouw.
  if (ext === '.mp4') {
    const grootte = fs.statSync(bestand).size;
    const bereik = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
    if (!bereik) {
      res.writeHead(200, { ...kopjes, 'Accept-Ranges': 'bytes', 'Content-Length': grootte });
      return res.end(fs.readFileSync(bestand));
    }
    const start = bereik[1] ? Number(bereik[1]) : Math.max(0, grootte - Number(bereik[2]));
    const gevraagd = bereik[1] && bereik[2] ? Math.min(Number(bereik[2]), grootte - 1) : grootte - 1;
    if (start >= grootte || start > gevraagd) { res.writeHead(416, { 'Content-Range': `bytes */${grootte}` }); return res.end(); }
    const eind = Math.min(gevraagd, start + 2 * 1024 * 1024 - 1);
    const stuk = Buffer.alloc(eind - start + 1);
    const fd = fs.openSync(bestand, 'r');
    try { fs.readSync(fd, stuk, 0, stuk.length, start); } finally { fs.closeSync(fd); }
    res.writeHead(206, { ...kopjes, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${eind}/${grootte}`, 'Content-Length': stuk.length });
    return res.end(stuk);
  }
  res.writeHead(200, kopjes);
  stroom().pipe(res);
}

if (!args.has("--geen-bouw")) await bouw();
// Alleen op deze computer te openen, niet voor anderen op hetzelfde wifi-netwerk. Wil je de site op je telefoon bekijken?
// Start dan met --netwerk (Windows vraagt daarna of de firewall dat mag toestaan).
const gestart = () => console.log(`\nDé Wieëtsjaf lokaal: http://localhost:${PORT}\n`);
if (args.has('--netwerk')) server.listen(PORT, gestart);
else {
  server.listen(PORT, '127.0.0.1', gestart);
  http.createServer(server.listeners('request')[0]).on('error', () => {}).listen(PORT, '::1'); // 'localhost' is soms IPv6
}

if (args.has('--watch')) {
  let timer = null;
  const opnieuw = () => { clearTimeout(timer); timer = setTimeout(() => bouw(), 150); };
  for (const map of ['src', 'css', 'js', 'data', 'assets/brand', 'assets/icons']) {
    fs.watch(path.join(ROOT, map), { recursive: true }, (_e, f) => { if (f && !String(f).includes('generated')) opnieuw(); });
  }
  console.log('Wacht op wijzigingen in src/, css/, js/, data/ …');
}
