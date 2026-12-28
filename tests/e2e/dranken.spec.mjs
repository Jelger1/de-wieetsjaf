// Drankenkaart en bierkaart: prijzen, zoeken, en wisselen tussen eten, drinken en bier.
import { test, expect } from '@playwright/test';
import { blokkeerExtern, keuzeGemaakt } from './helpers.mjs';

test.use({ storageState: keuzeGemaakt() });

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
  await expect(drankje('Paparuda Pinot Grigio')).toContainText(/glas\s*5,50\s*fles\s*28,75/);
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
  // Ook wat eronder staat als extra keuze telt mee
  await vak.fill('slagroom');
  await expect.poll(async () => (await zichtbaar()).map((n) => n.trim())).toEqual(expect.arrayContaining(['Chai latte', 'Warme Chocomel']));
  // Koffie is geen thee, en zoek je een bier, dan zie je waar de rest staat
  await vak.fill('thee');
  await expect.poll(async () => (await zichtbaar()).map((n) => n.trim())).toEqual(['Thee', 'Verse thee', 'Verse gember & munt thee']);
  await vak.fill('bier');
  await expect(page.locator('#bier .menudeel__onder').getByRole('link', { name: 'bierkaart' })).toBeVisible();
  await vak.fill('pils');
  await expect(page.locator('[data-menuleeg]')).toHaveText('Geen drankjes gevonden. Probeer een ander woord. Zoek je een bier? Kijk op de bierkaart.');
  await vak.fill('alcoholvrij bier'); // hier geen cola en mocktails
  await expect(page.locator('[data-menuleeg]')).toContainText('Kijk op de bierkaart');
  // Met en zonder alcohol, en alles wat er te drinken is
  await vak.fill('drank met alcohol');
  await expect.poll(async () => (await zichtbaar()).join(' ')).toMatch(/Mojito/);
  expect((await zichtbaar()).join(' ')).not.toMatch(/Pepsi|Virgin/);
  await vak.fill('koffie met melk');
  await expect(page.locator('.gerecht:not([hidden])')).toHaveCount(1);
  await vak.fill('drankjes zonder alcohol');
  await expect.poll(async () => (await zichtbaar()).join(' ')).toMatch(/Pepsi.*Virgin/);
  const alles = await page.locator('.menudeel .gerecht').count();
  await vak.fill('iets te drinken');
  await expect.poll(async () => (await zichtbaar()).length).toBe(alles);
  await expect(teller).toHaveText('');
  await vak.fill('zuurvlees');
  await expect(page.locator('[data-menuleeg]')).toBeVisible();
  await vak.fill('');
  await expect(page.locator('[data-menuleeg]')).toBeHidden();
});

test('tik je op een onderdeel van een kaart, dan wordt dat onderdeel gemarkeerd', async ({ page }) => {
  await blokkeerExtern(page);
  for (const pad of ['/menukaart/', '/drankenkaart/', '/bierkaart/']) {
    await page.goto(pad);
    const tabs = page.locator('.menunav__lijst a');
    const n = await tabs.count();
    expect(n).toBeGreaterThan(3);
    for (const i of [...Array(n).keys()].reverse()) {
      const doel = await tabs.nth(i).getAttribute('href');
      // Zonder dat het testprogramma zelf eerst schuift: dan komt de kop terug en zakt de balk onder de tik vandaan
      await tabs.nth(i).evaluate((a) => a.click());
      await expect(page).toHaveURL(new RegExp(`${doel}$`));
      await expect(page.locator('.menunav__lijst [aria-current="true"]')).toHaveAttribute('href', doel);
    }
    // En als de pagina is uitgeschoven, staat het er nog
    await page.waitForTimeout(1400);
    await expect(page.locator('.menunav__lijst [aria-current="true"]')).toHaveAttribute('href', await tabs.first().getAttribute('href'));
  }
});

test('drankenkaart printen: zonder knoppen, met de uitleg van het hartje en NIX18', async ({ page, isMobile }) => {
  test.skip(isMobile, 'printen rekent met de maat van het papier, niet met die van het scherm');
  await blokkeerExtern(page);
  await page.goto('/drankenkaart/');
  await expect(page.getByRole('button', { name: 'Deze kaart printen' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-print]')).toBeHidden();
  await expect(page.locator('[data-menugereedschap]')).toBeHidden();
  await expect(page.getByText('Favoriet van het huis').last()).toBeVisible();
  await expect(page.getByText('geen alcohol aan jongeren')).toBeVisible();
});
