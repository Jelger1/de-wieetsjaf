// De popup voor de nieuwsbrief: wanneer hij komt, wanneer niet, en dat hij niet in de weg zit.
// De klok van de pagina wordt vooruitgezet, dus de tests wachten niet echt. Er wordt niets verstuurd.
import { test, expect } from '@playwright/test';
import { blokkeerExtern, volgFouten, keuzeGemaakt } from './helpers.mjs';

test.use({ storageState: keuzeGemaakt(undefined, { popup: true }) });

const popup = (page) => page.locator('.nb-popup');
const bewaard = (page) => page.evaluate(() => localStorage.getItem('wieetsjaf-nieuwsbrief'));
async function open(page, pad = '/menukaart/', opties) {
  await blokkeerExtern(page);
  await page.clock.install();
  await page.goto(pad, opties);
}
async function toon(page, pad) {
  await open(page, pad);
  await page.clock.runFor(21000);
  await expect(popup(page)).toHaveClass(/is-binnen/);
}

test.describe('popup voor de nieuwsbrief', () => {
  test('komt na een tijdje, pakt de focus niet, dekt de knoppen onderin niet af en blijft weg na sluiten', async ({ page }) => {
    const fouten = volgFouten(page);
    await open(page);
    await page.clock.runFor(18000);
    await expect(popup(page)).toHaveCount(0);
    await page.clock.runFor(3000);
    await expect(popup(page)).toHaveClass(/is-binnen/);
    await expect(popup(page).getByRole('heading', { name: 'Ontvang onze nieuwsbrief' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);

    await page.waitForTimeout(400); // naar binnen geschoven
    const maat = await popup(page).evaluate((el) => {
      const r = el.getBoundingClientRect(), balk = document.querySelector('.actiebalk').getBoundingClientRect();
      return { onder: r.bottom, balk: balk.height ? balk.top : innerHeight, links: r.left, rechts: innerWidth - r.right, deel: r.height / innerHeight, breed: document.documentElement.scrollWidth - innerWidth };
    });
    expect(maat.onder).toBeLessThanOrEqual(maat.balk);
    expect(maat.links).toBeGreaterThanOrEqual(0);
    expect(maat.rechts).toBeGreaterThanOrEqual(0);
    expect(maat.deel).toBeLessThan(0.5);
    expect(maat.breed).toBeLessThanOrEqual(0);

    await popup(page).getByRole('button', { name: 'Sluiten' }).click();
    await page.clock.runFor(500);
    await expect(popup(page)).toHaveCount(0);
    expect(await bewaard(page)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await page.goto('/over-ons/');
    await page.clock.runFor(60000);
    await expect(popup(page)).toHaveCount(0);
    expect(fouten).toEqual([]);
  });

  test('op de volgende pagina is hij er eerder', async ({ page }) => {
    await open(page, '/over-ons/');
    await page.clock.runFor(5000);
    await page.locator('.site-voet').getByRole('link', { name: 'Punten sparen' }).click();
    await page.waitForURL(/\/cadeaukaart\/#punten$/, { waitUntil: 'load' });
    expect(await page.evaluate(() => document.referrer)).toContain('/over-ons/');
    await page.clock.runFor(6000);
    await expect(popup(page)).toHaveCount(0);
    await page.clock.runFor(3000);
    await expect(popup(page)).toHaveClass(/is-binnen/);
  });

  test('op een gekantelde telefoon wacht hij tot je hem weer rechtop houdt', async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await open(page);
    await page.clock.runFor(60000);
    await expect(popup(page)).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 780 });
    await page.clock.runFor(25000);
    await expect(popup(page)).toHaveClass(/is-binnen/);
  });

  test('Escape sluit hem, en dan blijft hij ook weg als je meteen doorklikt', async ({ page }) => {
    await toon(page);
    await page.keyboard.press('Escape');
    expect(await bewaard(page)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await page.clock.runFor(500);
    await expect(popup(page)).toHaveCount(0);
  });

  test('aanmelden: controleert het adres, verstuurt, en daarna komt hij nooit meer', async ({ page }) => {
    const fouten = volgFouten(page);
    await toon(page);
    const knop = popup(page).getByRole('button', { name: 'Aanmelden' });
    const email = popup(page).getByLabel('E-mailadres');
    await knop.click();
    await expect(page.locator('#nb-popup-email-fout')).toHaveText('Vul je e-mailadres in.');
    await expect(email).toBeFocused();
    await email.fill('Anouk@Voorbeeld.nl');
    await page.clock.runFor(2000); // geen 'te snel ingevuld'
    const verzoek = page.waitForRequest((r) => r.url().endsWith('/api/nieuwsbrief-aanmelden') && r.method() === 'POST');
    await knop.click();
    expect((await verzoek).postDataJSON()).toMatchObject({ email: 'Anouk@Voorbeeld.nl', website: '' });
    const klaar = popup(page).locator('[data-nb-klaar]');
    await expect(klaar).toBeVisible();
    await expect(klaar).toContainText('Check je mail');
    await expect(klaar).toContainText('Anouk@Voorbeeld.nl');
    await expect(popup(page).locator('form')).toBeHidden();
    expect(await bewaard(page)).toBe('aangemeld');
    await klaar.getByRole('button', { name: 'Sluiten' }).click();
    await page.clock.runFor(4000);
    await expect(popup(page)).toHaveCount(0);
    expect(await bewaard(page)).toBe('aangemeld');
    expect(fouten).toEqual([]);
  });

  test('wacht zolang iemand typt of het menu open heeft, en stopt als iemand gaat reserveren', async ({ page, isMobile }) => {
    await open(page);
    const zoek = page.locator('.menukaart__gereedschap input[type="search"]');
    await zoek.focus();
    await page.clock.runFor(40000);
    await expect(popup(page)).toHaveCount(0);
    await zoek.blur();
    await page.clock.runFor(2000);
    await expect(popup(page)).toHaveCount(0);
    if (isMobile) {
      await page.locator('.navknop').click();
      await page.clock.runFor(40000);
      await expect(popup(page)).toHaveCount(0);
      await page.keyboard.press('Escape');
    }
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('wieetsjaf:meting', { detail: { actie: 'reserveer_klik' } })));
    await page.clock.runFor(60000);
    await expect(popup(page)).toHaveCount(0);
  });

  test('niet voor wie uit de nieuwsbrief komt', async ({ page }) => {
    await open(page, '/menukaart/?utm_source=nieuwsbrief&utm_campaign=2026-12-gondel-bites');
    await page.clock.runFor(60000);
    await expect(popup(page)).toHaveCount(0);
  });

  test('niet waar je iets invult, een gondel kiest of het formulier al staat', async ({ page }) => {
    await blokkeerExtern(page);
    for (const pad of ['/reserveren/', '/agenda/', '/de-kluis/', '/de-zaal/', '/groepen/', '/arrangementen/alpine-gondel-dining/', '/privacy/', '/nieuwsbrief/welkom/', '/wandelen/mijnroute/']) {
      const r = await page.request.get(pad);
      if (r.status() === 200) expect(await r.text(), pad).not.toContain('data-nb-popup');
    }
    expect(await (await page.request.get('/')).text()).toContain('data-nb-popup');
  });
});

test.describe('popup en de cookiemelding', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('eerst de cookiekeuze, pas daarna telt de tijd', async ({ page }) => {
    await open(page);
    const melding = page.locator('dialog.toestemming');
    await expect(melding).toBeVisible();
    await page.clock.runFor(60000);
    await expect(popup(page)).toHaveCount(0);
    await melding.getByRole('button', { name: 'Weigeren' }).click();
    await page.clock.runFor(15000);
    await expect(popup(page)).toHaveCount(0);
    await page.clock.runFor(7000);
    await expect(popup(page)).toHaveClass(/is-binnen/);
  });
});
