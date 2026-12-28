// De bierkaart: de lijst uit Untappd staat in de pagina en werkt zichzelf bij als er iets wisselt (js/modules/bierkaart.js).
// Er gaat hier niets naar Untappd: wat onze eigen server antwoordt, bootsen we na.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import { blokkeerExtern, keuzeGemaakt, volgFouten } from './helpers.mjs';
import { bierenVoorSite, controleerBierkaart, isTapMenu } from '../../js/lib/bier-regels.js';
import { groepId } from '../../js/lib/bier-html.js';

test.use({ storageState: keuzeGemaakt(), reducedMotion: 'reduce' });

const LIJST = JSON.parse(fs.readFileSync('data/bierkaart.json', 'utf8')); // hiermee bouwt de lokale site
const NU = bierenVoorSite(LIJST, { vandaag: '2027-01-01' });
const ZELFDE = { status: 'ok', afdruk: LIJST.afdruk, zelfde: true };

/** Op de tap is één bier gewisseld, en uit de eerste groep van de fridge is er een op */
function gewisseld() {
  const d = structuredClone(LIJST);
  const tap = d.menus.find(isTapMenu);
  const fridge = d.menus.find((m) => !isTapMenu(m) && m.groepen.length);
  const bieren = tap.groepen.flatMap((g) => g.bieren);
  const weg = bieren.find((b) => bieren.filter((x) => x.naam === b.naam).length === 1 && !/sanctus/i.test(b.naam));
  const oud = weg.naam;
  Object.assign(weg, { id: 1, naam: 'Proefbier <img src="x" onerror="alert(1)">', brouwerij: 'Brouwerij De Proef' });
  tap.bijgewerkt = '2027-02-03';
  fridge.groepen[0].bieren.shift();
  return { antwoord: { status: 'ok', ...controleerBierkaart(d) }, oud };
}
const server = (page, antwoord) => page.route('**/api/bierkaart**', (r) => r.fulfill({ json: typeof antwoord === 'function' ? antwoord(r.request()) : antwoord }));
const tapNamen = (page) => page.locator('.tapbier__naam').allTextContents();

test.describe('zonder JavaScript', () => {
  test.use({ javaScriptEnabled: false, storageState: { cookies: [], origins: [] } });
  test('staat de hele kaart er gewoon', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/bierkaart/');
    await expect(page.locator('.tapbier')).toHaveCount(NU.tap.bieren.length);
    await expect(page.locator('.biergroep')).toHaveCount(NU.fridge.groepen.length);
    await expect(page.locator('.biergroep .gerecht')).toHaveCount(NU.fridge.aantal);
    await expect(page.locator('.lead').first()).toContainText(`${NU.tap.aantal} bieren van de tap en ${NU.fridge.aantal} bieren`);
    await expect(page.getByLabel(/Zoek een bier/)).toBeHidden(); // zoeken werkt zonder JavaScript niet, dus het vak staat er dan ook niet
    // Een kopje open je ook zonder JavaScript
    const tweede = page.locator('.biergroep').nth(1);
    await expect(tweede.locator('.gerecht').first()).toBeHidden();
    await tweede.locator('summary').click();
    await expect(tweede.locator('.gerecht').first()).toBeVisible();
  });
});

test('de pagina haalt niets op bij Untappd zelf', async ({ page }) => {
  const buiten = [];
  page.on('request', (r) => { if (!/^http:\/\/localhost|^data:|^blob:/.test(r.url())) buiten.push(new URL(r.url()).host); });
  await blokkeerExtern(page);
  await page.goto('/bierkaart/', { waitUntil: 'networkidle' });
  expect(buiten.filter((h) => /untappd|segment/.test(h))).toEqual([]);
  // Elk etiket komt van onze eigen server, en bestaat
  const etiketten = page.locator('.tapbier__etiket img');
  expect(await etiketten.count()).toBeGreaterThan(0);
  for (const src of await etiketten.evaluateAll((l) => l.map((i) => i.getAttribute('src')))) {
    expect(src).toMatch(/^\/assets\/bier\/\d+\.jpg/);
    expect((await page.request.get(src)).ok(), src).toBe(true);
  }
});

