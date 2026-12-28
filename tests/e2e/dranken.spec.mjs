// Drankenkaart en bierkaart: prijzen, zoeken, en wisselen tussen eten, drinken en bier.
import { test, expect } from '@playwright/test';
import { blokkeerExtern } from './helpers.mjs';

test('eten, drinken en bier: drie kaarten met dezelfde wissel bovenaan', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/menukaart/');
  const wissel = page.getByRole('navigation', { name: 'Onze kaarten' });
  await expect(wissel.getByRole('link')).toHaveText(['Eten', 'Drinken', 'Bier']);
  for (const [naam, pad, kop] of [['Drinken', '/drankenkaart/', 'Drankenkaart'], ['Bier', '/bierkaart/', 'Bierkaart'], ['Eten', '/menukaart/', 'Menukaart']]) {
    await wissel.getByRole('link', { name: naam }).click();
    await expect(page).toHaveURL(new RegExp(`${pad}$`));
    await expect(page.locator('h1')).toHaveText(kop);
    await expect(wissel.locator('[aria-current="page"]')).toHaveText(naam);
  }
});

test('drankenkaart: prijzen zoals op de kaart van de zaak, wijn per glas en per fles', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/drankenkaart/');
  const drankje = (naam) => page.locator('.gerecht').filter({ has: page.locator('.gerecht__naam', { hasText: naam }) }).first();
  await expect(drankje('Ube latte')).toContainText('6,50');
  await expect(drankje('Paparuda Chardonnay')).toContainText(/glas.*fles/s);
  // Elk drankje heeft een prijs
  const zonder = await page.locator('.menudeel .gerecht').evaluateAll((l) => l.filter((x) => !/\d/.test(x.querySelector('.gerecht__prijs, .gerecht__prijzen')?.textContent || '')).map((x) => x.textContent.trim().slice(0, 40)));
  expect(zonder).toEqual([]);
});

test('drankenkaart: zoeken vindt drankjes, ook met andere woorden', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/drankenkaart/');
  const vak = page.getByLabel('Zoek een drankje'); const teller = page.locator('[data-menuteller]');
  const zichtbaar = () => page.locator('.menudeel .gerecht:visible .gerecht__naam').allTextContents();
  await vak.fill('mojito');
  await expect(teller).toContainText('drankje');
  expect((await zichtbaar()).join(' ')).toContain('Mojito');
  await vak.fill('frisdrank');
  await expect.poll(async () => (await zichtbaar()).length).toBeGreaterThan(5);
  await vak.fill('zuurvlees');
  await expect(page.locator('[data-menuleeg]')).toBeVisible();
  await vak.fill('');
  await expect(page.locator('[data-menuleeg]')).toBeHidden();
});
