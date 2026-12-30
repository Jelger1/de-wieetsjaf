// Maakt van een uitgeschreven wandelroute één A4 om te printen: voorop de kaart, achterop de stappen.
// Gebruik: node scripts/wandelpdf.mjs 1760
import fs from 'node:fs';
import { chromium } from 'playwright';
import { gelopen, afstandTekst } from '../js/lib/route-volgen.js';
import { ROUTEMAP, vet } from '../src/lib/wandelroute.mjs';

const nummer = process.argv[2]; const lees = (f) => fs.readFileSync(`${ROUTEMAP}/${nummer}-${f}`, 'utf8');
const r = JSON.parse(lees('stappen.json')); const k = JSON.parse(lees('route.json')); const m = gelopen(k.route);
const site = JSON.parse(fs.readFileSync('data/site.json', 'utf8'));
const font = (f) => fs.readFileSync(`assets/fonts/${f}.woff2`).toString('base64');
const xs = k.route.map((p) => p[0]); const ys = k.route.map((p) => p[1]);
// Uitsnede: de route met wat ruimte eromheen, in de verhouding van het kaartvak
const B = 186; const H = 219; const hoog = Math.max(...ys) - Math.min(...ys) + 120; const breed = hoog * B / H; const y0 = Math.min(...ys) - 65;
const x0 = Math.max(0, Math.min(k.w - breed, (Math.min(...xs) + Math.max(...xs)) / 2 - breed / 2)); const e = hoog / H; // e = meters per mm
const lijn = `M${k.route.map((p) => p.join(' ')).join('L')}`;
const pijlen = []; for (let a = 110, i = 0; a < m.at(-1) - 60; a += 200) { while (m[i + 1] < a) i++; const [ax, ay] = k.route[i]; const [bx, by] = k.route[i + 1]; const t = (a - m[i]) / (m[i + 1] - m[i]); pijlen.push(`<path d="M${-1.1 * e} ${-1 * e}L${1.1 * e} 0L${-1.1 * e} ${1 * e}Z" fill="#11271b" transform="translate(${ax + (bx - ax) * t} ${ay + (by - ay) * t}) rotate(${Math.atan2(by - ay, bx - ax) * 180 / Math.PI})"/>`); }
// Nummers naast de lijn: elk nummer schuift naar de kant waar het de andere nummers en de route het minst raakt
const R = 2.35 * e; const gezet = [];
const punten = r.stappen.map((s, i) => {
  if (!i) return ''; const [px, py] = k.route[s.i]; let beste = null;
  for (const af of [0, 1.25, 1.7, 2.3]) for (let g = 0; g < 360; g += 30) {
    const x = px + Math.cos(g * Math.PI / 180) * R * af; const y = py + Math.sin(g * Math.PI / 180) * R * af;
    const raak = gezet.reduce((t, q) => t + Math.max(0, 2.15 * R - Math.hypot(q[0] - x, q[1] - y)), 0) + Math.max(0, 5.2 * R - Math.hypot(k.route[0][0] - x, k.route[0][1] - y)) * 0.8;
    const score = raak * 6 + af * R; if (!beste || score < beste[0]) beste = [score, x, y];
  }
  const [, x, y] = beste; gezet.push([x, y]);
  return `<path d="M${px} ${py}L${x} ${y}" stroke="#11271b" stroke-width="${0.35 * e}"/><circle cx="${x}" cy="${y}" r="${R}" fill="#f1eee7" stroke="#11271b" stroke-width="${0.45 * e}"/><text x="${x}" y="${y + 1.05 * e}" text-anchor="middle" font-family="Hanken" font-weight="700" font-size="${2.95 * e}" fill="#11271b">${i + 1}</text>`;
}).join('');
const [sx, sy] = k.route[0]; const kaart = lees('kaart.svg').replace(/<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${breed} ${hoog}">`).replace('<rect width="100%" height="100%"', `<rect x="${x0}" y="${y0}" width="${breed}" height="${hoog}"`).replace(/<\/svg>\s*$/, `
<path d="${lijn}" fill="none" stroke="#11271b" stroke-width="${1.75 * e}" stroke-linejoin="round" stroke-linecap="round"/><path d="${lijn}" fill="none" stroke="#d0a550" stroke-width="${1.05 * e}" stroke-linejoin="round" stroke-linecap="round"/>${pijlen.join('')}${punten}
<rect x="${sx - 8.5 * e}" y="${sy - 3 * e}" width="${17 * e}" height="${6 * e}" rx="${0.8 * e}" fill="#11271b"/><text x="${sx}" y="${sy + 1.25 * e}" text-anchor="middle" font-family="Hanken" font-weight="700" font-size="${3.5 * e}" fill="#f5e6c5">Start</text></svg>`);
const tijd = `${Math.floor(r.minuten / 60)} uur en ${r.minuten % 60} minuten`;
const html = `<!doctype html><html lang="nl"><title>Wandelroute ${r.naam}</title><style>
@font-face{font-family:Hanken;src:url(data:font/woff2;base64,${font('hanken-grotesk')}) format('woff2');font-weight:300 800}
@font-face{font-family:KaartHanken;src:url(data:font/woff2;base64,${font('hanken-grotesk')}) format('woff2');font-weight:300 800}
@font-face{font-family:Bebas;src:url(data:font/woff2;base64,${font('bebas-neue')}) format('woff2')}
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:400 10.6pt/1.34 Hanken;color:#1d1e1a}p,h1,h2{margin:0}h1,h2{font-family:Bebas;font-weight:400;color:#11271b;line-height:.95}
.blad{width:210mm;height:297mm;padding:10mm 12mm 8mm;display:flex;flex-direction:column;break-after:page;overflow:hidden}.blad:last-child{break-after:auto}
.kop{display:flex;justify-content:space-between;align-items:flex-end;gap:8mm;margin-bottom:5mm}.kop h1{font-size:44pt}.kop p{font-size:12pt;margin-top:1.5mm}.kop svg{width:46mm;height:auto;flex:none;color:#11271b}
.kaart{height:${H}mm}.kaart svg{display:block;width:${B}mm;height:${H}mm}
.voet{display:flex;gap:7mm;align-items:center;margin-top:auto;padding-top:4mm}.voet .qr{width:24mm;flex:none}.voet svg{display:block;width:24mm;height:24mm}.voet p{font-size:10.6pt}.voet .bron{font-size:7.6pt;line-height:1.35;color:#4a4b45;margin-top:1.5mm}
.stappen{columns:2;column-gap:9mm;column-fill:auto;flex:1;min-height:0;margin:0;padding:0;list-style:none}.stap{position:relative;padding:0 0 2.15mm 10.2mm;min-height:11.6mm;break-inside:avoid}.nr{position:absolute;left:0;top:.2mm;width:6.8mm;height:6.8mm;border-radius:50%;border:.45mm solid #11271b;display:grid;place-items:center;font-weight:700;font-size:9.5pt;line-height:1}
.stap b,.stap strong{font-weight:750}.na{position:absolute;left:-1.6mm;width:10mm;top:7.6mm;text-align:center;font-size:7.4pt;line-height:1;color:#5a4310;font-weight:600;white-space:nowrap}.tussen{font-size:24pt}.uitleg{font-size:9.6pt;margin:1mm 0 3.2mm}</style><body>
<section class="blad"><div class="kop"><div><h1>${r.naam}</h1><p><b>${r.km} km</b>, ongeveer ${tijd}. ${r.zwaarte}.</p></div>${fs.readFileSync('assets/brand/woordmerk.svg', 'utf8').replace(/<\?xml[^>]*>/, '')}</div>
<div class="kaart">${kaart}</div>
<div class="voet"><div class="qr">${lees('qr.svg').replace(/<\?xml[^>]*>/, '')}</div><div><p><b>Start en einde:</b> Dé Wieëtsjaf, ${site.adres?.straat || 'Markt 47'}, Kerkrade. Telefoon <b>${site.telefoon?.weergave || site.telefoon || ''}</b>.</p><p>De stappen staan op de achterkant. Scan de code om de route op je telefoon te volgen.</p><p class="bron">Route: Wandelgids Euregio, nummer ${r.nummer}. Kaart: © OpenStreetMap-bijdragers. Wandelen is op eigen risico.</p></div></div></section>
<section class="blad"><h2 class="tussen">${r.naam}: stap voor stap</h2><p class="uitleg">Onder elk nummer staat hoe ver je dan ongeveer gelopen hebt.</p><ol class="stappen">${r.stappen.map((s, i) => `<li class="stap"><span class="nr">${i + 1}</span>${i ? `<span class="na">${afstandTekst(m[s.i])}</span>` : ''}${vet(s.t)}</li>`).join('')}</ol></section>`;
const b = await chromium.launch(); const p = await b.newPage(); await p.setContent(html); await p.evaluate(() => Promise.all(['400 12px Hanken', '700 12px Hanken', '600 12px KaartHanken', '20px Bebas'].map((f) => document.fonts.load(f)))); 
const past = await p.evaluate(() => { const ol = document.querySelector('.stappen'); const o = ol.getBoundingClientRect(); const l = [...ol.children].at(-1).getBoundingClientRect(); return { breedte: ol.scrollWidth <= ol.clientWidth + 1, over: Math.round((o.bottom - l.bottom) / 3.78) }; });
await p.pdf({ path: `${ROUTEMAP}/${nummer}.pdf`, preferCSSPageSize: true, printBackground: true, tagged: true }); await b.close();
console.log(`${nummer}.pdf`, Math.round(fs.statSync(`${ROUTEMAP}/${nummer}.pdf`).size / 1024), 'kB', past);
if (!past.breedte) { console.error('De stappen passen niet op één kant.'); process.exitCode = 1; }
