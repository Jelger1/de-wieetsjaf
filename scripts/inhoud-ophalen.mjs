// Haalt de inhoud uit het beheer (/beheer/, Supabase) op voor de bouw: wat op de site staat, plus geüploade foto's.
// Gebruikt alleen de publishable key: krijgt dus precies wat bezoekers mogen zien (geen concepten, geen notities).
// Haalt ook de bieren op die de zaak in Untappd bijhoudt, via onze eigen /api/bierkaart (daar staat de sleutel, niet hier).
//
//   node scripts/inhoud-ophalen.mjs                    ophalen naar .cache/inhoud/; bij een storing stoppen (exit 1),
//                                                      zodat er nooit een site met een verouderde agenda online komt
//   node scripts/inhoud-ophalen.mjs --als-het-kan      lokaal: bij een storing een melding en verder met data/*.json
//   node scripts/inhoud-ophalen.mjs --vergelijk <url> [<url>]  alleen kijken of de inhoud verschilt van wat online staat
//                                                      (<url>/inhoud-status.json); schrijft nodig=true|false naar $GITHUB_OUTPUT.
//                                                      Is het beheer even niet bereikbaar: nodig=false. Een echte fout: exit 1
//
// Daarna: node scripts/build.mjs --inhoud   (bouwt met deze inhoud in plaats van data/agenda.json, arrangementen.json, menukaart.json en openingstijden.json)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { naarSite } from '../js/lib/agenda-regels.js';
import { tijdenNaarSite, TIJDEN_ID } from '../js/lib/tijden-regels.js';
import { groepNaarSite } from '../js/lib/menu-regels.js';
import { beermondayNaarSite, BEERMONDAY_ID } from '../js/lib/beermonday-regels.js';
import { arrNaarSite } from '../js/lib/arrangement-regels.js';
import { controleerBierkaart } from '../js/lib/bier-regels.js';
import { moetBouwen, andereBieren } from './vergelijk.mjs';
import { haalEtiketten } from './bier-etiketten.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UIT = path.join(ROOT, '.cache/inhoud');
const SITE = 'https://www.wieetsjaf.nl';
const args = process.argv.slice(2);
const alsHetKan = args.includes('--als-het-kan');
const vergelijkUrls = args.includes('--vergelijk') ? args.slice(args.indexOf('--vergelijk') + 1).filter((a) => a.startsWith('http')) : [];
const nodigIs = (nodig) => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `nodig=${nodig}\n`); };
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/supabase.json'), 'utf8'));
const kop = { apikey: config.publishableKey, Authorization: `Bearer ${config.publishableKey}` };

export const vingerafdruk = (rijen) => crypto.createHash('sha1')
  .update(rijen.map((r) => `${r.soort}/${r.id}@${r.bijgewerkt_op}`).sort().join('\n')).digest('hex').slice(0, 16);

async function haal(pad) {
  let r;
  try {
    r = await fetch(`${config.url}/rest/v1/${pad}`, { headers: kop, signal: AbortSignal.timeout(20_000) });
  } catch (fout) { throw Object.assign(new Error(`niet bereikbaar (${fout.message})`), { storing: true }); }
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status} bij ${pad.split('?')[0]}: ${(await r.text()).slice(0, 200)}`), { storing: r.status >= 500 || r.status === 429 });
  return r.json();
}

/** De vingerafdrukken van wat online staat; '' als die er (nog) niet zijn, null als het adres even niet te bereiken is. */
async function opDeSite(url) {
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/inhoud-status.json?t=${Date.now()}`, { signal: AbortSignal.timeout(15_000) });
    if (r.status === 404) return { inhoud: '', bier: '' };
    if (!r.ok) return { inhoud: null, bier: null };
    const s = await r.json();
    return { inhoud: s.vingerafdruk || '', bier: s.bier || '' };
  } catch { return { inhoud: null, bier: null }; }
}

