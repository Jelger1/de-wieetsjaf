// Overgangen tussen pagina's en foto's die groeien vanaf de plek waar je klikt. De beweging zelf kijken we na op beelden
// (vertraagd opgenomen); hier gaat het erom dat je altijd aankomt waar je heen wilt, ook met 'minder beweging'.
import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { blokkeerExtern, volgFouten, keuzeGemaakt, klikOpTragePagina, overDagen } from './helpers.mjs';

test.use({ storageState: keuzeGemaakt() });

/** De kaart van een plek op de groepenpagina. De hele kaart is aan te klikken, de link zelf is de naam. */
const kaart = (page, naam) => page.locator('[data-overgang]').filter({ has: page.getByRole('link', { name: naam, exact: true }) });

test('van een kaart naar de volgende pagina en weer terug, zonder fouten', async ({ page }) => {
  await blokkeerExtern(page);
  const fouten = volgFouten(page);
  await page.goto('/groepen/');
  await kaart(page, 'De zaal').click(); // midden op de kaart, niet op de naam
  await expect(page).toHaveURL(/\/de-zaal\/$/);
  await expect(page.locator('h1')).toHaveText('Zaal huren in Kerkrade');
  // De grote foto heeft op elke pagina hooguit één naam, anders slaat de browser de overgang over
  expect(await page.locator('.vt-beeld').count()).toBeLessThanOrEqual(1);
  await page.waitForLoadState('load'); // Safari meldt een fout als je weggaat terwijl een script nog binnenkomt
  await page.goBack();
  await expect(page).toHaveURL(/\/groepen\/$/);
  await expect(page.locator('[data-overgang] .foto').first()).toBeVisible();
  // Na de overgang is er geen tijdelijke naam en geen 'bezig' blijven hangen
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[style*="view-transition-name"], main [aria-busy]')].length)).toBe(0);
  expect(fouten).toEqual([]);
});

test('de volgende pagina schuift als een vel over de vorige, en bij teruggaan er weer af', async ({ page }) => {
  await blokkeerExtern(page);
  // Per overgang onthouden wat er beweegt; kan een browser dit niet (Firefox), dan blijft de lijst leeg
  await page.addInitScript(() => addEventListener('pagereveal', (e) => e.viewTransition?.ready.then(() => {
    const beweegt = document.documentElement.getAnimations({ subtree: true }).map((a) => `${a.animationName} ${a.effect.pseudoElement}`);
    const stijl = (deel) => getComputedStyle(document.documentElement, `::view-transition-${deel}`);
    const vel = document.documentElement.classList.contains('is-terug') ? 'old(root)' : 'new(root)';
    const lijst = JSON.parse(sessionStorage.getItem('overgangen') || '[]');
    lijst.push({ beweegt, rand: stijl(vel).clipPath.slice(0, 8), masker: stijl(vel).maskImage, oudeKop: stijl('old(kop)').animationName });
    sessionStorage.setItem('overgangen', JSON.stringify(lijst));
  }, () => {})));
  const overgangen = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('overgangen') || '[]'));
  await page.goto('/contact/');
  const kan = await page.evaluate(() => 'onpagereveal' in window && 'CSSViewTransitionRule' in window);
  await page.locator('.site-kop__logo').click();
  await expect(page.locator('h1')).toContainText('Wieëtsjaf');
  await page.waitForLoadState('load');
  if (!kan) { expect(await overgangen()).toEqual([]); return; }
  await expect.poll(async () => (await overgangen()).length).toBe(1);
  await page.goBack();
  await expect(page).toHaveURL(/\/contact\/$/);
  await expect.poll(async () => (await overgangen()).length).toBe(2);
  const [heen, terug] = await overgangen();
  expect(heen.beweegt).toEqual(expect.arrayContaining(['vel-op ::view-transition-new(root)', 'vel-onder ::view-transition-old(root)']));
  expect(terug.beweegt).toEqual(expect.arrayContaining(['vel-af ::view-transition-old(root)', 'vel-vrij ::view-transition-new(root)']));
  for (const o of [heen, terug]) {
    // De gescheurde rand staat in de stylesheet. Een plaatje komt soms te laat, en dan is het hele vel niet te zien.
    expect(o.rand).toBe('polygon(');
    expect(o.masker).toBe('none');
    // De kop blijft liggen, ook in Safari, dat de nieuwe kop pas na afloop tekent
    expect(o.oudeKop).toBe('none');
  }
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('is-terug'))).toBe(false);
});

test('duurt een pagina even, dan zie je dat aan de link waar je op klikte', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/groepen/');
  const link = kaart(page, 'De Kluis').getByRole('link', { name: 'De Kluis', exact: true });
  expect((await klikOpTragePagina(page, link, '/de-kluis/')).bezig).toBe('true');
  await expect(page.locator('h1')).toHaveText('De Kluis huren in Kerkrade');
});

