// De verhalen aan de muur: de prinsenmuur (/prinsen/), de Kerkraadse viltjes (Over ons, 404) en de gouden stippen in de 360°-foto's.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import { blokkeerExtern, keuzeGemaakt, volgFouten } from './helpers.mjs';

test.use({ storageState: keuzeGemaakt(), reducedMotion: 'reduce' });

const { prinsen } = JSON.parse(fs.readFileSync('data/prinsen.json', 'utf8'));
const { zinnen, verdwaald } = JSON.parse(fs.readFileSync('data/kerkraads.json', 'utf8'));
const naamVan = (jaar) => prinsen.find(([jaren]) => jaren.split('-').includes(String(jaar)))[1];
const AXE = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const overtredingen = async (page, vak) => (await new AxeBuilder({ page }).include(vak).withTags(AXE).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`);

/** Vangt 'Stuur door' op: er gaat niets echt naar buiten. */
const vangDelen = (page, kanDelen) => page.addInitScript((kan) => {
  window.gedeeld = [];
  Object.defineProperty(navigator, 'share', { configurable: true, value: kan ? (d) => { window.gedeeld.push(d); return Promise.resolve(); } : undefined });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.gedeeld.push(t); return Promise.resolve(); } } });
}, kanDelen);

test.describe('De prinsen aan de muur', () => {
  const veld = (page) => page.getByLabel('Typ je geboortejaar of een naam');
  const kaart = (page) => page.locator('[data-prinskaart]');

  test('een jaar: de goede prins, het licht op zijn lijst en niets verspringt', async ({ page, isMobile }) => {
    const fouten = volgFouten(page);
    await blokkeerExtern(page);
    await page.goto('/prinsen/');
    const muur = page.locator('[data-muur]');
    await expect(muur.locator('.portret')).toHaveCount(prinsen.length);
    const hoogte = (await muur.boundingBox()).y;
    for (const cijfers of ['1', '19', '198', '1983']) {
      await veld(page).fill(cijfers);
      expect(Math.abs((await muur.boundingBox()).y - hoogte), `muur verspringt bij ${cijfers}`).toBeLessThan(2);
    }
    await expect(kaart(page)).toContainText(naamVan(1983));
    await expect(kaart(page)).toContainText('Stadsprins in 1983');
    await expect(muur.locator('.raak')).toHaveCount(1);
    await expect(muur.locator('[aria-current="true"]')).toContainText('1983');
    await expect(page.locator('main')).not.toContainText(/van de tv/); // waar een lijst precies hangt, zegt de site niet: dan hoeft niemand dat bij te houden
    if (isMobile) await veld(page).press('Enter'); // het toetsenbord gaat weg en de lijst met de muur eronder komt in beeld
    await expect(muur.locator('[aria-current="true"]')).toBeInViewport({ ratio: 0.9 });
    await expect(page).toHaveURL(/\/prinsen\/$/); // het jaar komt niet in het adres: dat gaat na 'Accepteren' mee naar Meta
    await veld(page).fill('');
    await expect(kaart(page)).toContainText('Wie hangt hier?');
    await expect(muur.locator('.raak')).toHaveCount(0);
    await expect(page).toHaveURL(/\/prinsen\/$/);
    expect(fouten).toEqual([]);
  });

  test('in elke lijst hangt een portret, en het grote portret is van dezelfde prins', async ({ page }) => {
    const { jaren } = JSON.parse(fs.readFileSync('assets/images/prinsen/portretten.json', 'utf8'));
    await blokkeerExtern(page);
    await page.goto('/prinsen/');
    await expect(page.locator('.prinsenmuur .met-foto')).toHaveCount(jaren.length);
    const groot = kaart(page).locator('[data-kaart="scherp"]');
    for (const jaar of [jaren[0], 1997, jaren.at(-1)]) {
      await veld(page).fill(String(jaar));
      await expect(groot).toHaveAttribute('src', new RegExp(`/${jaar}\\.webp$`));
      await expect(groot).toBeVisible();
      expect(await groot.evaluate((i) => i.naturalWidth)).toBeGreaterThan(200);
    }
  });

  test('een naam die vaker voorkomt: bladeren, en een lijst aantikken', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/prinsen/#zoek=buck');
    const buck = prinsen.filter(([, n]) => n.endsWith(' Buck'));
    await expect(kaart(page)).toContainText(`1 van ${buck.length}`);
    await expect(kaart(page)).toContainText(buck[0][1]);
    await page.getByRole('button', { name: 'Vorige prins' }).click();
    await expect(kaart(page)).toContainText(buck.at(-1)[1]);
    await expect(kaart(page)).toContainText(`${buck.length} van ${buck.length}`);
    await page.getByRole('button', { name: 'Volgende prins' }).click();
    await expect(kaart(page)).toContainText(`1 van ${buck.length}`);
    // Een andere lijst aantikken: die ene, en dan jaar voor jaar verder langs de muur
    await page.getByRole('link', { name: `1950 ${naamVan(1950)}` }).click();
    await expect(kaart(page)).toContainText(naamVan(1950));
    await expect(veld(page)).toHaveValue('1950');
    await page.getByRole('button', { name: 'Volgende prins' }).click();
    await expect(kaart(page)).toContainText(naamVan(1951));
    await expect(veld(page)).toHaveValue('1951');
    // Vóór de eerste komt de laatste
    await veld(page).fill(prinsen[0][0]);
    await page.getByRole('button', { name: 'Vorige prins' }).click();
    await expect(kaart(page)).toContainText(prinsen.at(-1)[1]);
    await expect(kaart(page)).toContainText(`${prinsen.length} van ${prinsen.length}`);
  });

  test('geen prins gevonden: in gewone taal waarom', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/prinsen/');
    for (const [vraag, uitleg] of [['19', 'Typ het hele jaar'], ['1943', `oorlog is er geen stadsprins uitgeroepen. De eerste daarna was ${naamVan(1946)}, in 1946`], ['2021', `De eerste daarna was ${naamVan(2023)}, in 2023`], ['1901', prinsen[0][1]], ['2090', prinsen.at(-1)[1]], ['jansen', 'achternaam']]) {
      await veld(page).fill(vraag);
      await expect(kaart(page)).toContainText(uitleg);
      await expect(page.getByRole('button', { name: 'Stuur door' })).toBeHidden();
    }
    await page.getByRole('button', { name: 'Toon zomaar een prins' }).click();
    await expect(kaart(page)).toContainText(/Stadsprins in \d{4}/);
    await expect(page.getByRole('button', { name: 'Volgende prins' })).toBeFocused();
  });

  test('doorsturen: met het deelvenster van de telefoon, of als tekst op het klembord', async ({ page, context }) => {
    await blokkeerExtern(page);
    await vangDelen(page, true);
    await page.goto('/prinsen/#zoek=1983');
    await page.getByRole('button', { name: 'Stuur door' }).click();
    const [d] = await page.evaluate(() => window.gedeeld);
    expect(d.text).toContain(`${naamVan(1983)} was in 1983 carnavalsprins van Kerkrade.`);
    expect(d.url).toMatch(/\/prinsen\/#zoek=1983$/);
    const ander = await context.newPage();
    await blokkeerExtern(ander);
    await vangDelen(ander, false);
    await ander.goto('/prinsen/#zoek=1953');
    await ander.getByRole('button', { name: 'Kopieer link' }).click();
    await expect(ander.getByRole('button', { name: 'Gekopieerd' })).toBeVisible();
    expect((await ander.evaluate(() => window.gedeeld))[0]).toMatch(/was in 1953 en 1954 carnavalsprins .*\/prinsen\/#zoek=1953$/);
  });

  test('de muur slaat het toetsenbord niet lam en is toegankelijk tijdens het zoeken', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/prinsen/#zoek=quaedvlieg');
    expect(await overtredingen(page, 'main')).toEqual([]);
    const sla = page.getByRole('link', { name: 'Sla de muur over' });
    await sla.focus();
    await expect(sla).toBeInViewport();
    await sla.press('Enter');
    await expect(page.locator('#na-de-muur')).toBeInViewport();
  });

  test('een lijst openen in een nieuw tabblad, en een link naar een deel van de pagina is geen zoekvraag', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/prinsen/#1983'); // hier wijst elke lijst naar, ook zonder JavaScript
    await expect(kaart(page)).toContainText(naamVan(1983));
    await page.goto('/over-ons/');
    await page.goto('/prinsen/#na-de-muur');
    await expect(kaart(page)).toContainText('Wie hangt hier?');
    await expect(veld(page)).toHaveValue('');
  });

  test('op een laptop is de hele muur te zien, en op een kleiner venster kom je er met de muis', async ({ page, isMobile, browserName }) => {
    test.skip(isMobile, 'op een telefoon veeg je');
    await blokkeerExtern(page);
    await page.goto('/prinsen/');
    const schuif = page.locator('[data-muurschuif]'), over = () => schuif.evaluate((s) => s.scrollWidth - s.clientWidth);
    for (const breed of [1200, 1280, 1366]) {
      await page.setViewportSize({ width: breed, height: 720 });
      expect(await over(), `${breed} breed`).toBeLessThanOrEqual(1);
      for (const jaar of [prinsen[0][0], prinsen.at(-1)[0]]) {
        const lijst = await page.locator(`[id="${jaar}"] .portret__lijst`).boundingBox();
        expect(lijst.x, `${jaar} bij ${breed}`).toBeGreaterThanOrEqual(0);
        expect(lijst.x + lijst.width, `${jaar} bij ${breed}`).toBeLessThanOrEqual(breed);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1024, height: 720 });
    expect(await over()).toBeGreaterThan(100);
    // De Firefox van Playwright verbergt zelf alle schuifbalken, dus daar valt dit niet te meten
    if (browserName !== 'firefox') expect(await schuif.evaluate((s) => getComputedStyle(s).scrollbarWidth)).toBe('thin');
  });

  test('wie er liever niet bij staat: zijn naam en foto zijn weg, en doorsturen kan niet', async ({ page }) => {
    await blokkeerExtern(page);
    // Zo maakt de site het als de naam in data/prinsen.json leeg is: de laatste prins, die ook in een uitlegzin staat
    const [jaar, naam] = prinsen.at(-1);
    await page.route('**/prinsen/', async (r) => {
      const uit = await r.fetch(), html = await uit.text();
      expect(html).toContain(`data-jaren="${jaar}"`);
      await r.fulfill({ response: uit, body: html.replace(`data-jaren="${jaar}"`, `data-jaren="${jaar}" data-zonder-naam`).replaceAll(`>${naam}<`, '>Naam weggelaten<') });
    });
    await page.goto('/prinsen/');
    await veld(page).fill(String(jaar));
    await expect(kaart(page)).toContainText('Naam weggelaten');
    await expect(kaart(page)).toContainText(`Stadsprins in ${jaar}`);
    await expect(kaart(page).locator('[data-kaart="stuur"]')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Vorige prins' })).toBeVisible();
    await veld(page).fill('2099');
    await expect(kaart(page)).toContainText(`De laatste prins in de lijst is van ${jaar}.`);
    await veld(page).fill('weggelaten');
    await expect(kaart(page)).toContainText('Niet gevonden');
  });

  test('tikken op het plaatje met het jaar kiest die prins ook', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/prinsen/');
    const plaatje = page.locator('[id="1983"] .portret__jaar');
    await plaatje.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await plaatje.boundingBox();
    await page.mouse.click(x + width / 2, y + height / 2);
    await expect(kaart(page)).toContainText(naamVan(1983));
  });

  test('wie via een link naar een lijst komt en verder zoekt, ziet alleen de nieuwe prins in het licht', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/prinsen/#1983');
    await expect(kaart(page)).toContainText(naamVan(1983));
    await veld(page).fill('1953');
    await expect(kaart(page)).toContainText(naamVan(1953));
    const laag = (jaar) => page.locator(`[id="${jaar}"]`).evaluate((l) => getComputedStyle(l).zIndex);
    expect(await laag(1983)).toBe('auto');
    expect(Number(await laag(1953))).toBeGreaterThan(1); // boven het donker
  });

  test('een link met een zoekvraag komt aan, en daarna is de vraag uit het adres', async ({ page }) => {
    await blokkeerExtern(page);
    for (const [link, over] of [['/prinsen/#zoek=1983', /\/prinsen\/$/], ['/prinsen/?zoek=1983&utm_source=proef', /\/prinsen\/\?utm_source=proef$/]]) {
      await page.goto('/over-ons/');
      await page.goto(link);
      await expect(kaart(page)).toContainText(naamVan(1983));
      await expect(page).toHaveURL(over);
    }
    // Nog een link, terwijl je al op de pagina bent
    await page.evaluate(() => { location.hash = 'zoek=1953'; });
    await expect(kaart(page)).toContainText(naamVan(1953));
    await expect(page).toHaveURL(/\/prinsen\/\?utm_source=proef$/);
  });

  test('na herladen, of terug van een andere pagina, hangt dezelfde prins er nog', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/prinsen/');
    await veld(page).fill('1983');
    await page.getByRole('button', { name: 'Volgende prins' }).click();
    await expect(kaart(page)).toContainText(naamVan(1984));
    await page.reload();
    await expect(kaart(page)).toContainText(naamVan(1984));
    await page.goto('/over-ons/');
    await page.goBack();
    await expect(kaart(page)).toContainText(naamVan(1984));
    await expect(page).toHaveURL(/\/prinsen\/$/);
  });

  test('op een heel breed scherm blijft een aangewezen lijst aan de rand helemaal in beeld', async ({ page, isMobile }) => {
    test.skip(isMobile, 'geen telefoon is zo breed');
    await page.setViewportSize({ width: 3440, height: 1200 });
    await blokkeerExtern(page);
    await page.goto('/prinsen/');
    for (const rand of ['.aan-de-linkerrand', '.aan-de-rechterrand']) {
      for (const li of await page.locator(rand).all()) {
        await li.locator('.portret').hover();
        await expect.poll(() => li.locator('.portret__lijst').evaluate((l) => new DOMMatrix(getComputedStyle(l).transform).a)).toBeCloseTo(2.3, 1);
        const r = await li.locator('.portret__lijst').boundingBox();
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(3440);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('zonder JavaScript hangt de hele muur er, met jaar en naam', async ({ browser }) => {
    // Zonder opgeslagen keuze, anders hangt Firefox bij het openen
    const c = await browser.newContext({ storageState: { cookies: [], origins: [] }, javaScriptEnabled: false });
    const p = await c.newPage();
    await p.goto('/prinsen/');
    await expect(p.locator('[data-prinszoek]')).toBeHidden();
    await expect(p.locator('.prinsenmuur .portret')).toHaveCount(prinsen.length);
    await expect(p.locator('[id="1983"] .portret__naam')).toHaveText(naamVan(1983));
    await c.close();
  });
});

test.describe('Kerkraads', () => {
  test('viltjes op Over ons: elke zin met wat hij betekent, en door te sturen', async ({ page }) => {
    const fouten = volgFouten(page);
    await blokkeerExtern(page);
    await vangDelen(page, true);
    await page.goto('/over-ons/');
    const viltjes = page.locator('.viltje');
    await expect(viltjes).toHaveCount(zinnen.length);
    for (const [i, { nl }] of zinnen.entries()) await expect(viltjes.nth(i)).toContainText(nl);
    await expect(viltjes.first().locator('[lang="li"]')).toHaveText(zinnen[0].li);
    await viltjes.first().getByRole('button', { name: /Stuur door/ }).click();
    const [d] = await page.evaluate(() => window.gedeeld);
    expect(d.text).toBe('Jees doe mit? Dat is Kerkraads voor: ga je mee?');
    expect(d.url).toMatch(/\/over-ons\/#kerkraads$/);
    // Ook een zin zonder leesteken loopt in het bericht niet over in de uitleg
    for (const t of await page.locator('[data-stuur]').evaluateAll((k) => k.map((x) => x.dataset.stuur))) expect(t).toMatch(/[.!?] Dat is Kerkraads voor: /);
    // De tekst past op elk viltje, ook als ze op een laptop wat kleiner zijn. Gemeten aan de tekst zelf: de kring van het glas
    // loopt met opzet over de rand.
    const buitenDeRand = (v) => v.filter((x) => [...x.children].some((e) => e.offsetTop < 8 || e.offsetTop + e.offsetHeight > x.clientHeight
      || e.offsetLeft < 8 || e.offsetLeft + e.offsetWidth > x.clientWidth - 8 || e.scrollWidth > e.clientWidth + 1)).map((x) => x.textContent.trim().slice(0, 30));
    for (const breed of [page.viewportSize().width, 320, 1024, 1200, 1280, 1366]) {
      await page.setViewportSize({ width: breed, height: 800 });
      expect(await viltjes.evaluateAll(buitenDeRand), `${breed} breed`).toEqual([]);
    }
    expect(await overtredingen(page, '#kerkraads')).toEqual([]);
    expect(fouten).toEqual([]);
  });

  test('zonder deelvenster kopieert het viltje de zin, en daarna staat er weer hetzelfde op de knop', async ({ page }) => {
    await blokkeerExtern(page);
    await vangDelen(page, false);
    await page.goto('/over-ons/');
    const knop = page.locator('.viltje__stuur').first();
    await expect(knop).toHaveText(/^Kopieer link: /);
    await knop.click();
    await expect(knop).toHaveText(/^Gekopieerd: /);
    expect((await page.evaluate(() => window.gedeeld))[0]).toMatch(/Kerkraads voor: ga je mee\? http.*#kerkraads$/);
    await expect(knop).toHaveText(/^Kopieer link: /, { timeout: 4000 });
  });

  test('een foto groot bekijken deelt niets', async ({ page }) => {
    await blokkeerExtern(page);
    await vangDelen(page, true);
    await page.goto('/over-ons/');
    await page.locator('.fotolink').first().click();
    const strook = page.locator('.fotos__strook');
    await expect(strook).toBeVisible();
    await strook.click();
    await expect(page.locator('.fotos')).toHaveCount(0);
    expect(await page.evaluate(() => window.gedeeld)).toEqual([]);
  });

  test('zoeken vanaf Over ons brengt je bij de goede prins', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/over-ons/');
    // De knop staat naast het veld, niet eronder
    const vak = await page.getByLabel('Typ je geboortejaar of een naam').boundingBox(), knop = await page.getByRole('button', { name: 'Zoek', exact: true }).boundingBox();
    expect(knop.x).toBeGreaterThanOrEqual(vak.x + vak.width - 1);
    expect(Math.abs(knop.y + knop.height - vak.y - vak.height)).toBeLessThanOrEqual(2);
    await page.getByLabel('Typ je geboortejaar of een naam').fill('1983');
    await page.getByLabel('Typ je geboortejaar of een naam').press('Enter');
    await expect(page).toHaveURL(/\/prinsen\/$/);
    await expect(page.locator('[data-prinskaart]')).toContainText(naamVan(1983));
  });

  test('wie niets wil typen, komt op Over ons met een gewone link bij de muur', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/over-ons/');
    await page.getByRole('link', { name: 'Bekijk alle stadsprinsen' }).click();
    await expect(page).toHaveURL(/\/prinsen\/$/);
    await expect(page.locator('[data-prinskaart]')).toContainText('Wie hangt hier?');
  });

  test('wat je op Over ons typt, blijft in je browser: het staat in geen enkel adres en is daarna weg', async ({ page }) => {
    await blokkeerExtern(page);
    const adressen = [];
    page.on('request', (r) => adressen.push(r.url()));
    page.on('framenavigated', (f) => adressen.push(f.url()));
    await page.goto('/over-ons/');
    await page.getByLabel('Typ je geboortejaar of een naam').fill('buck');
    await page.getByRole('button', { name: 'Zoek', exact: true }).click();
    await expect(page.locator('[data-prinskaart]')).toContainText('1 van ');
    adressen.push(await page.evaluate(() => performance.getEntriesByType('navigation')[0].name)); // het adres zoals de pagina openging
    expect(adressen.filter((u) => /buck/i.test(u))).toEqual([]);
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => /prins/.test(k)))).toEqual([]);
  });

  test('is de opslag van de browser geblokkeerd, dan kom je toch bij de goede prins', async ({ page }) => {
    await blokkeerExtern(page);
    await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('dicht', 'QuotaExceededError'); }; });
    await page.goto('/over-ons/');
    await page.getByLabel('Typ je geboortejaar of een naam').fill('1983');
    await page.getByRole('button', { name: 'Zoek', exact: true }).click();
    await expect(page.locator('[data-prinskaart]')).toContainText(naamVan(1983));
    await expect(page).toHaveURL(/\/prinsen\/$/);
  });

  test('wie verdwaalt op de site, krijgt een Kerkraadse zin mee', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/deze-pagina-is-er-niet/');
    await expect(page.locator('.verdwaald q')).toHaveText(verdwaald.li);
  });
});

test.describe('Gouden stippen in de 360°-foto', () => {
  const kan360 = (page) => page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  const kijker = (page) => page.locator('.rondkijker');
  async function open(page, pad) {
    await blokkeerExtern(page);
    await page.goto(pad);
    test.skip(!await kan360(page), 'deze testbrowser heeft geen WebGL 2');
    await page.locator('.rondkijken__knop').click();
    await expect(kijker(page)).not.toHaveAttribute('data-staat');
    await expect(kijker(page)).toHaveAttribute('data-kijkt', /\d/);
  }

  for (const [pad, titel] of [['/de-kluis/', 'kluis'], ['/walk-in-fridge/', 'fridge']]) {
    test(`${titel}: alle verhalen langs met Volgende, en Escape sluit eerst het verhaal`, async ({ page }) => {
      const fouten = volgFouten(page);
      await open(page, pad);
      const { plekken } = JSON.parse(fs.readFileSync('data/stippen.json', 'utf8'));
      const verhalen = plekken[titel];
      await kijker(page).locator('.stip:not(.is-weg)').first().click();
      const kaart = page.locator('.rondkijker__kaart');
      await expect(kaart).toBeVisible();
      await expect(kaart).toBeFocused();
      const gezien = new Set();
      for (let i = 0; i < verhalen.length; i++) {
        const teller = await kaart.locator('[data-deel="teller"]').textContent();
        const nr = Number(teller.split(' ')[0]) - 1;
        gezien.add(nr);
        await expect(kaart.getByRole('heading')).toHaveText(verhalen[nr].titel);
        // De stip staat boven het kaartje in beeld, niet erachter
        const stip = kijker(page).locator('.stip.is-open');
        await expect(stip).toHaveAttribute('data-stip', verhalen[nr].id);
        await expect.poll(async () => { const s = await stip.boundingBox(), k = await kaart.boundingBox(); return s && (s.y + s.height / 2 < k.y || s.x + s.width / 2 < k.x || s.x + s.width / 2 > k.x + k.width); }, { message: `${verhalen[nr].id} zit achter het kaartje` }).toBe(true);
        await page.getByRole('button', { name: 'Volgende stip' }).click();
      }
      expect(gezien.size).toBe(verhalen.length);
      await page.keyboard.press('Escape');
      await expect(kaart).toBeHidden();
      await expect(kijker(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(kijker(page)).toHaveCount(0);
      expect(fouten.filter((f) => !/GL Driver/i.test(f))).toEqual([]);
    });
  }

  test('wie een stip wat langer ingedrukt houdt, krijgt het verhaal ook; slepen vanaf een stip niet', async ({ page }) => {
    await open(page, '/de-kluis/');
    const stip = kijker(page).locator('.stip:not(.is-weg)').first(), kaart = page.locator('.rondkijker__kaart');
    const v = await stip.boundingBox();
    const [x, y] = [v.x + v.width / 2, v.y + v.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y, { steps: 5 });
    await page.mouse.up();
    await expect(kaart).toBeHidden();
    await kijker(page).locator('.stip:not(.is-weg)').first().click({ delay: 700 });
    await expect(kaart).toBeVisible();
  });

  test('een tik op een stip op de paginafoto opent meteen dat verhaal', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/de-kluis/');
    test.skip(!await kan360(page), 'deze testbrowser heeft geen WebGL 2');
    const stip = page.locator('.rondkijken__stippen .stip').first();
    const id = await stip.getAttribute('data-stip');
    await stip.scrollIntoViewIfNeeded();
    await stip.click();
    await expect(page.locator('.rondkijker__kaart')).toBeVisible();
    await expect(kijker(page).locator('.stip.is-open')).toHaveAttribute('data-stip', id);
  });

  test('geeft de browser geen 360°-beeld, dan verdwijnen de stippen; en op papier staan ze er ook niet', async ({ page }) => {
    await blokkeerExtern(page);
    await page.addInitScript(() => {
      const echt = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function nep(soort, ...rest) { return soort === 'webgl2' ? null : echt.call(this, soort, ...rest); };
      addEventListener('click', (e) => e.preventDefault()); // na de kijker: de link zou nu de gewone foto openen
    });
    await page.goto('/de-kluis/');
    const stippen = page.locator('.rondkijken__stippen'), zin = page.locator('[data-stiptekst]');
    test.skip(!await page.evaluate(() => 'WebGL2RenderingContext' in window), 'deze testbrowser heeft geen WebGL 2');
    await expect(stippen).toBeVisible();
    await expect(zin).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(stippen).toBeHidden();
    await expect(zin).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await stippen.locator('.stip').first().scrollIntoViewIfNeeded();
    await stippen.locator('.stip').first().click();
    await expect(stippen).toHaveCount(0);
    await expect(zin).toHaveCount(0);
    await expect(kijker(page)).toHaveCount(0);
  });

  test('over een stip op de paginafoto kun je gewoon scrollen, en in de kijker past de uitleg', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await blokkeerExtern(page);
    await page.goto('/de-kluis/');
    for (const t of await page.locator('.rondkijken__stippen .stip').evaluateAll((s) => s.map((x) => getComputedStyle(x).touchAction))) expect(t).toBe('auto');
    test.skip(!await kan360(page), 'deze testbrowser heeft geen WebGL 2');
    await page.locator('.rondkijken__knop').click();
    await expect(kijker(page)).not.toHaveAttribute('data-staat');
    const past = await page.locator('.rondkijker__hint').evaluate((h) => { const v = h.getBoundingClientRect(); return [...h.querySelectorAll('.heel')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= v.left && r.right <= v.right; }) && v.left >= 0 && v.right <= document.querySelector('.rondkijker__zoom').getBoundingClientRect().left; });
    expect(past).toBe(true);
  });

  test('snel doortikken terwijl het beeld nog laadt: verhaal en beeld horen bij elkaar', async ({ page }) => {
    await open(page, '/walk-in-fridge/');
    await page.route('**/*-klein.webp*', async (r) => { await new Promise((k) => setTimeout(k, 400)); await r.continue(); });
    const kaart = page.locator('.rondkijker__kaart'), verder = page.getByRole('button', { name: 'Volgende stip' }), open_ = kijker(page).locator('.stip.is-open');
    await kijker(page).locator('.stip:not(.is-weg)').first().click();
    for (let i = 0; i < 9; i++) await verder.click({ noWaitAfter: true });
    await expect(kijker(page)).not.toHaveAttribute('data-staat');
    await expect(open_).not.toHaveClass(/is-weg/);
    await expect.poll(async () => { const s = await open_.boundingBox(), k = await kaart.boundingBox(); return Boolean(s) && (s.y + s.height / 2 < k.y || s.x + s.width / 2 > k.x + k.width); }).toBe(true);
  });

  test('op een klein scherm past het verhaal, met knoppen die groot genoeg zijn', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, '/walk-in-fridge/');
    await kijker(page).locator('.stip:not(.is-weg)').first().click();
    for (let i = 0; i < 7; i++) {
      const r = await page.locator('.rondkijker__kaart').boundingBox();
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(320);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.y + r.height).toBeLessThanOrEqual(568);
      await page.getByRole('button', { name: 'Volgende stip' }).click();
    }
    for (const knop of await page.locator('.rondkijker__kaart button:visible').all()) expect(Math.round((await knop.boundingBox()).height)).toBeGreaterThanOrEqual(44);
    expect(await overtredingen(page, '.rondkijker')).toEqual([]);
  });
});
