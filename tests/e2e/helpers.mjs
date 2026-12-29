import fs from 'node:fs';

/** Alle pagina's uit de gebouwde sitemap (paden). */
export function paginas() {
  const xml = fs.readFileSync('dist/sitemap.xml', 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
}

/** De datum van over zoveel dagen ('2027-03-10'). Zo klopt een test volgend jaar ook nog. */
export const overDagen = (n, nu = Date.now()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(new Date(nu + n * 864e5));
/** 'zaterdag 6 februari 2027' */
export const datumVoluit = (iso) => new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

/** Verzamel console-fouten en paginafouten. */
export function volgFouten(page) {
  const fouten = [];
  const alleenLokaal = /^Prefetch request denied: URL must be secure/; // Safari haalt alleen via https vooruit op, dus niet hier
  page.on('pageerror', (e) => fouten.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !alleenLokaal.test(m.text())) fouten.push(`console: ${m.text()}`); });
  return fouten;
}

/** Blokkeer alle externe verzoeken (geen echte reserveringen, geen tracking tijdens tests). */
export async function blokkeerExtern(page) {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
}

/**
 * Bezoeker die de cookiemelding al heeft beantwoord (alles geweigerd) en de popup voor de nieuwsbrief al zag,
 * zodat die de pagina niet afdekken. Gebruik: test.use({ storageState: keuzeGemaakt() }).
 * Pagina's als eerste bezoek (melding open) test paginas.spec.mjs.
 */
export function keuzeGemaakt(origin = 'http://localhost:4322', { popup = false } = {}) {
  const { consent } = JSON.parse(fs.readFileSync('data/integraties.json', 'utf8'));
  const keuzes = Object.fromEntries(consent.categorieen.map((c) => [c.id, false]));
  const waarde = JSON.stringify({ versie: consent.versie || 1, keuzes, datum: '2026-12-17T00:00:00.000Z' });
  return { cookies: [], origins: [{ origin, localStorage: [{ name: 'wieetsjaf-toestemming', value: waarde }, ...(popup ? [] : [{ name: 'wieetsjaf-nieuwsbrief', value: 'aangemeld' }])] }] };
}

/**
 * Klik op een link naar een pagina die een halve seconde op zich laat wachten, en geef terug hoe de link er in die tijd
 * uitzag. Dat meten we in de pagina zelf: Playwright wacht tijdens het laden, en wat de browser vooraf ophaalt gaat langs
 * page.route heen (daarom gaan die regels eerst weg).
 */
export async function klikOpTragePagina(page, link, pad) {
  await page.route(`**${pad}`, async (r) => { await new Promise((ok) => setTimeout(ok, 500)); await r.continue(); });
  await page.evaluate(() => document.querySelector('script[type="speculationrules"]')?.remove());
  await link.evaluate((a) => {
    new MutationObserver((_, kijk) => {
      if (!a.hasAttribute('aria-busy')) return;
      kijk.disconnect(); // bij het verlaten van de pagina wordt alles weer opgeruimd; dat telt niet mee
      sessionStorage.setItem('tussentijd', JSON.stringify({ bezig: a.getAttribute('aria-busy'), klasse: a.className, zichtbaar: a.getBoundingClientRect().height > 0 }));
    }).observe(a, { attributes: true });
  });
  await link.click({ noWaitAfter: true });
  await page.waitForURL(`**${pad}`);
  return JSON.parse(await page.evaluate(() => sessionStorage.getItem('tussentijd')));
}
