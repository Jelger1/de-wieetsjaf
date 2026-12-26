// De Meta Pixel (data/integraties.json → metaPixel): laadt pas na toestemming en zet onze meetpunten om.
// Testpagina met het echte js/meta-pixel.js, consent.js en meten.js. Het fbevents.js van Meta is hier een leeg
// bestand: alle fbq-aanroepen blijven dan in fbq.queue staan, en er gaat niets naar Meta.
import { test, expect } from '@playwright/test';

const pagina = (domeinen) => `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Pixeltest</title><link rel="stylesheet" href="/css/site.css"></head><body>
<main><h1>Test</h1><p><a href="tel:+31455000000">Bel ons</a> <a href="#" data-reserveer data-bron="test">Reserveer</a> <a href="#" data-reserveer data-bron="gondel" data-service="LzwJrAP">Reserveer de gondel</a></p></main>
<footer><button type="button" data-consent-open>Cookievoorkeuren</button></footer>
<script type="text/plain" data-consent="marketing" data-src="/js/meta-pixel.js" data-pixel="123" data-domeinen="${domeinen}"></script>
<script type="module">
  import { initConsent } from '/js/modules/consent.js';
  import { initMeten } from '/js/modules/meten.js';
  document.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }); // geen echte tel:-link openen
  initMeten();
  const open = initConsent({ actief: true, versie: 1, categorieen: [{ id: 'marketing', naam: 'Marketing', uitleg: 'y', cookies: ['_fbp', '_fbc'] }] });
  document.querySelector('[data-consent-open]').addEventListener('click', open);
</script>
</body></html>`;

let cdn;
let meta;
test.beforeEach(async ({ page }) => {
  cdn = 0;
  meta = 0;
  await page.route('**/__pixel-test/menukaart/', (r) => r.fulfill({ contentType: 'text/html', body: pagina('localhost,www.wieetsjaf.nl') }));
  await page.route('**/__pixel-test/ander-domein/', (r) => r.fulfill({ contentType: 'text/html', body: pagina('www.wieetsjaf.nl') }));
  await page.route('https://connect.facebook.net/**', (r) => { cdn++; r.fulfill({ contentType: 'text/javascript', body: '' }); });
  await page.route('https://www.facebook.com/**', (r) => { meta++; r.abort(); });
});

const wachtrij = (page) => page.evaluate(() => (window.fbq?.queue || []).map((a) => Array.from(a)));

test('pixel laadt pas na toestemming, zonder automatische metingen, en zet meetpunten om', async ({ page }) => {
  await page.goto('/__pixel-test/menukaart/');
  await expect(page.locator('dialog.toestemming')).toBeVisible();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => typeof window.fbq)).toBe('undefined');
  expect(cdn).toBe(0);

  await page.getByRole('button', { name: 'Accepteren' }).click();
  await expect.poll(() => wachtrij(page)).toContainEqual(['track', 'PageView']);
  const begin = await wachtrij(page);
  expect(begin.slice(0, 3)).toEqual([['set', 'autoConfig', false, '123'], ['init', '123'], ['track', 'PageView']]);
  expect(begin).toContainEqual(['track', 'ViewContent', { content_name: 'menukaart', content_category: 'kaart' }]);
  expect(cdn).toBe(1);
  // Een sprong binnen de pagina, zoals naar Lunch op de menukaart, telt Meta niet als een nieuw bezoek
  expect(await page.evaluate(() => window.fbq.disablePushState)).toBe(true);

  await page.getByRole('link', { name: 'Bel ons' }).click();
  await page.getByRole('link', { name: 'Reserveer', exact: true }).click();
  await page.getByRole('link', { name: 'Reserveer de gondel' }).click();
  // Een afgeronde reservering meldt de Guestplan-widget met dit event (payload zoals in hun widget-code, 17-12-2026)
  await page.evaluate(() => {
    const melding = (detail) => window.dispatchEvent(new CustomEvent('guestplan:booking-created', { detail, bubbles: true, composed: true }));
    melding({ event: 'booking', accountId: 1, partySize: 4, date: '2026-12-31', time: '17:00', service: 'Alpine Gondel Dining evening', amount: 100, currency: 'EUR', referral: 'x' });
    melding({ event: 'booking', accountId: 1, partySize: 2, date: '2026-12-31', time: '19:00', service: 'Restaurant', referral: 'x' });
  });
  const daarna = await wachtrij(page);
  expect(daarna).toContainEqual(['track', 'Contact', { content_name: 'bellen' }]);
  expect(daarna).toContainEqual(['track', 'InitiateCheckout', { content_category: 'reservering', content_name: 'test' }]);
  expect(daarna).toContainEqual(['track', 'InitiateCheckout', { content_category: 'reservering', content_name: 'gondel', content_ids: ['LzwJrAP'] }]);
  expect(daarna).toContainEqual(['track', 'Schedule', { content_category: 'reservering', content_name: 'Alpine Gondel Dining evening', personen: 4, value: 100, currency: 'EUR' }]);
  expect(daarna).toContainEqual(['track', 'Schedule', { content_category: 'reservering', content_name: 'Restaurant', personen: 2 }]);
  // Datum en tijd van de reservering gaan niet naar Meta
  expect(JSON.stringify(daarna)).not.toMatch(/2026-12-31|17:00/);
  // Nooit persoonsgegevens: geen 'advanced matching' bij init, geen @ of telefoonnummer in de gegevens
  expect(JSON.stringify(daarna)).not.toMatch(/@|\+31/);
  expect(meta).toBe(0);
});

test('weigeren: geen pixel; op een ander domein dan opgegeven ook niet', async ({ page }) => {
  await page.goto('/__pixel-test/menukaart/');
  await page.getByRole('button', { name: 'Weigeren' }).click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => typeof window.fbq)).toBe('undefined');

  await page.goto('/__pixel-test/ander-domein/');
  await page.getByRole('button', { name: 'Cookievoorkeuren' }).click();
  await page.getByRole('button', { name: 'Accepteren' }).click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => typeof window.fbq)).toBe('undefined');
  expect(cdn).toBe(0);
});
