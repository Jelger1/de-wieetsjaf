// Gebruiksgemak op telefoon en computer (nakijkronde kerst 2026): wat je open doet kan de terugknop sluiten, foto's zijn
// aan te tikken, tijden en datums blijven bij elkaar en de voet herhaalt op een telefoon het menu niet.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { blokkeerExtern, keuzeGemaakt, paginas, volgFouten } from './helpers.mjs';

test.use({ storageState: keuzeGemaakt() });
test.beforeEach(async ({ page }) => { await blokkeerExtern(page); });

const TELEFOON = { width: 390, height: 844 };
const bron = (pad) => fs.readFileSync(`dist${pad}index.html`, 'utf8');
/** Alleen wat je op de pagina leest: geen kop, scripts, sjablonen of kenmerken */
const leesbaar = (html) => html.slice(html.indexOf('<body')).replace(/<(script|style|template|svg)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, '\n');

test('telefoon: de terugknop van Android sluit eerst het menu', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'alleen Chrome en Edge kennen dit signaal (CloseWatcher)');
  await page.setViewportSize(TELEFOON);
  await page.addInitScript(() => {
    const Echt = window.CloseWatcher;
    window.CloseWatcher = class extends Echt { constructor(...a) { super(...a); window.laatsteWachter = this; } };
  });
  await page.goto('/contact/');
  const knop = page.locator('.navknop');
  for (let i = 0; i < 2; i++) { // ook een tweede keer
    await knop.click();
    await expect(knop).toHaveAttribute('aria-expanded', 'true');
    await page.evaluate(() => window.laatsteWachter.close());
    await expect(knop).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#navpaneel')).toBeHidden();
  }
  expect(new URL(page.url()).pathname).toBe('/contact/');
});

test('binnenkomen op een onderdeel van de menukaart: je staat er meteen, zonder langs de hele kaart te razen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.bijBegin = getComputedStyle(document.documentElement).scrollBehavior; }));
  await page.goto('/menukaart/#borrel');
  expect(await page.evaluate(() => window.bijBegin)).toBe('auto');
  const boven = () => page.evaluate(() => Math.round(document.getElementById('borrel').getBoundingClientRect().top));
  await expect.poll(boven).toBeLessThan(260);
  expect(await boven()).toBeGreaterThan(-60);
  // Daarna gaat een sprong op de pagina zelf wel vloeiend
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('smooth');
});

test('telefoon: de bierlijst opent schermvullend; het kruisje en de terugknop brengen je terug op de pagina', async ({ page }) => {
  await page.route('https://business.untappd.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>embed (test)</p>' }));
  await page.route('**/api/bierkaart', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 'niet-geconfigureerd' }) }));
  await page.setViewportSize(TELEFOON);
  await page.goto('/bierkaart/');
  const knop = page.locator('[data-bierembed-laad]'), scherm = page.locator('dialog.bierscherm');
  await knop.click();
  await expect(scherm).toBeVisible();
  await expect(scherm.locator('iframe')).toHaveAttribute('src', /business\.untappd\.com/);
  const vlak = await scherm.boundingBox();
  expect(Math.round(vlak.width)).toBe(TELEFOON.width);
  expect(Math.round(vlak.height)).toBe(TELEFOON.height);
  await page.goBack();
  await expect(scherm).toBeHidden();
  expect(new URL(page.url()).pathname).toBe('/bierkaart/');
  await expect(knop).toBeFocused();
  await knop.click();
  await expect(scherm).toBeVisible();
  await scherm.locator('[data-actie="sluiten"]').click();
  await expect(scherm).toBeHidden();
  expect(new URL(page.url()).pathname).toBe('/bierkaart/');
});

test('homepage: ook een tik op de foto van de fridge of het seizoensblok brengt je erheen', async ({ page }) => {
  for (const [vak, naar] of [['.fridgeblok__beelden', '/walk-in-fridge/'], ['.seizoen', null]]) {
    await page.goto('/');
    const blok = page.locator(vak);
    if (!(await blok.count())) continue; // buiten het seizoen is er geen seizoensblok
    const doel = blok.locator('a.fotodoel');
    const pad = naar || await doel.getAttribute('href');
    await expect(doel).toHaveAttribute('href', pad);
    await expect(doel).toHaveAttribute('tabindex', '-1'); // met het toetsenbord en een schermlezer is de knop ernaast genoeg
    await doel.scrollIntoViewIfNeeded();
    await doel.click({ position: { x: 40, y: 120 } });
    await expect(page).toHaveURL(new RegExp(`${pad}$`));
  }
});

test('telefoon: onder de eerste foto staat of we open zijn, op een breed scherm staat dat in de band eronder', async ({ page }) => {
  await page.setViewportSize(TELEFOON);
  await page.goto('/');
  const status = page.locator('.held__status');
  await expect(status).toBeVisible();
  await expect(status).not.toBeEmpty();
  await expect(status).toBeInViewport();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(status).toBeHidden();
  await expect(page.locator('.vandaag [data-vandaag="zaak"]')).toBeVisible();
});