/** De bierkaart van een adres, of null als daar (nog) geen goede lijst staat. Een storing bij Untappd houdt de bouw nooit tegen. */
async function bierVan(pad) {
  try {
    const r = await fetch(`${SITE}${pad}?t=${Date.now()}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
    const d = r.ok ? await r.json() : null;
    return d && (d.status ?? 'ok') === 'ok' ? controleerBierkaart(d) : null;
  } catch { return null; }
}

async function download(url, doel) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`foto niet gevonden (HTTP ${r.status}): ${url.split('/site-beelden/')[1]}`);
  fs.mkdirSync(path.dirname(doel), { recursive: true });
  fs.writeFileSync(doel, Buffer.from(await r.arrayBuffer()));
}

/** Geüploade foto: naar de eigen server halen (zoals de privacyverklaring belooft) en registreren als gewone afbeelding */
async function haalFoto(e, naam, beelden, waarschuwingen) {
  const info = e.afbeeldingInfo || {};
  delete e.afbeeldingInfo;
  if (!String(e.afbeelding || '').startsWith('upload:')) return;
  const pad = e.afbeelding.slice(7);
  const breedtes = (info.breedtes || []).filter((w) => Number.isInteger(w) && w > 0 && w <= 2400);
  if (!/^[a-z0-9][a-z0-9\-/]*$/.test(pad) || !breedtes.length || !info.ratio) {
    waarschuwingen.push(`${naam}: foto onvolledig, zonder foto gebouwd`);
    delete e.afbeelding;
    return;
  }
  try {
    const basis = `${config.url}/storage/v1/object/public/site-beelden/${pad}`;
    // Normaal webp in alle breedtes + één jpg als terugval; oudere Safari uploadt alleen jpg (formaat 'jpg')
    const alleenJpg = info.formaat === 'jpg';
    const terugval = breedtes.includes(960) ? 960 : breedtes[Math.min(1, breedtes.length - 1)];
    if (!alleenJpg) for (const w of breedtes) await download(`${basis}-${w}.webp`, path.join(UIT, 'beelden', `${pad}-${w}.webp`));
    await download(`${basis}-${terugval}.jpg`, path.join(UIT, 'beelden', `${pad}-${terugval}.jpg`));
    const sleutel = `upload-${pad.replace(/[^a-z0-9]+/g, '-')}`;
    beelden[sleutel] = {
      item: { alt: String(info.alt || '').slice(0, 200), alias: `beheer/${pad}` },
      gen: { varianten: breedtes.map((w) => ({ w, h: Math.round(w / info.ratio) })), fallback: `beheer/${pad}-${terugval}.jpg`, ratio: info.ratio, formaten: alleenJpg ? [] : ['webp'] },
    };
    e.afbeelding = sleutel;
  } catch (fout) {
    waarschuwingen.push(`${naam}: ${fout.message}; zonder foto gebouwd`);
    delete e.afbeelding;
  }
}

async function hoofd() {
  const rijen = await haal('site_items?select=soort,id,data,bijgewerkt_op&op_site=eq.true&order=id');
  const afdruk = vingerafdruk(rijen);

  if (vergelijkUrls.length) {
    const [bier, ...online] = await Promise.all([bierVan('/api/bierkaart'), ...vergelijkUrls.map(opDeSite)]);
    const beheer = moetBouwen(online.map((o) => o.inhoud), afdruk);
    const bieren = andereBieren(online.map((o) => o.bier), bier?.afdruk);
    const overzicht = (wat) => vergelijkUrls.map((u, i) => `${new URL(u).host} ${online[i][wat] ?? 'onbereikbaar'}`).join(', ');
    console.log(`Inhoud ${beheer ? 'gewijzigd' : 'ongewijzigd'} (beheer ${afdruk}; ${overzicht('inhoud')})`);
    console.log(`Bieren ${bieren ? 'gewijzigd' : 'ongewijzigd'} (Untappd ${bier?.afdruk ?? 'niet opgehaald'}; ${overzicht('bier')})`);
    nodigIs(beheer || bieren);
    return;
  }

  const waarschuwingen = [];
  const evenementen = [];
  const beelden = {};
  const status = {};
  fs.rmSync(UIT, { recursive: true, force: true });
  for (const r of rijen.filter((x) => x.soort === 'agenda')) {
    const e = naarSite(r.id, r.data);
    if (!e) { waarschuwingen.push(`agenda '${r.id}' overgeslagen: titel, datum of korte tekst ontbreekt`); continue; }
    status[`agenda/${r.id}`] = r.bijgewerkt_op;
    await haalFoto(e, `agenda '${r.id}'`, beelden, waarschuwingen);
    evenementen.push(e);
  }
  // Arrangementen: precies wat in het beheer op de site staat
  const arrangementen = [];
  for (const r of rijen.filter((x) => x.soort === 'arrangement')) {
    const a = arrNaarSite(r.id, r.data);
    if (!a) throw new Error(`arrangement '${r.id}' in het beheer klopt niet`);
    status[`arrangement/${r.id}`] = r.bijgewerkt_op;
    await haalFoto(a, `arrangement '${r.id}'`, beelden, waarschuwingen);
    arrangementen.push(a);
  }
  // Beermonday, openingstijden en menukaart. Klopt daar iets niet (kan alleen buiten het beheer om), dan stopt de bouw: de vorige
  // versie van de site blijft staan, liever dan verkeerde tijden of prijzen.
  let openingstijden = null;
  let beermonday = null;
  const menukaart = {};
  for (const r of rijen) {
    if (r.soort === 'openingstijden' && r.id === TIJDEN_ID) {
      openingstijden = tijdenNaarSite(r.data);
      if (!openingstijden) throw new Error('de openingstijden in het beheer kloppen niet');
    } else if (r.soort === 'beermonday' && r.id === BEERMONDAY_ID) {
      beermonday = beermondayNaarSite(r.data);
      if (!beermonday) throw new Error('Beermonday in het beheer klopt niet');
    } else if (r.soort === 'menukaart') {
      menukaart[r.id] = groepNaarSite(r.data);
      if (!menukaart[r.id]) throw new Error(`menukaart '${r.id}' in het beheer klopt niet`);
    } else continue;
    status[`${r.soort}/${r.id}`] = r.bijgewerkt_op;
  }
  evenementen.sort((a, b) => a.start.localeCompare(b.start));
  fs.mkdirSync(UIT, { recursive: true });
  // De bieren: van Untappd, of anders wat er nu online staat. Is dat er ook niet, dan gebruikt de bouw data/bierkaart.json.
  const bier = await bierVan('/api/bierkaart') || await bierVan('/bierkaart.json');
  if (bier) {
    fs.writeFileSync(path.join(UIT, 'bierkaart.json'), JSON.stringify(bier));
    const etiketten = await haalEtiketten(bier, path.join(UIT, 'bier-labels'));
    console.log(`Bieren opgehaald: ${bier.menus.map((m) => `${m.naam} ${m.groepen.reduce((n, g) => n + g.bieren.length, 0)}`).join(', ')}; ${etiketten} etiketten (vingerafdruk ${bier.afdruk})`);
  } else waarschuwingen.push('bierkaart: niets op te halen; de bouw gebruikt data/bierkaart.json');
  fs.writeFileSync(path.join(UIT, 'agenda.json'), JSON.stringify({ opgehaald: new Date().toISOString(), vingerafdruk: afdruk, status, evenementen, beelden, beermonday, arrangementen, openingstijden, menukaart }, null, 1));
  console.log(`Inhoud opgehaald: ${evenementen.length} evenementen, ${arrangementen.length} arrangementen, Beermonday ${beermonday ? 'ja' : 'nee'}, ${Object.keys(beelden).length} eigen foto's, ${Object.keys(menukaart).length} menugroepen, openingstijden ${openingstijden ? 'ja' : 'nee'} (vingerafdruk ${afdruk})`);
  for (const w of waarschuwingen) console.log(`  ! ${w}`);
}

try {
  await hoofd();
} catch (fout) {
  if (vergelijkUrls.length && fout.storing) {
    console.log(`Beheer: ${fout.message}. Over tien minuten opnieuw.`);
    nodigIs(false);
  } else if (alsHetKan) {
    console.warn(`Inhoud uit het beheer niet opgehaald (${fout.message}); de bouw gebruikt de bestanden in data/.`);
  } else {
    console.error(`Inhoud uit het beheer niet opgehaald: ${fout.message}`);
    process.exit(1);
  }
}
