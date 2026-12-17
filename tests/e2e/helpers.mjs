import fs from 'node:fs';

/** Alle pagina's uit de gebouwde sitemap (paden). */
export function paginas() {
  const xml = fs.readFileSync('dist/sitemap.xml', 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
}

/** Verzamel console-fouten en paginafouten. */
export function volgFouten(page) {
  const fouten = [];
  page.on('pageerror', (e) => fouten.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') fouten.push(`console: ${m.text()}`); });
  return fouten;
}

/** Blokkeer alle externe verzoeken (geen echte reserveringen, geen tracking tijdens tests). */
export async function blokkeerExtern(page) {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
}

/**
 * Bezoeker die de cookiemelding al heeft beantwoord (alles geweigerd), zodat de melding
 * de pagina niet afdekt. Gebruik: test.use({ storageState: keuzeGemaakt() }).
 * Pagina's als eerste bezoek (melding open) test paginas.spec.mjs.
 */
export function keuzeGemaakt(origin = 'http://localhost:4322') {
  const { consent } = JSON.parse(fs.readFileSync('data/integraties.json', 'utf8'));
  const keuzes = Object.fromEntries(consent.categorieen.map((c) => [c.id, false]));
  const waarde = JSON.stringify({ versie: consent.versie || 1, keuzes, datum: '2026-12-17T00:00:00.000Z' });
  return { cookies: [], origins: [{ origin, localStorage: [{ name: 'wieetsjaf-toestemming', value: waarde }] }] };
}