test('zoeken: ook in kopjes die dicht zitten, en daarna staat alles weer zoals je het had', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/bierkaart/');
  const vak = page.getByLabel(/Zoek een bier/), teller = page.locator('[data-menuteller]');
  const zichtbaar = page.locator(':is(.tapbier, .biergroep .gerecht):visible');
  const tripel = page.locator(`#${groepId('Tripel')}`), eerste = page.locator('.biergroep').first();
  await tripel.locator('summary').click();
  await eerste.locator('summary').click(); // die stond open
  const aantallen = page.locator('.biergroep__aantal'), hele = await aantallen.allTextContents();
  await vak.click();
  await vak.fill('tripel');
  await expect(teller).toHaveText(/^\d+ bieren$/);
  expect(await zichtbaar.count()).toBe(parseInt(await teller.textContent(), 10));
  expect(await zichtbaar.count()).toBeGreaterThanOrEqual(NU.fridge.groepen.find((g) => g.naam === 'Tripel').bieren.length);
  // Achter een kopje staat zolang hoeveel er gevonden zijn, niet hoeveel er in totaal liggen
  for (const [staat, is] of await page.locator('.biergroep:visible').evaluateAll((l) => l.map((d) => [parseInt(d.querySelector('.biergroep__aantal').textContent, 10), d.querySelectorAll('.gerecht:not([hidden])').length]))) expect(staat).toBe(is);
  await vak.fill('rolduc');
  await expect.poll(async () => (await zichtbaar.allTextContents()).every((t) => /rolduc|sanctus/i.test(t))).toBe(true);
  await expect(zichtbaar.first()).toBeInViewport(); // het eerste resultaat staat in beeld, ook op een telefoon
  await vak.fill('gluten');
  await expect(page.getByText('niet naar allergenen')).toBeVisible();
  await vak.fill('qqqq');
  await expect(page.locator('[data-menuleeg]')).toHaveText('Geen bieren gevonden. Probeer een ander woord. Zoek je wijn, fris of een cocktail? Kijk op de drankenkaart.');
  await vak.fill('');
  await expect(teller).toHaveText('');
  await expect(tripel).toHaveAttribute('open', '');
  await expect(eerste).not.toHaveAttribute('open', '');
  expect(await page.locator('.biergroep[open]').count()).toBe(1);
  expect(await aantallen.allTextContents()).toEqual(hele);
});

test('zoek je een ander drankje, of een Sanctus die niet op de tap zit, dan lees je waar je moet zijn', async ({ page }) => {
  await blokkeerExtern(page);
  const d = structuredClone(LIJST), tap = d.menus.find(isTapMenu).groepen[0];
  tap.bieren = tap.bieren.filter((b) => !/sanctus/i.test(b.naam));
  tap.bieren[0].naam = 'Proefbier Cola';
  await server(page, { status: 'ok', ...controleerBierkaart(d) });
  await page.goto('/bierkaart/');
  await expect(page.locator('.tapbier', { hasText: 'Proefbier Cola' })).toBeVisible();
  const vak = page.getByLabel(/Zoek een bier/), leeg = page.locator('[data-menuleeg]');
  const elders = page.locator('[data-menumelding="elders"]'), huisbier = page.locator('[data-menumelding="huisbier"]');
  await vak.fill('een glas cola');
  await expect(page.locator('.tapbier', { hasText: 'Proefbier Cola' })).toBeVisible();
  await expect(elders.getByRole('link', { name: 'drankenkaart' })).toBeVisible();
  await vak.fill('tripel');
  await expect(elders).toBeHidden();
  await vak.fill('sanctus mordax');
  await expect(leeg).toBeHidden();
  await huisbier.getByRole('link', { name: 'Sanctus' }).evaluate((a) => a.click());
  await expect(page.locator('#sanctus-titel')).toBeInViewport();
  await vak.fill('');
  await expect(huisbier).toBeHidden();
});