test('telefoon: de voet herhaalt het menu niet, en alles wat er weg is staat in het menu', async ({ page }) => {
  await page.setViewportSize(TELEFOON);
  await page.goto('/over-ons/');
  const links = await page.locator('.site-voet a[href^="/"]').evaluateAll((as) => as.map((a) => ({ pad: a.getAttribute('href'), zichtbaar: a.checkVisibility() })));
  const menu = await page.locator('#navpaneel a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  const verborgen = links.filter((l) => !l.zichtbaar).map((l) => l.pad);
  expect(verborgen.length).toBeGreaterThan(5);
  for (const pad of verborgen) expect(menu, `${pad} staat niet in de voet en ook niet in het menu`).toContain(pad);
  for (const pad of ['/privacy/', '/cookies/', '/agenda/#nieuwsbrief']) expect(links.find((l) => l.pad === pad)?.zichtbaar, pad).toBe(true);
  // Dagen met dezelfde tijden staan bij elkaar, elke tijd op één regel
  const regels = await page.locator('.site-voet__tijden dd').evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)));
  expect(regels.length).toBeGreaterThan(1);
  expect(regels.length).toBeLessThan(8);
  for (const r of regels) expect(r).toBeLessThan(1.5);
});

test('contact: parkeren, bus en trein en rolstoel staan bij de route', async ({ page, request }) => {
  await page.goto('/contact/#parkeren');
  const blok = page.locator('#parkeren');
  await expect(blok.getByRole('heading')).toHaveText('Parkeren en bereikbaarheid');
  for (const tekst of ['Kerkplein', 'Het eerste uur is gratis', 'op zondag parkeer je gratis', 'busstation Oranjeplein', 'De Kluis in de kelder niet']) await expect(blok).toContainText(tekst);
  await expect(blok.getByRole('link', { name: 'Tarieven en andere parkeerplaatsen' })).toHaveAttribute('href', /^https:\/\/www\.kerkrade\.nl\//);
  expect((await request.get('/gratis-parkeren-kerkrade-centrum/', { maxRedirects: 0 })).headers().location).toBe('/contact/#parkeren');
});

test('foto’s op elke tekstpagina zijn groter te bekijken', async ({ page }) => {
  test.slow();
  const fouten = volgFouten(page);
  const metFoto = paginas().filter((pad) => /<main[\s\S]*?<a [^>]*\bdata-foto[ >=][\s\S]*?<\/main>/.test(bron(pad)));
  expect(metFoto).toEqual(expect.arrayContaining(['/de-kluis/', '/groepen/', '/contact/', '/cadeaukaart/', '/high-wine/', '/over-ons/', '/walk-in-fridge/']));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const pad of metFoto) {
    await page.goto(pad);
    const link = page.locator('main a[data-foto]').first();
    await link.scrollIntoViewIfNeeded();
    await link.click();
    const kijker = page.locator('dialog[open]');
    await expect(kijker, pad).toBeVisible();
    await expect(kijker.locator('img').first(), pad).toHaveAttribute('alt', /\w/);
    await page.keyboard.press('Escape');
    await expect(kijker, pad).toHaveCount(0);
    // De kijker haalt zijn eigen stap uit de geschiedenis (history.back()); pas daarna verder naar de volgende pagina
    await expect.poll(() => page.evaluate(() => Boolean(history.state?.kijker)), { message: pad }).toBe(false);
    expect(new URL(page.url()).pathname).toBe(pad);
  }
  expect(fouten).toEqual([]);
});

test('een regel begint nooit met een los puntje', async ({ page }) => {
  test.slow();
  const metPunt = paginas().filter((pad) => bron(pad).includes('class="punt"'));
  expect(metPunt.length).toBeGreaterThan(3);
  for (const pad of metPunt) {
    await page.goto(pad);
    for (const breedte of [320, 390, 768]) {
      await page.setViewportSize({ width: breedte, height: 800 });
      const los = await page.locator('.punt').evaluateAll((punten) => punten.filter((p) => {
        if (!p.checkVisibility() || !p.previousSibling) return false;
        const r = document.createRange();
        r.selectNodeContents(p.previousSibling);
        const vorige = [...r.getClientRects()].filter((x) => x.width).at(-1), hier = p.getBoundingClientRect();
        return vorige && hier.top >= vorige.bottom - 2;
      }).map((p) => p.parentElement.textContent.trim().slice(0, 80)));
      expect(los, `${pad} op ${breedte} px`).toEqual([]);
    }
  }
});

test('een tijd, een datum en ’s avonds breken nooit af over twee regels', async ({}, info) => {
  test.skip(info.project.name !== 'chromium', 'kijkt naar de gebouwde bestanden, dus één keer is genoeg');
  const los = [];
  for (const pad of paginas()) {
    const m = leesbaar(bron(pad)).match(/.{0,30}(?:\d (?:uur|minuten|januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december)(?![a-z])|(?<![\p{L}\d])’s (?=[a-z])).{0,20}/gu);
    if (m) los.push(`${pad}: ${m.slice(0, 3).join(' / ')}`);
  }
  expect(los).toEqual([]);
});