for (const rustig of [false, true]) {
  test(`foto's groter bekijken: openen, bladeren en sluiten${rustig ? ' (minder beweging)' : ''}`, async ({ page }) => {
    if (rustig) await page.emulateMedia({ reducedMotion: 'reduce' });
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    await page.goto('/over-ons/');
    const fotos = page.locator('[data-fotos] [data-foto]');
    const aantal = await fotos.count();
    expect(aantal).toBeGreaterThan(3);
    await fotos.nth(1).click();
    const kijker = page.getByRole('dialog', { name: 'Foto’s' });
    await expect(kijker).toBeVisible();
    await expect(kijker.locator('[data-deel="teller"]')).toHaveText(`2 van ${aantal}`);
    await expect(kijker.getByRole('button', { name: 'Sluiten' })).toBeFocused();
    // Bladeren met de knop en de pijltjestoetsen; aan het begin kun je niet verder terug
    await kijker.getByRole('button', { name: 'Volgende foto' }).click();
    await expect(kijker.locator('[data-deel="teller"]')).toHaveText(`3 van ${aantal}`);
    await page.keyboard.press('Home');
    await expect(kijker.locator('[data-deel="teller"]')).toHaveText(`1 van ${aantal}`);
    await expect(kijker.getByRole('button', { name: 'Vorige foto' })).toHaveAttribute('aria-disabled', 'true');
    // Escape sluit; je bent terug bij de foto waar je was gebleven
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.fotos')).toHaveCount(0);
    await expect(fotos.first()).toBeFocused();
    await expect(fotos.first().locator('img')).toBeVisible();
    // Een tik naast de foto sluit ook
    await fotos.first().click();
    await expect(kijker).toBeVisible();
    await kijker.locator('.fotos__strook').click({ position: { x: 8, y: 120 } });
    await expect(page.locator('dialog.fotos')).toHaveCount(0);
    expect(fouten).toEqual([]);
  });
}

test('foto’s: wie doorbladert terwijl het scherm van maat verandert, komt toch bij de volgende foto', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/over-ons/');
  await page.locator('[data-fotos] [data-foto]').nth(1).click();
  const kijker = page.getByRole('dialog', { name: 'Foto’s' }), { width, height } = page.viewportSize();
  await kijker.getByRole('button', { name: 'Volgende foto' }).click();
  await page.setViewportSize({ width: width - 40, height });
  await expect(kijker.locator('[data-deel="teller"]')).toHaveText(/^3 van/);
  await page.setViewportSize({ width, height });
  await expect(kijker.locator('[data-deel="teller"]')).toHaveText(/^3 van/);
});

test('foto’s: hapert de telefoon net tijdens het bladeren, dan blijft de volgende foto het doel', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/over-ons/');
  await page.locator('[data-fotos] [data-foto]').nth(1).click();
  const kijker = page.getByRole('dialog', { name: 'Foto’s' }), { width, height } = page.viewportSize();
  await expect(kijker.locator('[data-deel="teller"]')).toHaveText(/^2 van/);
  // Zodra de strook begint te schuiven, staat de pagina een halve seconde stil
  await kijker.locator('[data-deel="strook"]').evaluate((s) => s.addEventListener('scroll', () => { const t = performance.now(); while (performance.now() - t < 500); }, { once: true }));
  await kijker.getByRole('button', { name: 'Volgende foto' }).click();
  await page.setViewportSize({ width: width - 40, height });
  await expect(kijker.locator('[data-deel="teller"]')).toHaveText(/^3 van/);
});

test('foto’s: knop, zelf terugschuiven en meteen weer de knop slaat geen foto over', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/over-ons/');
  await page.locator('[data-fotos] [data-foto]').first().click();
  const kijker = page.getByRole('dialog', { name: 'Foto’s' }), teller = kijker.locator('[data-deel="teller"]');
  await expect(teller).toHaveText(/^1 van/);
  const volgende = kijker.getByRole('button', { name: 'Volgende foto' });
  await volgende.click();
  await expect(teller).toHaveText(/^2 van/);
  // Met een vinger of een touchpad terug naar de eerste foto, en meteen of een kwart tel later weer op de knop
  for (const wacht of [0, 220]) {
    await kijker.locator('[data-deel="strook"]').evaluate(async (s, ms) => {
      s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
      s.scrollTo({ left: 0, behavior: 'instant' });
      await new Promise((klaar) => s.addEventListener('scroll', klaar, { once: true }));
      await new Promise((klaar) => setTimeout(klaar, ms));
      s.closest('dialog').querySelector('[data-actie="volgende"]').click();
    }, wacht);
    await page.waitForTimeout(600);
    await expect(teller).toHaveText(/^2 van/);
  }
});