test('zit een Sanctus wel op de tap, dan zegt de kaart nooit dat hij er niet is', async ({ page }) => {
  await blokkeerExtern(page);
  const d = structuredClone(LIJST), tap = d.menus.find(isTapMenu).groepen[0];
  tap.bieren = tap.bieren.filter((b) => !/sanctus/i.test(b.naam));
  tap.bieren[0] = { ...tap.bieren[0], naam: 'Sanctus Fusion', abv: 7.5 };
  await server(page, { status: 'ok', ...controleerBierkaart(d) });
  await page.goto('/bierkaart/');
  const fusion = page.locator('.tapbier', { hasText: 'Sanctus Fusion' }), huisbier = page.locator('[data-menumelding="huisbier"]');
  await expect(fusion).toBeVisible();
  const opDeTap = await page.locator('.tapbier').count();
  const vak = page.getByLabel(/Zoek een bier/), leeg = page.locator('[data-menuleeg]'), teller = page.locator('[data-menuteller]');
  for (const vraag of ['wat kost Sanctus Fusion?', 'heb je sanctus', 'sanctus fusion 7,5%']) {
    await vak.fill(vraag);
    await expect(teller, vraag).toHaveText('1 bier');
    await expect(fusion, vraag).toBeVisible();
    await expect(huisbier, vraag).toBeHidden();
  }
  // Met iets eromheen vind je hem ook. Hebben we dat zo niet, dan staat dat erbij
  for (const [vraag, telt] of [['mag ik een sanctus', '1 bier'], ['Wieëtsjaf Sanctus Fusion', '1 bier'], ['sanctus op fles', 'Geen bier gevonden met al je woorden. Dit is ons eigen bier:']]) {
    await vak.fill(vraag);
    await expect(teller, vraag).toHaveText(telt);
    await expect(fusion, vraag).toBeVisible();
    await expect(leeg, vraag).toBeHidden();
    await expect(huisbier, vraag).toBeHidden();
  }
  // Alcoholvrij of glutenvrij is een eis: dan is een gewone Sanctus geen antwoord
  for (const vraag of ['sanctus alcoholvrij', 'alcoholvrije sanctus', 'sanctus 0.0', 'glutenvrije sanctus']) {
    await vak.fill(vraag);
    await expect(page.locator('.tapbier:not([hidden])'), vraag).toHaveCount(0);
    await expect(/gluten/.test(vraag) ? page.locator('[data-menumelding="allergie"]') : leeg, vraag).toBeVisible();
  }
  // Van Mordax staat er met de naam erbij dat die er nu niet is
  await vak.fill('fusion of mordax');
  await expect(fusion).toBeVisible();
  await expect(huisbier).toHaveText('Sanctus Mordax zit nu niet op de tap. Bij Sanctus lees je er meer over.');
  await vak.fill('fusion of mordax op fles');
  await expect(teller).toHaveText('Geen bier gevonden met al je woorden.');
  await expect(huisbier).toBeVisible();
  await vak.fill('mordax');
  await expect(page.locator('.tapbier:not([hidden])')).toHaveCount(0);
  await expect(huisbier).toBeVisible();
  await expect(leeg).toBeHidden();
  await vak.fill('wat voor bier hebben jullie?'); // dat is gewoon de hele kaart
  await expect(huisbier).toBeHidden();
  await expect(page.locator('.tapbier:not([hidden])')).toHaveCount(opDeTap);
});

