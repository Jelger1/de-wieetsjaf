// Nieuwsbrief: aanmelden met dubbele bevestiging. Alles via de lokale dev-server (/api/nieuwsbrief-aanmelden),
// die niets verstuurt en niets opslaat. Externe verzoeken zijn geblokkeerd.
import { test, expect } from '@playwright/test';
import { blokkeerExtern, volgFouten, keuzeGemaakt } from './helpers.mjs';

// De cookiemelding is al beantwoord, zodat hij de pagina niet afdekt.
test.use({ storageState: keuzeGemaakt() });

const CODE = 'Abc123_-'.repeat(5) + 'xyz'; // 43 tekens, zoals een echte code

test.describe('nieuwsbrief aanmelden', () => {
  test('onder de agenda: formulier controleert het adres, verstuurt en zegt dat je je mail moet checken', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    await page.goto('/agenda/#nieuwsbrief');
    const blok = page.locator('#nieuwsbrief');
    await expect(blok.getByRole('heading', { name: 'Meld je aan voor de nieuwsbrief' })).toBeVisible();
    const knop = blok.getByRole('button', { name: 'Aanmelden' });
    const email = blok.getByLabel('E-mailadres');
    const fout = page.locator(`#${await email.getAttribute('aria-describedby')}`); // de melding staat bij het veld zelf

    await knop.click();
    await expect(fout).toHaveText('Vul je e-mailadres in.');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toBeFocused();

    await email.fill('anouk@voorbeeld');
    await knop.click();
    await expect(fout).toContainText('klopt niet');
    // Wat je typt is te lezen: donkere letters in een licht veld
    const kleur = await email.evaluate((el) => { const c = getComputedStyle(el); return [c.color, c.backgroundColor].map((x) => x.match(/\d+/g).slice(0, 3).reduce((a, b) => a + Number(b), 0) / 3); });
    expect(kleur[1] - kleur[0]).toBeGreaterThan(150);

    await email.fill('Anouk@Voorbeeld.nl');
    await expect(email).not.toHaveAttribute('aria-invalid', 'true');
    await expect(fout).toBeHidden();
    await blok.getByLabel('Voornaam').fill('Anouk');
    await page.waitForTimeout(1600); // geen 'te snel ingevuld'
    const verzoek = page.waitForRequest((r) => r.url().endsWith('/api/nieuwsbrief-aanmelden') && r.method() === 'POST');
    const antwoord = page.waitForResponse((r) => r.url().endsWith('/api/nieuwsbrief-aanmelden'));
    await knop.click();
    const body = (await verzoek).postDataJSON();
    expect(body).toMatchObject({ email: 'Anouk@Voorbeeld.nl', voornaam: 'Anouk', website: '' });
    expect(body.duur).toBeGreaterThanOrEqual(1500);
    expect((await (await antwoord).json()).voorbeeld.to).toEqual(['anouk@voorbeeld.nl']);

    const klaar = blok.locator('[data-nb-klaar]');
    await expect(klaar).toBeVisible();
    await expect(klaar).toContainText('Check je mail');
    await expect(klaar).toContainText('Anouk@Voorbeeld.nl');
    await expect(klaar).toContainText('Pas dan sta je op de lijst');
    await expect(klaar).toBeFocused();
    await expect(blok.locator('form')).toBeHidden();
    expect(fouten).toEqual([]);
  });

  test('lukt aanmelden niet, dan een eerlijke melding en blijft het formulier staan', async ({ page }) => {
    await blokkeerExtern(page);
    await page.route('**/api/nieuwsbrief-aanmelden', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"reden":"druk"}' }));
    await page.goto('/agenda/');
    const blok = page.locator('#nieuwsbrief');
    await blok.getByLabel('E-mailadres').fill('anouk@voorbeeld.nl');
    await blok.getByRole('button', { name: 'Aanmelden' }).click();
    await expect(blok.locator('[data-nb-fout]')).toHaveText('Aanmelden lukt nu even niet. Probeer het later nog eens.');
    await expect(blok.locator('form')).toBeVisible();
    await expect(blok.locator('[data-nb-klaar]')).toBeHidden();
  });

  test('server: controleert invoer, stelt de bevestigingsmail op en negeert spam', async ({ request }) => {
    const fout = await request.post('/api/nieuwsbrief-aanmelden', { data: { email: 'geen-adres', duur: 5000 } });
    expect(fout.status()).toBe(422);
    expect((await fout.json()).fouten.email).toContain('klopt niet');

    const goed = await request.post('/api/nieuwsbrief-aanmelden', { data: { email: 'anouk@voorbeeld.nl', voornaam: 'Anouk', website: '', duur: 5000 } });
    expect(goed.status()).toBe(200);
    const { voorbeeld } = await goed.json();
    expect(voorbeeld.subject).toBe('Bevestig je aanmelding voor de nieuwsbrief');
    expect(voorbeeld.from).toBe('Dé Wieëtsjaf <nieuwsbrief@wieetsjaf.nl>');
    expect(voorbeeld.text).toMatch(/^Hoi Anouk,/);
    expect(voorbeeld.text).toMatch(/\/nieuwsbrief\/bevestigen\/\?a=[A-Za-z0-9_-]{43}\n/);

    const spam = await request.post('/api/nieuwsbrief-aanmelden', { data: { email: 'anouk@voorbeeld.nl', website: 'http://spam', duur: 5000 } });
    expect(await spam.json()).toEqual({ ok: true });
  });

  test('bevestigen: pas na een klik op de knop, daarna de welkomstpagina', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    await page.goto(`/nieuwsbrief/bevestigen/?a=${CODE}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('[data-nieuwsbrief-fout]')).toBeHidden();
    const verzoek = page.waitForRequest((r) => r.url().endsWith('/api/nieuwsbrief-aanmelden') && r.method() === 'POST');
    await page.getByRole('button', { name: 'Ja, meld me aan' }).click();
    expect((await verzoek).postData()).toBe(`a=${CODE}`);
    await expect(page).toHaveURL(/\/nieuwsbrief\/welkom\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welkom op de lijst!');
    expect(fouten).toEqual([]);
  });

  test('bevestigen met een kapotte link: geen knop, wel uitleg; verlopen-pagina verwijst naar opnieuw aanmelden', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/nieuwsbrief/bevestigen/?a=te-kort');
    await expect(page.locator('[data-nieuwsbrief-fout]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ja, meld me aan' })).toBeHidden();
    await page.goto('/nieuwsbrief/verlopen/');
    await expect(page.getByRole('link', { name: 'Opnieuw aanmelden' })).toHaveAttribute('href', '/agenda/#nieuwsbrief');
  });

  test('de afmeldpagina werkt nog zoals voorheen (token in het formulier)', async ({ page }) => {
    await blokkeerExtern(page);
    const t = '0b5e0c1a-1111-4222-8333-944445555666';
    await page.goto(`/nieuwsbrief/afmelden/?t=${t}&c=2026-12-gondel`);
    const form = page.locator('form[data-nieuwsbrief]');
    await expect(form).toBeVisible();
    await expect(form).toHaveAttribute('action', new RegExp(`nieuwsbrief-afmelden\\?t=${t}&c=2026-12-gondel$`));
  });

  test('één formulier op de hele site: de voet en de oude adressen komen onder de agenda uit', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/over-ons/');
    await expect(page.locator('#nieuwsbrief')).toHaveCount(0);
    await page.locator('.site-voet').getByRole('link', { name: 'Nieuwsbrief' }).click();
    await expect(page).toHaveURL(/\/agenda\/#nieuwsbrief$/);
    await expect(page.locator('#nieuwsbrief').getByRole('button', { name: 'Aanmelden' })).toBeInViewport();
    await page.goto('/nieuwsbrief/');
    await expect(page).toHaveURL(/\/agenda\/#nieuwsbrief$/);
  });
});