test('de terugknop sluit een grote foto en houdt je op de pagina; daarna ga je gewoon een pagina terug', async ({ page }) => {
  await blokkeerExtern(page);
  const pad = () => new URL(page.url()).pathname;
  await page.goto('/');
  await page.goto('/over-ons/');
  const foto = page.locator('[data-fotos] [data-foto]').first();
  const kijker = page.getByRole('dialog', { name: 'Foto’s' });
  await foto.click();
  await expect(kijker).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(history.state?.kijker))).toBe(true);
  await page.goBack();
  await expect(page.locator('dialog.fotos')).toHaveCount(0);
  expect(pad()).toBe('/over-ons/');
  // Met het kruisje dicht: de extra stap gaat er ook weer uit
  await foto.click();
  await expect(kijker).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(history.state?.kijker))).toBe(true);
  await kijker.getByRole('button', { name: 'Sluiten' }).click();
  await expect(page.locator('dialog.fotos')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => Boolean(history.state?.kijker))).toBe(false);
  expect(pad()).toBe('/over-ons/');
  await page.goBack();
  await expect.poll(pad).toBe('/');
});

test('foto’s zijn zonder JavaScript gewone links naar de foto', async ({ browser }) => {
  // Leeg beginnen: Firefox kan zonder JavaScript geen bewaarde cookiekeuze klaarzetten
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] }, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/over-ons/');
  const href = await page.locator('[data-foto]').first().getAttribute('href');
  expect((await page.request.get(href)).headers()['content-type']).toMatch(/^image\//);
  await context.close();
});

test('de volgende pagina wordt alvast opgehaald, maar reserveren, foto’s en het beheer niet', async ({ page }) => {
  test.skip(test.info().project.name !== 'chromium', 'eenmaal is genoeg');
  const antwoord = await page.goto('/over-ons/');
  const regels = await page.locator('script[type="speculationrules"]').textContent();
  const [{ where, eagerness }] = JSON.parse(regels).prefetch;
  expect(eagerness).toBe('moderate');
  expect(JSON.stringify(where)).toMatch(/\/beheer\/\*.*\/assets\/\*.*data-reserveer.*data-foto/);
  // Het beveiligingsbeleid moet precies dit script toestaan
  const hash = await page.evaluate(async (t) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))))), regels);
  expect(antwoord.headers()['content-security-policy']).toContain(`'sha256-${hash}'`);
});

test('gondel: na een klik op de foto staat hij eerst even stil, daarna begint de video', async ({ page }, info) => {
  const { tot } = JSON.parse(fs.readFileSync('data/arrangementen.json', 'utf8')).items.find((a) => a.id === 'alpine-gondel-dining');
  test.skip(Boolean(tot) && tot < overDagen(0), 'de gondels zijn voorbij');
  test.skip(!info.project.name.includes('chromium'), 'alleen Chromium meldt wanneer een video wordt opgehaald');
  await blokkeerExtern(page);
  // Hoeveel tijd zit er tussen 'de pagina is geladen' en het ophalen van de video?
  const wacht = () => page.evaluate(() => {
    const video = performance.getEntriesByType('resource').find((r) => r.name.includes('/assets/video/'));
    return video ? Math.round(video.startTime - performance.getEntriesByType('navigation')[0].loadEventEnd) : null;
  });
  const klaar = () => expect.poll(async () => await wacht() !== null, { timeout: 10_000 }).toBe(true);
  await page.goto('/');
  // Op de foto, niet op de knop 'Kies en reserveer': die gaat meteen naar de keuze, voorbij de video
  await page.locator('a.fotodoel[href="/arrangementen/alpine-gondel-dining/"]').first().click();
  await expect(page).toHaveURL(/\/alpine-gondel-dining\/$/);
  await klaar();
  expect(await wacht()).toBeGreaterThan(1700);
  // Kom je er rechtstreeks binnen, dan hoeft dat wachten niet
  await page.goto('about:blank');
  await page.goto('/arrangementen/alpine-gondel-dining/');
  await klaar();
  expect(await wacht()).toBeLessThan(1500);
});

// Safari liep vast als het menu dichtging terwijl de overgang naar de volgende pagina al bezig was. Dat gebeurde alleen
// vanaf pagina's met een formulier, dus daar beginnen we.
for (const [van, naar] of [['/groepen/', '/contact/'], ['/agenda/', '/menukaart/']]) {
  test(`met het menu van ${van} naar ${naar}`, async ({ page }) => {
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(van);
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.locator('#navpaneel').getByRole('link', { name: naar === '/contact/' ? 'Contact' : 'Menukaart', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${naar}$`));
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('#navpaneel')).toBeHidden();
    // Terug: het menu is dicht en de pagina is te bedienen
    await page.waitForLoadState('load');
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${van}$`));
    await expect(page.locator('#navpaneel')).toBeHidden();
    await expect(page.locator('main')).not.toHaveAttribute('inert', /.*/);
  });
}