test('tik je op een tab net als de nieuwe lijst binnenkomt, dan kom je gewoon bij dat deel uit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' }); // zodat de pagina er vloeiend heen schuift
  await blokkeerExtern(page);
  let laatGaan; const wacht = new Promise((r) => { laatGaan = r; });
  await page.route('**/api/bierkaart**', async (r) => { await wacht; await r.fulfill({ json: gewisseld().antwoord }); });
  await page.goto('/bierkaart/');
  await page.evaluate(() => scrollTo({ top: document.querySelector('.tapbier').getBoundingClientRect().bottom + scrollY, behavior: 'instant' }));
  await page.locator('.menunav__lijst a[href="#fridge"]').evaluate((a) => a.click());
  await page.waitForTimeout(250);
  laatGaan();
  await expect(page.locator('.tapbier', { hasText: 'Proefbier' })).toHaveCount(1);
  await expect.poll(() => page.locator('#fridge').evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBeLessThan(200);
});

test('een link naar een deel dat door het zoeken weg is, haalt je zoekwoord weg', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/bierkaart/');
  const vak = page.getByLabel(/Zoek een bier/);
  await vak.fill('fles'); // van de tap komt niets in een fles
  await expect(page.locator('#tap')).toBeHidden();
  await page.locator('#sanctus a[href="#tap"]').click();
  await expect(vak).toHaveValue('');
  await expect(page.locator('#k-tap')).toBeInViewport();
});

test('printen: alle kopjes open, en daarna weer zoals ze stonden', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/bierkaart/');
  const open = page.locator('.biergroep[open]');
  await expect(open).toHaveCount(1);
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  await expect(open).toHaveCount(NU.fridge.groepen.length);
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await expect(open).toHaveCount(1);
});

test('met de Tab-toets komt een kopje niet achter de balk onderin', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobiel-chromium', 'de balk staat alleen op telefoon en tablet; in Safari gaat Tab niet langs de kopjes');
  await blokkeerExtern(page);
  await page.goto('/bierkaart/');
  await page.getByLabel(/Zoek een bier/).focus();
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    const [onder, balk] = await page.evaluate(() => [document.activeElement.getBoundingClientRect().bottom, document.querySelector('.actiebalk').getBoundingClientRect().top]);
    expect(onder, `na ${i + 1} keer Tab`).toBeLessThanOrEqual(balk);
  }
});

test('wisselt er een bier in Untappd, dan staat dat meteen op de kaart', async ({ page }) => {
  const fouten = volgFouten(page);
  let gewaarschuwd = false; page.on('dialog', (d) => { gewaarschuwd = true; d.dismiss(); });
  await blokkeerExtern(page);
  const { antwoord, oud } = gewisseld();
  let gevraagd = '';
  await server(page, (verzoek) => { gevraagd = new URL(verzoek.url()).search; return antwoord; });
  await page.goto('/bierkaart/');
  const nieuw = page.locator('.tapbier', { hasText: 'Proefbier' });
  await expect(nieuw).toBeVisible();
  expect(gevraagd).toBe(`?heb=${LIJST.afdruk}`); // zegt welke lijst hij al heeft: is er niets veranderd, dan is het antwoord maar één regel
  await expect(nieuw).toContainText('Brouwerij De Proef');
  expect(await tapNamen(page)).not.toContain(oud);
  await expect(page.locator('.tapbier')).toHaveCount(NU.tap.bieren.length);
  // De aantallen en de datum gaan mee, boven aan de pagina en bij het kopje
  await expect(page.locator('[data-bier-aantal="fridge"]')).toHaveText([String(NU.fridge.aantal - 1), String(NU.fridge.aantal - 1)]);
  await expect(page.locator('[data-bier-op="tap"]')).toHaveText('3 februari');
  await expect(page.locator('.biergroep').first().locator('.gerecht')).toHaveCount(NU.fridge.groepen[0].bieren.length - 1);
  // Het zoekvak kent de nieuwe lijst
  await page.getByLabel(/Zoek een bier/).fill('proefbier');
  await expect(page.locator('[data-menuteller]')).toHaveText('1 bier');
  // Tekst van buiten blijft tekst
  expect(await page.locator('.menukaart img[src="x"]').count()).toBe(0);
  expect(gewaarschuwd).toBe(false);
  expect(fouten).toEqual([]);
});

