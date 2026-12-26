// Rondkijken in de 360°-foto's (js/modules/rondkijken.js): niets laden vóór de klik, bedienen, wisselen en sluiten.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import { blokkeerExtern, keuzeGemaakt, volgFouten } from './helpers.mjs';

test.use({ storageState: keuzeGemaakt() });

const { plekken } = JSON.parse(fs.readFileSync('data/rondkijken.json', 'utf8'));
const PAGINAS = { kluis: '/de-kluis/', fridge: '/walk-in-fridge/', zaal: '/de-zaal/' };
const kijkt = async (page) => (await page.locator('.rondkijker').getAttribute('data-kijkt') || '').split(',').map(Number);

/** Houdt bij welke 360°-bestanden er geladen worden. */
function volgBeelden(page) {
  const uit = [];
  page.on('request', (r) => { if (r.url().includes('/assets/360/')) uit.push(new URL(r.url()).pathname.split('/').pop()); });
  return uit;
}
const kan360 = (page) => page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
async function open(page, pad) {
  await blokkeerExtern(page);
  await page.goto(pad);
  test.skip(!await kan360(page), 'deze testbrowser heeft geen WebGL 2');
  await page.locator('[data-rondkijken]').click();
  await expect(page.locator('.rondkijker')).toBeVisible();
  await expect(page.locator('.rondkijker')).toHaveAttribute('data-kijkt', /\d/);
  await expect(page.locator('.rondkijker')).not.toHaveAttribute('data-staat');
}

test.describe('Rondkijken (360°)', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const [plek, pad] of Object.entries(PAGINAS)) {
    test(`${plek}: laadt pas na een klik en opent in de goede richting`, async ({ page }) => {
      const fouten = volgFouten(page), beelden = volgBeelden(page);
      await blokkeerExtern(page);
      await page.goto(pad, { waitUntil: 'load' });
      await page.locator('[data-rondkijken]').scrollIntoViewIfNeeded();
      await page.waitForLoadState('networkidle');
      expect(beelden, 'geen 360°-bestanden vóór de klik').toEqual([]);
      const stand = plekken[plek].standen[0];
      if (!await kan360(page)) return;
      await page.locator('[data-rondkijken]').click();
      const kijker = page.locator('.rondkijker');
      await expect(kijker).toHaveAttribute('data-kijkt', `${(stand.draai + 360) % 360},${stand.hoogte}`);
      await expect.poll(() => beelden.length).toBe(7); // één klein bestand en zes scherpe kanten
      expect(beelden[0]).toBe(`${stand.id}-klein.webp`);
      await expect(kijker.locator('.rondkijker__standen button')).toHaveCount(plekken[plek].standen.length > 1 ? plekken[plek].standen.length : 0);
      expect(fouten.filter((f) => !/ERR_FAILED|NS_ERROR|access control|Failed to load resource|GL Driver/i.test(f))).toEqual([]);
    });
  }

  test('slepen, tikken, toetsen en zoomen', async ({ page }) => {
    await open(page, '/de-kluis/');
    const vak = page.locator('.rondkijker__beeld');
    const { width: b, height: h } = await vak.boundingBox();
    const start = await kijkt(page);
    await expect(page.locator('.rondkijker__hint')).toHaveCSS('opacity', '1');
    // Naar links slepen draait naar rechts
    await page.mouse.move(b * 0.7, h * 0.4);
    await page.mouse.down();
    await page.mouse.move(b * 0.5, h * 0.4, { steps: 5 });
    await page.mouse.move(b * 0.3, h * 0.4, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await kijkt(page))[0]).toBeGreaterThan(start[0] + 8);
    await expect(page.locator('.rondkijker__hint')).toHaveCSS('opacity', '0');
    // Tikken op een plek links van het midden draait daarheen
    const naSlepen = (await kijkt(page))[0];
    await page.mouse.click(b * 0.2, h * 0.4);
    await expect.poll(async () => (await kijkt(page))[0]).toBeLessThan(naSlepen - 8);
    // Pijltjes werken meteen, zonder eerst iets aan te klikken
    const naTik = (await kijkt(page))[0];
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await kijkt(page))[0]).toBeGreaterThan(naTik + 10);
    // Helemaal naar beneden: het logo onder het statief (lager dan -72 graden) blijft buiten beeld
    for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(200);
    const halfBeeld = (Math.atan(h / 2 / Math.max(b / 2 / Math.tan(47.5 * Math.PI / 180), h / 2 / Math.tan(44 * Math.PI / 180))) * 180) / Math.PI;
    expect((await kijkt(page))[1] - halfBeeld).toBeGreaterThanOrEqual(-73);
    await page.getByRole('button', { name: 'Inzoomen' }).click();
    await page.getByRole('button', { name: 'Uitzoomen' }).click();
  });

  test('andere plek kiezen en sluiten met Escape of het kruisje', async ({ page }) => {
    const beelden = volgBeelden(page);
    await open(page, '/de-kluis/');
    const deur = page.getByRole('button', { name: 'Bij de deur' });
    await deur.click();
    await expect(deur).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.rondkijker')).toHaveAttribute('data-kijkt', '150,-8');
    expect(beelden).toContain('kluis-deur-klein.webp');
    await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
    await page.keyboard.press('Escape');
    await expect(page.locator('.rondkijker')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');
    await expect(page.locator('[data-rondkijken]')).toBeFocused();
    await page.locator('[data-rondkijken]').press('Enter');
    await page.getByRole('button', { name: 'Sluiten' }).click();
    await expect(page.locator('.rondkijker')).toHaveCount(0);
  });

  test('de terugknop sluit de kijker en houdt je op de pagina', async ({ page }) => {
    await open(page, '/de-kluis/');
    await expect.poll(() => page.evaluate(() => Boolean(history.state?.kijker))).toBe(true);
    await page.goBack();
    await expect(page.locator('.rondkijker')).toHaveCount(0);
    await expect(page).toHaveURL(/\/de-kluis\/$/);
    await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');
  });

  test('alle knoppen passen op een klein scherm en de kijker is toegankelijk', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, '/de-kluis/');
    for (const knop of await page.locator('.rondkijker button:visible').all()) {
      const r = await knop.boundingBox();
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(320);
      expect(Math.round(r.height)).toBeGreaterThanOrEqual(44);
    }
    const axe = await new AxeBuilder({ page }).include('.rondkijker').analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  });

  test('zonder verbinding komt er een melding met "Probeer opnieuw"', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/walk-in-fridge/');
    test.skip(!await kan360(page), 'deze testbrowser heeft geen WebGL 2');
    await page.route('**/assets/360/**', (r) => r.abort());
    await page.locator('[data-rondkijken]').click();
    await expect(page.getByText('De foto laadt niet.')).toBeVisible();
    await page.unroute('**/assets/360/**');
    await page.getByRole('button', { name: 'Probeer opnieuw' }).click();
    await expect(page.locator('.rondkijker')).toHaveAttribute('data-kijkt', /\d/);
    await expect(page.getByText('De foto laadt niet.')).toBeHidden();
  });

  test('zonder WebGL opent de link gewoon de foto', async ({ page }) => {
    await blokkeerExtern(page);
    await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    await page.goto('/de-zaal/');
    await page.locator('[data-rondkijken]').click();
    await expect(page).toHaveURL(/\/assets\/images\/360-zaal-2400\.webp$/);
  });
});
