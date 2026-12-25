// Toestemming voor cookies. De meeste tests gebruiken een testpagina met een geblokkeerd script en twee soorten cookies,
// en controleren dat het pas na toestemming draait. Onderaan: de vraag zoals bezoekers hem op de site zien.
import { test, expect } from '@playwright/test';
import { blokkeerExtern, keuzeGemaakt } from './helpers.mjs';

const PAGINA = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Toestemmingstest</title><link rel="stylesheet" href="/css/site.css"></head><body>
<main><h1>Test</h1></main>
<footer><button type="button" data-consent-open>Cookievoorkeuren</button></footer>
<script type="text/plain" data-consent="marketing">window.__marketingGeladen = (window.__marketingGeladen || 0) + 1;</script>
<script type="module">import { initConsent } from '/js/modules/consent.js'; const open = initConsent({ actief: true, versie: 1, categorieen: [{ id: 'statistiek', naam: 'Statistieken', uitleg: 'x' }, { id: 'marketing', naam: 'Marketing', uitleg: 'y', cookies: ['_fbp'] }] }); document.querySelector('[data-consent-open]').addEventListener('click', open);</script>
</body></html>`;

test.beforeEach(async ({ page }) => {
  await page.route('**/__toestemming-test/', (r) => r.fulfill({ contentType: 'text/html', body: PAGINA }));
});

test('script draait niet vóór toestemming, wel na accepteren', async ({ page }) => {
  await page.goto('/__toestemming-test/');
  const dialoog = page.locator('dialog.toestemming');
  await expect(dialoog).toBeVisible();
  expect(await page.evaluate(() => window.__marketingGeladen)).toBeUndefined();
  // Niets staat vooraf aangevinkt
  await page.locator('summary').click();
  expect(await page.locator('dialog input[type=checkbox]:checked').count()).toBe(0);
  await page.getByRole('button', { name: 'Alles accepteren' }).click();
  await expect.poll(() => page.evaluate(() => window.__marketingGeladen)).toBe(1);
});

test('weigeren is even makkelijk en blokkeert; keuze is later te wijzigen', async ({ page }) => {
  await page.goto('/__toestemming-test/');
  await page.getByRole('button', { name: 'Alles weigeren' }).click();
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__marketingGeladen)).toBeUndefined();
  await page.reload();
  await expect(page.locator('dialog.toestemming')).toHaveCount(0); // keuze onthouden
  await page.getByRole('button', { name: 'Cookievoorkeuren' }).click();
  await expect(page.locator('dialog.toestemming')).toBeVisible();
  await page.getByRole('button', { name: 'Alles accepteren' }).click();
  await expect.poll(() => page.evaluate(() => window.__marketingGeladen)).toBe(1);
});

test('intrekken wist de cookies en stopt het script (herladen)', async ({ page }) => {
  await page.goto('/__toestemming-test/');
  await page.getByRole('button', { name: 'Alles accepteren' }).click();
  await expect.poll(() => page.evaluate(() => window.__marketingGeladen)).toBe(1);
  // Zoals een pixel doet: een cookie zetten
  await page.evaluate(() => { document.cookie = '_fbp=fb.1.test; path=/'; document.cookie = 'eigen=blijft; path=/'; });
  await page.getByRole('button', { name: 'Cookievoorkeuren' }).click();
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Alles weigeren' }).click()]);
  await expect(page.locator('dialog.toestemming')).toHaveCount(0); // keuze onthouden, geen nieuwe vraag
  expect(await page.evaluate(() => window.__marketingGeladen)).toBeUndefined();
  const cookies = await page.evaluate(() => document.cookie);
  expect(cookies).not.toContain('_fbp');
  expect(cookies).toContain('eigen=blijft');
});

test('op de site: één vraag met twee knoppen, en de uitleg is eerst te lezen', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/');
  const vraag = page.locator('dialog.toestemming');
  await expect(vraag).toBeVisible();
  // Er is één soort cookies: dan valt er niets 'zelf te kiezen', en staat meteen in beeld waar ze voor zijn
  expect((await vraag.locator('button').allTextContents()).map((t) => t.trim())).toEqual(['Weigeren', 'Accepteren']);
  await expect(vraag).toContainText('Facebook en Instagram');
  // 'Meer uitleg': die pagina is vrij te lezen, zonder dezelfde vraag eroverheen
  await vraag.getByRole('link', { name: 'Meer uitleg' }).click();
  await expect(page).toHaveURL(/\/cookies\/$/);
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForLoadState('load');
  await expect(vraag).toHaveCount(0);
  // Kiezen kan daar met de knop; daarna onthoudt de site de keuze
  await page.getByRole('button', { name: 'Cookievoorkeuren wijzigen' }).click();
  await vraag.getByRole('button', { name: 'Weigeren' }).click();
  await page.goto('/');
  await page.waitForLoadState('load');
  await expect(vraag).toHaveCount(0);
  await page.getByRole('button', { name: 'Cookievoorkeuren' }).click();
  await expect(vraag).toContainText('Je keuze is nu: weigeren');
});

test('afmelden voor de nieuwsbrief: de cookievraag staat niet voor de knop', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/nieuwsbrief/afmelden/?t=0b5e0c1a-1111-4222-8333-944445555666&c=proef');
  await page.waitForLoadState('load');
  await expect(page.getByRole('button', { name: 'Ja, meld me af' })).toBeInViewport();
  await expect(page.locator('dialog.toestemming')).toHaveCount(0);
  // Oude link zonder code: geen knop, wel hoe het wel kan
  await page.goto('/nieuwsbrief-afmelden/');
  await expect(page).toHaveURL(/\/nieuwsbrief\/afmelden\/$/);
  await expect(page.locator('[data-nieuwsbrief-fout]')).toContainText('dan halen we je van de lijst');
  await expect(page.getByRole('button', { name: 'Ja, meld me af' })).toBeHidden();
  // Op een gewone pagina komt de vraag gewoon
  await page.goto('/contact/');
  await expect(page.locator('dialog.toestemming')).toBeVisible();
});

test.describe('wie al gekozen heeft', () => {
  test.use({ storageState: keuzeGemaakt() });

  test('‘Cookievoorkeuren’ doet het meteen, ook als het script nog onderweg is', async ({ page }) => {
    await blokkeerExtern(page);
    await page.route('**/js/modules/consent.js*', async (r) => { await new Promise((ok) => setTimeout(ok, 900)); await r.continue(); });
    await page.goto('/');
    const knop = page.getByRole('button', { name: 'Cookievoorkeuren' });
    await knop.click(); // het script is er nog niet: de tik telt toch
    const vraag = page.locator('dialog.toestemming');
    await expect(vraag).toBeVisible();
    await expect(vraag).toHaveCount(1);
    // Met Escape dicht, en gewoon weer te openen
    await page.keyboard.press('Escape');
    await expect(vraag).toHaveCount(0);
    await knop.click();
    await expect(vraag).toBeVisible();
  });
});