test('laat je de kaart open staan, dan kijkt hij later opnieuw; je zoekwoord en wat je open had, blijven', async ({ page }) => {
  await page.clock.install();
  await blokkeerExtern(page);
  let antwoord = ZELFDE; let keer = 0;
  await server(page, () => { keer += 1; return antwoord; });
  await page.goto('/bierkaart/');
  await expect.poll(() => keer).toBe(1);
  const tripel = page.locator(`#${groepId('Tripel')}`);
  await tripel.locator('summary').click();
  const terug = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await terug();
  await page.waitForTimeout(200);
  expect(keer, 'binnen een minuut niet nog eens').toBe(1);
  await page.getByLabel(/Zoek een bier/).fill('tripel');
  const teller = page.locator('[data-menuteller]'), zichtbaar = page.locator(':is(.tapbier, .biergroep .gerecht):visible');
  await expect(teller).toHaveText(/^\d+ bieren$/);
  antwoord = gewisseld().antwoord;
  await page.clock.fastForward(61_000);
  await terug();
  await expect(page.locator('.tapbier', { hasText: 'Proefbier' })).toHaveCount(1);
  expect(keer).toBe(2);
  // Er wordt nog steeds gezocht, nu in de nieuwe lijst
  await expect(teller).toHaveText(/^\d+ bieren$/);
  expect(await zichtbaar.count()).toBe(parseInt(await teller.textContent(), 10));
  expect((await zichtbaar.evaluateAll((l) => l.map((x) => x.dataset.zoekN))).filter((t) => !t.includes('tripel'))).toEqual([]);
  await page.getByLabel(/Zoek een bier/).fill('');
  await expect(page.locator('.biergroep[open]')).toHaveCount(2); // de eerste en Tripel, zoals voor het zoeken
  await expect(tripel).toHaveAttribute('open', '');
});

for (const zoek of ['', 'tripel']) {
  test(`wisselt de lijst terwijl je ${zoek ? 'zoekt' : 'leest'}, dan blijft je plek staan`, async ({ page }) => {
    await page.clock.install();
    await blokkeerExtern(page);
    let antwoord = ZELFDE; let keer = 0;
    await server(page, () => { keer += 1; return antwoord; });
    await page.goto('/bierkaart/');
    await expect.poll(() => keer).toBe(1);
    const groep = page.locator(`#${groepId('Tripel')}`), kop = page.locator('.site-kop');
    if (zoek) await page.getByLabel(/Zoek een bier/).fill(zoek); // van de tap komt er dan misschien niets
    else await groep.locator('summary').click();
    const rij = groep.locator('.gerecht').nth(6);
    for (const nog of [500, 300]) { // in twee stappen, zoals je zelf naar beneden scrolt: op de telefoon schuift de kop dan weg
      await rij.evaluate((e, boven) => scrollBy({ top: e.getBoundingClientRect().top - boven, behavior: 'instant' }), nog);
      await page.waitForTimeout(80);
    }
    const plek = () => rij.evaluate((e) => Math.round(e.getBoundingClientRect().top)), voor = await plek();
    const kopWeg = await kop.evaluate((k) => k.classList.contains('is-weg'));
    // Boven wat je leest gaan er zes bieren van de tap en vier uit de fridge
    const d = structuredClone(LIJST);
    d.menus.find(isTapMenu).groepen[0].bieren.splice(0, 6);
    d.menus.find((m) => !isTapMenu(m) && m.groepen.length).groepen[0].bieren.splice(0, 4);
    antwoord = { status: 'ok', ...controleerBierkaart(d) };
    await page.clock.fastForward(61_000);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('[data-bier-aantal="fridge"]').first()).toHaveText(String(NU.fridge.aantal - 4));
    await page.waitForTimeout(150);
    expect(Math.abs((await plek()) - voor)).toBeLessThanOrEqual(2);
    expect(await kop.evaluate((k) => k.classList.contains('is-weg')), 'de kop komt er niet van tevoorschijn').toBe(kopWeg);
  });
}

