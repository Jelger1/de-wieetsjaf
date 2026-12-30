// Maakt van een uitgeschreven wandelroute een pdf om te printen: voorop de kaart, achterop de stappen.
// Passen de stappen niet op één kant, dan komen ze in grotere letters op drie kanten, met de weetjes erbij.
// Een route met vragen (de speurtocht) krijgt een apart vragenblad met schrijfregels en de antwoorden ondersteboven.
// Gebruik: node scripts/wandelpdf.mjs 1760
import fs from 'node:fs';
import { chromium } from 'playwright';
import { gelopen, afstandTekst } from '../js/lib/route-volgen.js';
import { ROUTEMAP, vet, vragenVan } from '../src/lib/wandelroute.mjs';

const nummer = process.argv[2]; const lees = (f) => fs.readFileSync(`${ROUTEMAP}/${nummer}-${f}`, 'utf8');
const heeft = (f) => fs.existsSync(`${ROUTEMAP}/${nummer}-${f}`);
const r = JSON.parse(lees('stappen.json')); let k = JSON.parse(lees('route.json')); const m = gelopen(k.route);
// Lange routes hebben voor op papier een eigen kaart, met grotere straatnamen. De route schuift mee naar die uitsnede.
const eigenKaart = heeft('print.svg');
if (eigenKaart) { const kp = JSON.parse(lees('print-route.json')); k = { ...kp, route: k.route.map(([x, y]) => [x + k.x0 - kp.x0, y + kp.y0 - k.y0]) }; }
const site = JSON.parse(fs.readFileSync('data/site.json', 'utf8'));
const font = (f) => fs.readFileSync(`assets/fonts/${f}.woff2`).toString('base64');
const xs = k.route.map((p) => p[0]); const ys = k.route.map((p) => p[1]);
// Uitsnede: de route met wat ruimte eromheen, in de verhouding van het kaartvak
const B = 186; const H = 219; const hoog = Math.max(...ys) - Math.min(...ys) + 120; const breed = hoog * B / H; const y0 = Math.min(...ys) - 65;
const x0 = Math.max(0, Math.min(k.w - breed, (Math.min(...xs) + Math.max(...xs)) / 2 - breed / 2)); const e = hoog / H; // e = meters per mm
const lijn = `M${k.route.map((p) => p.join(' ')).join('L')}`;
const pijlen = []; for (let a = 110, i = 0; a < m.at(-1) - 60; a += 200) { while (m[i + 1] < a) i++; const [ax, ay] = k.route[i]; const [bx, by] = k.route[i + 1]; const t = (a - m[i]) / (m[i + 1] - m[i]); pijlen.push(`<path d="M${-1.1 * e} ${-1 * e}L${1.1 * e} 0L${-1.1 * e} ${1 * e}Z" fill="#11271b" transform="translate(${ax + (bx - ax) * t} ${ay + (by - ay) * t}) rotate(${Math.atan2(by - ay, bx - ax) * 180 / Math.PI})"/>`); }
// Nummers naast de lijn: elk nummer schuift naar de kant waar het de andere nummers en de route het minst raakt
const R = (r.stappen.length > 45 ? 2.15 : 2.35) * e; const gezet = [];
const punten = r.stappen.map((s, i) => {
  if (!i) return ''; const [px, py] = k.route[s.i]; let beste = null;
  for (const af of [0, 1.25, 1.7, 2.3]) for (let g = 0; g < 360; g += 30) {
    const x = px + Math.cos(g * Math.PI / 180) * R * af; const y = py + Math.sin(g * Math.PI / 180) * R * af;
    const raak = gezet.reduce((t, q) => t + Math.max(0, 2.15 * R - Math.hypot(q[0] - x, q[1] - y)), 0) + Math.max(0, 5.2 * R - Math.hypot(k.route[0][0] - x, k.route[0][1] - y)) * 0.8;
    const score = raak * 6 + af * R; if (!beste || score < beste[0]) beste = [score, x, y];
  }
  const [, x, y] = beste; gezet.push([x, y]);
  return `<path d="M${px} ${py}L${x} ${y}" stroke="#11271b" stroke-width="${0.35 * e}"/><circle cx="${x}" cy="${y}" r="${R}" fill="#f1eee7" stroke="#11271b" stroke-width="${0.45 * e}"/><text x="${x}" y="${y + 1.05 * e}" text-anchor="middle" font-family="Hanken" font-weight="700" font-size="${(r.stappen.length > 45 ? 2.7 : 2.95) * e}" fill="#11271b">${i + 1}</text>`;
}).join('');
const [sx, sy] = k.route[0]; const kaart = lees(eigenKaart ? 'print.svg' : 'kaart.svg').replace(/<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${breed} ${hoog}">`).replace('<rect width="100%" height="100%"', `<rect x="${x0}" y="${y0}" width="${breed}" height="${hoog}"`).replace(/<\/svg>\s*$/, `
<path d="${lijn}" fill="none" stroke="#11271b" stroke-width="${1.75 * e}" stroke-linejoin="round" stroke-linecap="round"/><path d="${lijn}" fill="none" stroke="#d0a550" stroke-width="${1.05 * e}" stroke-linejoin="round" stroke-linecap="round"/>${pijlen.join('')}${punten}
<rect x="${sx - 8.5 * e}" y="${sy - 3 * e}" width="${17 * e}" height="${6 * e}" rx="${0.8 * e}" fill="#11271b"/><text x="${sx}" y="${sy + 1.25 * e}" text-anchor="middle" font-family="Hanken" font-weight="700" font-size="${3.5 * e}" fill="#f5e6c5">Start</text></svg>`);
const { vragen, bijStap } = vragenVan(r.stappen);
const na = (s, i) => (i ? `<span class="na">${afstandTekst(m[s.i])}</span>` : '');
const merk = (i) => (bijStap[i].length ? ` <span class="vraag">${bijStap[i].length > 1 ? 'Vragen' : 'Vraag'} ${bijStap[i].join(' en ').replace(/^(\d+) en (\d+) en /, '$1, $2 en ')}</span>` : '');
const stap = (s, i) => `<li class="stap"><span class="nr">${i + 1}</span>${na(s, i)}${vet(s.t)}${merk(i)}${s.w ? `<span class="weetje"><b>${s.kop}${/[?!]$/.test(s.kop) ? '' : '.'}</b> ${s.w}</span>` : ''}</li>`;
const tijd = `${Math.floor(r.minuten / 60)} uur${r.minuten % 60 ? ` en ${r.minuten % 60} minuten` : ''}`;
const html = `<!doctype html><html lang="nl"><title>Wandelroute ${r.naam}</title><style>
@font-face{font-family:Hanken;src:url(data:font/woff2;base64,${font('hanken-grotesk')}) format('woff2');font-weight:300 800}
@font-face{font-family:KaartHanken;src:url(data:font/woff2;base64,${font('hanken-grotesk')}) format('woff2');font-weight:300 800}
@font-face{font-family:Bebas;src:url(data:font/woff2;base64,${font('bebas-neue')}) format('woff2')}
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:400 10.6pt/1.34 Hanken;color:#1d1e1a}p,h1,h2{margin:0}h1,h2{font-family:Bebas;font-weight:400;color:#11271b;line-height:.95}
.blad{width:210mm;height:297mm;padding:10mm 12mm 8mm;display:flex;flex-direction:column;break-after:page;overflow:hidden}.blad:last-child{break-after:auto}
.kop{display:flex;justify-content:space-between;align-items:flex-end;gap:8mm;margin-bottom:5mm}.kop>div{min-width:0;flex:1}.kop h1{font-size:44pt;white-space:nowrap}.kop p{font-size:12pt;margin-top:1.5mm}.kop svg{width:46mm;height:auto;flex:none;color:#11271b}
.kaart{height:${H}mm}.kaart svg{display:block;width:${B}mm;height:${H}mm}
.voet{display:flex;gap:7mm;align-items:center;margin-top:auto;padding-top:4mm}.voet .qr{width:24mm;flex:none}.voet svg{display:block;width:24mm;height:24mm}.voet p{font-size:10.6pt}.voet .bron{font-size:7.6pt;line-height:1.35;color:#4a4b45;margin-top:1.5mm}
.stappen{columns:2;column-gap:9mm;column-fill:auto;flex:1;min-height:0;margin:0;padding:0;list-style:none}.stap{position:relative;padding:0 0 2.15mm 10.2mm;min-height:11.6mm;break-inside:avoid}.nr{position:absolute;left:0;top:.2mm;width:6.8mm;height:6.8mm;border-radius:50%;border:.45mm solid #11271b;display:grid;place-items:center;font-weight:700;font-size:9.5pt;line-height:1}
.stap b,.stap strong{font-weight:750}.na{position:absolute;left:-1.6mm;width:10mm;top:7.6mm;text-align:center;font-size:7.4pt;line-height:1;color:#5a4310;font-weight:600;white-space:nowrap}.tussen{font-size:24pt}.uitleg{font-size:9.6pt;margin:1mm 0 3.2mm}
.stappen{font-size:var(--letter,10.6pt)}.weetje{display:none}.ruim .weetje{display:block;margin-top:1mm;padding-left:2.5mm;border-left:.6mm solid #d0a550;font-size:.88em;line-height:1.32}.ruim .stap{padding-bottom:3.2mm}
.krap .stap{line-height:1.25;padding-bottom:1.35mm;min-height:10.9mm}.krap .stappen{column-gap:7mm}.blad.krap{padding:8mm 10mm 6mm}.heel{white-space:nowrap}.krap .uitleg{margin-bottom:2.4mm}
.vraag{display:inline-block;padding:0 1.4mm;border-radius:.8mm;background:#11271b;color:#f5e6c5;font-weight:700;font-size:.82em;line-height:1.45;white-space:nowrap}
.vragen{flex:1;display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(${Math.ceil(vragen.length / 2)},1fr);column-gap:9mm;margin:0;padding:0;list-style:none}.vragen li{position:relative;padding-left:9mm;display:flex;flex-direction:column;font-size:10.6pt;line-height:1.25}.vragen li::after{content:'';flex:1;border-bottom:.3mm solid #8a8676;margin-bottom:2.4mm;min-height:5.5mm}.vragen .nr{top:0;width:6.4mm;height:6.4mm;font-size:9pt}
.naam{display:flex;gap:8mm;font-size:11pt;margin:2mm 0 4.5mm}.naam span{flex:2;border-bottom:.3mm solid #8a8676}.naam span+span{flex:1}
.antwoorden{transform:rotate(180deg);border-bottom:.3mm solid #c9bfae;padding-bottom:2mm;font-size:7.8pt;line-height:1.4;color:#1d1e1a}</style><body>
<section class="blad"><div class="kop"><div><h1>${r.naam}</h1><p><b>${r.km} km</b>, ongeveer ${tijd}. ${r.zwaarte}.</p></div>${fs.readFileSync('assets/brand/woordmerk.svg', 'utf8').replace(/<\?xml[^>]*>/, '')}</div>
<div class="kaart">${kaart}</div>
<div class="voet"><div class="qr">${lees('qr.svg').replace(/<\?xml[^>]*>/, '')}</div><div><p><b>Start en einde:</b> Dé Wieëtsjaf, ${site.adres?.straat || 'Markt 47'}, Kerkrade. Telefoon <b>${site.telefoon?.weergave || site.telefoon || ''}</b>.</p><p>${vragen.length ? 'De stappen staan op de achterkant, de vragen op het tweede blad.' : '<span class="waar">De stappen staan op de achterkant.</span>'} Scan de code om de route op je telefoon te volgen.</p><p class="bron">Route: Wandelgids Euregio, nummer ${r.nummer}. Kaart: © OpenStreetMap-bijdragers. Wandelen is op eigen risico.</p></div></div></section>
<section class="blad${vragen.length ? ' krap' : ''}"><h2 class="tussen">${r.naam}: stap voor stap</h2><p class="uitleg">Onder elk nummer staat hoe ver je dan ongeveer gelopen hebt.${vragen.length ? ' Zie je <span class="vraag">Vraag</span>? Kijk dan goed om je heen en schrijf het antwoord op het vragenblad.' : ''}</p><ol class="stappen">${r.stappen.map(stap).join('')}</ol></section>
${vragen.length ? `<section class="blad"><h2 class="tussen">Vragen onderweg</h2><p class="uitleg">Bij de stappen zie je wanneer je een vraag kunt beantwoorden. Neem een pen mee!</p><p class="naam"><span>Naam</span><span>Datum</span></p>
<ol class="vragen">${vragen.map(([q], i) => `<li><span class="nr">${i + 1}</span>${q}</li>`).join('')}</ol><p class="antwoorden"><b>Antwoorden.</b> ${vragen.map(([, a], i) => `<b>${i + 1}</b> ${a}`).join('. ')}.</p></section>` : ''}`;
const b = await chromium.launch(); const p = await b.newPage(); await p.setContent(html); await p.evaluate(() => Promise.all(['400 12px Hanken', '700 12px Hanken', '600 12px KaartHanken', '20px Bebas'].map((f) => document.fonts.load(f)))); 
// Eerst op één kant (met een vragenblad erbij iets kleiner, zodat ouder en kind elk een eigen blad hebben).
// Lukt dat niet, dan op drie kanten: samen met de kaart precies twee bladen, met de grootste letter die past.
const past = await p.evaluate((kleinst) => {
  const kop = document.querySelector('.kop h1'); for (let g = 44; g > 28 && kop.scrollWidth > kop.clientWidth + 1; g -= 1) kop.style.fontSize = `${g}pt`;
  const vol = (ol) => ol.scrollWidth > ol.clientWidth + 1; const ol = document.querySelector('.stappen');
  const over = (o) => Math.round((o.getBoundingClientRect().bottom - o.lastElementChild.getBoundingClientRect().bottom) / 3.78);
  for (let letter = 10.6; letter >= kleinst; letter -= 0.1) { ol.style.setProperty('--letter', `${letter}pt`); if (!vol(ol)) return { kanten: 1, letter: Math.round(letter * 10) / 10, over: over(ol) }; }
  const blad = ol.closest('.blad'); const alle = [...ol.children]; const bladen = [blad];
  for (let i = 0; i < 2; i++) { const kopie = blad.cloneNode(true); kopie.querySelector('.uitleg').remove(); kopie.querySelector('h2').textContent += ' (vervolg)'; kopie.querySelector('h2').style.marginBottom = '4mm'; bladen.at(-1).after(kopie); bladen.push(kopie); }
  const lijsten = bladen.map((x) => { x.classList.add('ruim'); return x.querySelector('.stappen'); });
  for (let letter = 13; letter >= 10; letter -= 0.1) {
    for (const o of lijsten) { o.style.setProperty('--letter', `${letter}pt`); o.replaceChildren(); }
    let doel = 0;
    for (const li of alle) { lijsten[doel].append(li); if (doel < 2 && vol(lijsten[doel])) lijsten[++doel].append(li); }
    if (!vol(lijsten[2])) { const waar = document.querySelector('.waar'); if (waar) waar.textContent = 'De stappen staan op de achterkant en op het tweede blad.'; return { kanten: doel + 1, letter: Math.round(letter * 10) / 10, over: over(lijsten[doel]) }; }
  }
  return null;
}, Number(process.argv[3]) || (vragen.length ? 9.6 : 10.6));
const bladen = await p.evaluate(() => [...document.querySelectorAll('.blad')].map((x) => x.scrollHeight - x.clientHeight));
await p.pdf({ path: `${ROUTEMAP}/${nummer}.pdf`, preferCSSPageSize: true, printBackground: true, tagged: true }); await b.close();
console.log(`${nummer}.pdf`, Math.round(fs.statSync(`${ROUTEMAP}/${nummer}.pdf`).size / 1024), 'kB', past, 'buiten het blad:', bladen.join(' '));
if (!past || bladen.some((x) => x > 1)) { console.error('Niet alles past op het papier.'); process.exitCode = 1; }
