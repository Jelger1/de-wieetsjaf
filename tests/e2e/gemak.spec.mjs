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

test('de tijden van vandaag staan er één keer: op de telefoon onder de eerste foto, op een breed scherm in de band', async ({ page }) => {
  await page.setViewportSize(TELEFOON);
  const status = page.locator('.held__status');
  const band = page.locator('.vandaag [data-vandaag="zaak"]');
  // Woensdag: voor openingstijd, tijdens en na de keuken. De regel zegt dan ook alles wat anders in de band staat.
  for (const [tijd, tekst, open] of [
    ['08:30', /^Vandaag open van 11\.00 tot 23\.00 uur\s+keuken\s11\.00\s–\s20\.00\suur$/, 'straks'],
    ['14:00', /^Nu open tot 23\.00 uur\s+keuken\stot\s20\.00\suur$/, 'true'],
    ['21:00', /^Nu open tot 23\.00 uur\s+keuken\sgesloten$/, 'true'],
  ]) {
    await page.clock.setFixedTime(new Date(`2027-01-13T${tijd}:00+01:00`));
    await page.goto('/');
    await expect(status, tijd).toHaveText(tekst);
    await expect(status, tijd).toHaveAttribute('data-open', open);
    await expect(status, tijd).toBeInViewport();
    await expect(band, tijd).toBeHidden();
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(status).toBeHidden();
  await expect(band).toBeVisible();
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

test('een sprong op de pagina eindigt precies bij dat stuk, zonder reepje van het vorige erboven', async ({ page, isMobile }) => {
  test.slow();
  // Op de telefoon schuift de kop weg en begint het stuk bovenaan; op de computer blijft de kop staan en begint het eronder
  const maten = [{ width: 390, height: 664 }, ...(isMobile ? [] : [{ width: 1440, height: 900 }])];
  for (const maat of maten) {
    await page.setViewportSize(maat);
    for (const [pad, doel] of [['/groepen/', '#aanvragen'], ['/de-zaal/', '#aanvragen'], ['/de-kluis/', '#aanvragen'], ['/arrangementen/alpine-gondel-dining/', '#kiezen']]) {
      await page.goto(pad);
      await page.locator(`main a.knop[href="${doel}"]`).first().click();
      await expect.poll(() => page.evaluate((d) => {
        const kop = document.querySelector('.site-kop').getBoundingClientRect().bottom;
        return Math.abs(Math.round(document.querySelector(d).getBoundingClientRect().top - Math.max(0, kop)));
      }, doel), `${pad}${doel} op ${maat.width} px`).toBeLessThanOrEqual(1);
      const kopWeg = await page.locator('.site-kop').evaluate((e) => e.getBoundingClientRect().bottom <= 0);
      expect(kopWeg, `${pad} op ${maat.width} px`).toBe(maat.width < 1100);
    }
  }
});

test('telefoon: ‘Reserveer’ op de gondelpagina brengt je bij de knoppen, en de balk onderin gaat zolang weg', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 }); // een iPhone met de balken van Safari in beeld
  await page.goto('/arrangementen/alpine-gondel-dining/');
  const balk = page.locator('.actiebalk');
  await expect(balk).toBeInViewport();
  await balk.locator('.actiebalk__reserveer').click();
  await expect(page.locator('.gondel-opties [data-reserveer]').first()).toBeInViewport({ ratio: 1 });
  await expect(balk).not.toBeInViewport();
  await page.evaluate(() => document.querySelector('.site-voet').scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect(balk).toBeInViewport();
});

test('lunch begint op maandag later, en dat staat overal waar de lunchtijd staat', async ({ page }) => {
  for (const [pad, plek] of [['/', '.eten__kaart'], ['/menukaart/', '#lunch'], ['/contact/', '#openingstijden']]) {
    await page.goto(pad);
    await expect(page.locator(plek).first(), pad).toContainText(/op maandag vanaf\s12\.00\suur/);
  }
});

test('vegetarisch zoeken: er staat eerlijk bij dat de desserts en extra’s geen V hebben', async ({ page }) => {
  await page.goto('/menukaart/');
  const melding = page.locator('[data-menumelding="zonderv"]');
  await expect(melding).toBeHidden();
  await page.locator('label.filter').filter({ hasText: 'Vegetarisch' }).click();
  await expect(melding).toBeVisible();
  await expect(melding).toContainText('Vraag ons gerust wat vegetarisch is');
  await page.locator('label.filter').filter({ hasText: 'Vegetarisch' }).click();
  await expect(melding).toBeHidden();
  await page.fill('[data-menuzoek]', 'vegetarisch');
  await expect(melding).toBeVisible();
  await page.fill('[data-menuzoek]', 'eend');
  await expect(melding).toBeHidden();
});

test('groepen: het formulier zegt voor welke plek het is en wijst naar de andere twee', async ({ page }) => {
  await page.goto('/groepen/');
  const blok = page.locator('#aanvragen');
  await expect(blok.locator('h2')).toHaveText('Vraag een plek in de zaak aan');
  await expect(blok.getByRole('link', { name: 'Vraag de zaal aan' })).toHaveAttribute('href', '/de-zaal/#aanvragen');
  await expect(blok.getByRole('link', { name: 'vraag De Kluis aan' })).toHaveAttribute('href', '/de-kluis/#aanvragen');
});

test('agenda: ‘Meer info’ herhaalt de prijs niet die er al boven staat', async ({ page }) => {
  await page.goto('/agenda/');
  const dubbel = await page.locator('.agenda__item').evaluateAll((items) => items.filter((li) => {
    const prijs = [...li.querySelectorAll('.agenda__meta span')].map((s) => s.textContent.trim()).findLast((t) => t.includes('€'));
    return prijs && li.querySelector('.agenda__meer p')?.textContent.trim().endsWith(`${prijs}.`);
  }).map((li) => li.textContent.replace(/\s+/g, ' ').trim().slice(0, 80)));
  expect(dubbel).toEqual([]);
});

test('‘walk-in’ en ‘e-mailadres’ breken nooit af, en de spatie ernaast blijft staan', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'kijkt naar de opmaak, dus één keer is genoeg');
  test.slow();
  const met = paginas().filter((pad) => bron(pad).includes('class="heel"'));
  expect(met.length).toBeGreaterThan(5);
  for (const pad of met) {
    await page.goto(pad);
    for (const breedte of [320, 390, 1280]) {
      await page.setViewportSize({ width: breedte, height: 800 });
      const fout = await page.locator('.heel').evaluateAll((els) => els.filter((e) => e.checkVisibility() && (e.getClientRects().length !== 1 || /flex|grid/.test(getComputedStyle(e.parentElement).display)))
        .map((e) => e.parentElement.textContent.trim().slice(0, 80)));
      expect(fout, `${pad} op ${breedte} px`).toEqual([]);
    }
  }
});