test('niets veranderd, een storing of een halve lijst: dan blijft de kaart staan zoals hij stond', async ({ page }) => {
  const kapot = []; page.on('pageerror', (e) => kapot.push(e.message));
  await blokkeerExtern(page);
  const half = { status: 'ok', afdruk: 'x', menus: LIJST.menus.filter(isTapMenu) };
  const gevallen = {
    'niets veranderd': (r) => r.fulfill({ json: ZELFDE }), 'geen verbinding': (r) => r.abort(), 'fout van de server': (r) => r.fulfill({ status: 500, body: 'fout' }),
    'geen json': (r) => r.fulfill({ contentType: 'application/json', body: '{' }), 'storing bij Untappd': (r) => r.fulfill({ json: { status: 'fout', reden: 'storing' } }),
    'geen fridge': (r) => r.fulfill({ json: half }), 'nog niet ingesteld': (r) => r.fulfill({ json: { status: 'niet-ingesteld' } }),
  };
  for (const [wat, doe] of Object.entries(gevallen)) {
    let klaar = false;
    await page.unroute('**/api/bierkaart**');
    await page.route('**/api/bierkaart**', async (r) => { await doe(r); klaar = true; });
    await page.goto('/bierkaart/');
    await expect.poll(() => klaar, { message: wat }).toBe(true);
    await expect(page.locator('.tapbier'), wat).toHaveCount(NU.tap.bieren.length);
    await expect(page.locator('.biergroep .gerecht'), wat).toHaveCount(NU.fridge.aantal);
  }
  expect(kapot).toEqual([]);
});

test('met alle kopjes open: goed te lezen, met prijs bij elk bier uit de fridge dat er een heeft, en niets valt buiten het scherm', async ({ page }, info) => {
  await blokkeerExtern(page);
  await page.goto('/bierkaart/');
  await page.locator('.biergroep').evaluateAll((l) => l.forEach((d) => { d.open = true; }));
  const metPrijs = NU.fridge.groepen.flatMap((g) => g.bieren).filter((b) => b.prijzen).length;
  await expect(page.locator('.biergroep .gerecht__variant').first()).toBeVisible();
  expect(await page.locator('.biergroep .gerecht:has(.gerecht__variant)').count()).toBe(metPrijs);
  for (const breed of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width: breed, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${breed} breed`).toBeLessThanOrEqual(0);
    const buiten = await page.locator(':is(.tapbier, .biergroep .gerecht, .biergroep summary)').evaluateAll((l) => l.filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent.trim().slice(0, 40)));
    expect(buiten, `${breed} breed`).toEqual([]);
  }
  if (/chromium/.test(info.project.name)) {
    const axe = await new AxeBuilder({ page }).include('.menukaart').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  }
});

test('homepage en walk-in fridge noemen de bieren van nu en brengen je naar de kaart', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/');
  const blok = page.locator('.tapblok__nu');
  const namen = NU.tap.bieren.map((b) => b.naam);
  const genoemd = namen.filter((n) => n.length > 3);
  const tekst = await blok.textContent();
  expect(genoemd.filter((n) => tekst.includes(n)).length).toBeGreaterThanOrEqual(3);
  await page.getByRole('link', { name: 'Bekijk alle bieren van nu' }).click();
  await expect(page.locator('h1')).toHaveText('Bierkaart');
  await page.goto('/walk-in-fridge/');
  await expect(page.locator('main')).toContainText(`${NU.fridge.aantal} bieren`);
});
