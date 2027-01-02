// Interactie: navigatie, reserveren (Guestplan nagebootst; er wordt NOOIT echt gereserveerd), menukaart.
import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { blokkeerExtern, volgFouten, keuzeGemaakt, klikOpTragePagina, overDagen, datumVoluit } from './helpers.mjs';

// De cookiemelding is al beantwoord, zodat hij de pagina niet afdekt.
test.use({ storageState: keuzeGemaakt() });

const GUESTPLAN_NEP = `
  // Nagebootste Guestplan-loader voor tests: legt vast hoe de site de widget aanroept.
  window.__gpAanroepen = [];
  window._gstpln = window._gstpln || {};
  window.__gpOpties = JSON.parse(JSON.stringify(window._gstpln));
  window._gstpln.openBookingWidget = function (opts) {
    window.__gpAanroepen.push(opts || null);
    let host = document.getElementById('gstpln-widget-host');
    if (!host) { host = document.createElement('div'); host.id = 'gstpln-widget-host'; document.body.appendChild(host); host.attachShadow({ mode: 'open' }); }
    if (!host.shadowRoot.querySelector('[role=dialog]')) {
      const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Reserveren (test)');
      const b = document.createElement('button'); b.textContent = 'Sluiten'; b.onclick = () => d.remove(); d.appendChild(b);
      host.shadowRoot.appendChild(d); b.focus();
    }
  };
`;

test.describe('reserveren', () => {
  test('knop laadt Guestplan pas bij klik en opent de widget zonder zwevende knop', async ({ page }) => {
    let geladen = 0;
    await blokkeerExtern(page); // eerst: latere routes hebben voorrang
    await page.route('https://cdn.guestplan.com/widget.js', (r) => { geladen += 1; r.fulfill({ contentType: 'text/javascript', body: GUESTPLAN_NEP }); });
    await page.goto('/reserveren/');
    expect(geladen).toBe(0); // niet vooraf geladen
    const knop = page.locator('main a[data-reserveer]').first();
    await expect(knop).toHaveAttribute('href', /guestplan\.io\/\?i=9f563a2008503edff53d98bbf3704571d1bc31d9/);
    await knop.click();
    await expect.poll(() => page.evaluate(() => window.__gpAanroepen?.length || 0)).toBeGreaterThan(0);
    expect(geladen).toBe(1);
    const opties = await page.evaluate(() => window.__gpOpties);
    expect(opties).toMatchObject({ accessKey: '9f563a2008503edff53d98bbf3704571d1bc31d9', showFab: false, open: false, locale: 'nl' });
    expect(page.url()).toContain('/reserveren/'); // bleef op de pagina
  });

  // Welke knop welke code heeft, staat in de test van de vaste reserveerknoppen. Hier niet van een lopend menu afhankelijk maken:
  // dat verdwijnt vanzelf na de laatste dag (het kerstmenu op 27-12-2026), en dan valt de test om terwijl de site klopt.
  test('de servicecode van een knop wordt doorgegeven', async ({ page }) => {
    await blokkeerExtern(page);
    await page.route('https://cdn.guestplan.com/widget.js', (r) => r.fulfill({ contentType: 'text/javascript', body: GUESTPLAN_NEP }));
    await page.goto('/');
    const knop = page.locator('main a[data-reserveer]').first();
    await knop.evaluate((a) => { a.dataset.service = '4MgTmJ4'; });
    await knop.click();
    await expect.poll(() => page.evaluate(() => window.__gpAanroepen?.[0])).toEqual({ serviceCode: '4MgTmJ4' });
  });

  test('terugval: als het script niet laadt, gaat de bezoeker naar de officiële Guestplan-pagina', async ({ page }) => {
    await page.route('https://cdn.guestplan.com/widget.js', (r) => r.abort());
    let naar = null;
    await page.route('https://guestplan.io/**', (r) => { naar = r.request().url(); r.fulfill({ contentType: 'text/html', body: '<title>guestplan (test)</title>' }); });
    await page.goto('/');
    await page.locator('main a[data-reserveer]').first().click();
    await expect.poll(() => naar).toContain('guestplan.io/?i=9f563a2008503edff53d98bbf3704571d1bc31d9');
  });

  test('herkomst: de bron uit de link gaat mee naar Guestplan, ook na doorklikken op de site', async ({ page }) => {
    await blokkeerExtern(page);
    await page.route('https://cdn.guestplan.com/widget.js', (r) => r.fulfill({ contentType: 'text/javascript', body: GUESTPLAN_NEP }));
    await page.goto('/arrangementen/alpine-gondel-dining/?utm_source=ig&utm_medium=paid&utm_campaign=gondel&fbclid=geheim123');
    await expect(page.locator('main a[data-reserveer]').first()).toHaveAttribute('href', /referral=instagram-advertentie-gondel/);
    await page.goto('/reserveren/'); // zonder campagnecode in het adres
    await page.locator('main a[data-reserveer]').first().click();
    await expect.poll(() => page.evaluate(() => window.__gpOpties?.referral)).toBe('instagram-advertentie-gondel');
    expect(await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }, document.cookie]))).not.toContain('geheim123');
  });

  test('herkomst via Google: in het rapport staat dat het via de website ging, ook bij de losse Guestplan-link', async ({ page }) => {
    await blokkeerExtern(page);
    await page.route('https://cdn.guestplan.com/widget.js', (r) => r.fulfill({ contentType: 'text/javascript', body: GUESTPLAN_NEP }));
    await page.goto('/reserveren/', { referer: 'https://www.google.nl/' });
    const links = page.locator('main a[href*="guestplan."]');
    await expect(links.first()).toHaveAttribute('href', /[?&]referral=website-via-google$/);
    expect((await links.evaluateAll((l) => l.map((a) => new URL(a.href).searchParams.get('referral')))).filter((n) => n !== 'website-via-google')).toEqual([]);
    await page.locator('main a[data-reserveer]').first().click();
    await expect.poll(() => page.evaluate(() => window.__gpOpties?.referral)).toBe('website-via-google');
    expect(await page.evaluate(() => sessionStorage.getItem('wieetsjaf-herkomst'))).toBe('google');
  });

  test('herkomst onbekend: niets onthouden, Guestplan krijgt alleen de naam ‘website’', async ({ page }) => {
    await blokkeerExtern(page);
    await page.route('https://cdn.guestplan.com/widget.js', (r) => r.fulfill({ contentType: 'text/javascript', body: GUESTPLAN_NEP }));
    await page.goto('/reserveren/');
    await page.locator('main a[data-reserveer]').first().click();
    await expect.poll(() => page.evaluate(() => window.__gpOpties?.referral)).toBe('website');
    expect(await page.evaluate(() => sessionStorage.getItem('wieetsjaf-herkomst'))).toBe(null);
  });

  test('zonder JavaScript is reserveren een gewone link', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('a[data-reserveer]').first()).toHaveAttribute('href', /^https:\/\/guestplan\.io\//);
    await ctx.close();
  });
});

test.describe('homepage op de telefoon', () => {
  test('bovenaan staat een foto over de hele breedte met de titel erop', async ({ page }) => {
    await blokkeerExtern(page);
    for (const breedte of [320, 390, 767]) {
      await page.setViewportSize({ width: breedte, height: 844 });
      await page.goto('/');
      const foto = await page.locator('.held__foto2').boundingBox();
      const titel = await page.locator('.held .blokkop').boundingBox();
      const kop = await page.locator('.site-kop').boundingBox();
      expect(Math.round(foto.x)).toBe(0);
      expect(Math.round(foto.width)).toBe(breedte);
      expect(Math.abs(foto.y - (kop.y + kop.height)), 'foto sluit aan op de menubalk').toBeLessThanOrEqual(2);
      expect(titel.y).toBeGreaterThan(foto.y);
      expect(titel.y + titel.height).toBeLessThan(foto.y + foto.height / 2);
      await expect(page.locator('.held__foto2 img')).toHaveJSProperty('complete', true);
    }
  });
});

test.describe('navigatie', () => {
  test('skiplink springt naar de inhoud', async ({ page, browserName }) => {
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    // Safari/WebKit springt met Tab standaard niet naar links (instelling van de gebruiker).
    // Daar controleren we dat de skiplink het eerste focusbare element is en testen we de werking.
    if (browserName === 'webkit') {
      expect(await page.evaluate(() => document.querySelector('a[href], button')?.className)).toBe('skiplink');
      await page.locator('.skiplink').focus();
    } else {
      await page.keyboard.press('Tab');
    }
    await expect(page.locator('.skiplink')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#inhoud')).toBeFocused();
  });

  test('mobiel menu: openen met toetsenbord, focus vasthouden, sluiten met Escape', async ({ page }) => {
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const knop = page.locator('.navknop');
    // De menuknop staat rechtsboven, niet tegen het logo aan
    const plek = await page.evaluate(() => {
      const k = document.querySelector('.navknop').getBoundingClientRect();
      const c = document.querySelector('.site-kop__binnen');
      return { rechts: c.getBoundingClientRect().right - parseFloat(getComputedStyle(c).paddingRight) - k.right };
    });
    expect(Math.abs(plek.rechts)).toBeLessThan(2);
    await knop.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#navpaneel')).toBeVisible();
    await expect(knop).toHaveAttribute('aria-expanded', 'true');
    // Eén knop die opent en sluit: hij blijft op zijn plek en heet nu ‘Sluiten’
    await expect(knop).toHaveText('Sluiten');
    // Focus blijft in het menu (paneel of de kop erboven), nooit op de pagina eronder
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => [document.getElementById('navpaneel'), document.querySelector('.site-kop')].some((el) => el.contains(document.activeElement)))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#navpaneel')).toBeHidden();
    await expect(knop).toBeFocused();
    await expect(knop).toHaveText('Menu');
    // Met dezelfde knop weer open en dicht
    await knop.click();
    await expect(page.locator('#navpaneel')).toBeVisible();
    await knop.click();
    await expect(page.locator('#navpaneel')).toBeHidden();
    await expect(knop).toHaveAttribute('aria-expanded', 'false');
  });

  test('mobiel menu: wat onder een onderdeel valt klapt open met het pijltje, één lijstje tegelijk', async ({ page }) => {
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.locator('.navknop').click();
    // Reserveren staat bovenaan: dat zoeken de meeste mensen, en onderaan viel het op een kleine telefoon buiten beeld
    await expect(page.locator('#navpaneel .navpaneel__lijst > li').first()).toHaveText('Reserveren');
    const sub = page.locator('#navpaneel .navpaneel__sub');
    const pijl = (naam) => page.locator('#navpaneel').getByRole('button', { name: `onder ${naam} ` });
    for (const a of await sub.getByRole('link', { includeHidden: true }).all()) await expect(a).toBeHidden();
    await pijl('Arrangementen').click();
    await expect(sub.getByRole('link', { name: 'High Wine' })).toBeVisible();
    await pijl('Groepen').click();
    await expect(pijl('Groepen')).toHaveAttribute('aria-expanded', 'true');
    await expect(sub.getByRole('link', { name: 'De zaal' })).toBeVisible();
    await expect(sub.getByRole('link', { name: 'De Kluis' })).toBeVisible();
    await expect(sub.locator('a', { hasText: 'High Wine' })).toBeHidden();
    await pijl('Groepen').click(); // nog een keer: weer dicht
    await expect(sub.locator('a', { hasText: 'De zaal' })).toBeHidden();
    await pijl('Groepen').click();
    await sub.getByRole('link', { name: 'De zaal' }).click();
    await expect(page).toHaveURL(/\/de-zaal\/$/);
    await expect(page.locator('h1')).toHaveText('Zaal huren in Kerkrade');
    await expect(page.locator('#navpaneel .navpaneel__sub a[aria-current="page"]')).toHaveText('De zaal');
  });

  test('menu: elk onderdeel is leesbaar, ook bij aanwijzen en als je al op die pagina bent', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'eenmaal is genoeg: het gaat om de kleuren');
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    // Laagste contrast tussen de letters en het vlak erachter (4,5 is de ondergrens van WCAG AA)
    const contrast = (link) => link.evaluate((a) => {
      const rgb = (c) => { const v = c.match(/[\d.]+/g).map(Number); return v[3] === 0 ? null : v.slice(0, 3); };
      const licht = (v) => { const [r, g, b] = v.map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      let el = a; while (!rgb(getComputedStyle(el).backgroundColor)) el = el.parentElement;
      const vlak = licht(rgb(getComputedStyle(el).backgroundColor));
      return Math.min(...[a, ...a.querySelectorAll('span')].map((x) => { const t = licht(rgb(getComputedStyle(x).color)); return (Math.max(vlak, t) + 0.05) / (Math.min(vlak, t) + 0.05); }));
    });
    await page.goto('/');
    const paden = await page.locator('.submenu a').evaluateAll((l) => [...new Set(l.map((a) => a.getAttribute('href')).filter((h) => !h.includes('#')))]);
    for (const pad of paden) {
      await page.goto(pad);
      await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
      const groep = page.locator('.hoofdnav__groep').filter({ has: page.locator(`.submenu a[href="${pad}"]`) }).first();
      await groep.hover();
      const link = groep.locator(`.submenu a[href="${pad}"]`);
      expect(await contrast(link), `${pad} gewoon`).toBeGreaterThanOrEqual(4.5);
      await link.hover();
      expect(await contrast(link), `${pad} bij aanwijzen`).toBeGreaterThanOrEqual(4.5);
      await page.mouse.move(5, 700);
    }
  });

  test('mobiel menu: ook met extra grote letters breekt er geen woord af', async ({ page }) => {
    await blokkeerExtern(page);
    for (const breed of [320, 390]) {
      await page.setViewportSize({ width: breed, height: 780 });
      await page.goto('/contact/');
      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.locator('.navknop').click();
      await expect(page.locator('#navpaneel')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const gebroken = await page.locator('#navpaneel').evaluate((paneel) => {
        const uit = [];
        const loper = document.createTreeWalker(paneel.querySelector('.navpaneel__lijst'), NodeFilter.SHOW_TEXT);
        for (let t = loper.nextNode(); t; t = loper.nextNode()) {
          for (const m of t.data.matchAll(/[^\s-]+/g)) {
            const stuk = document.createRange();
            stuk.setStart(t, m.index); stuk.setEnd(t, m.index + m[0].length);
            if (new Set([...stuk.getClientRects()].map((r) => Math.round(r.top))).size > 1) uit.push(m[0]);
          }
        }
        return uit;
      });
      expect(gebroken, `${breed} px`).toEqual([]);
    }
  });

  test('mobiel menu: blijft staan tot de nieuwe pagina er is, en snel dicht en weer open gaat goed', async ({ page }) => {
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const [knop, paneel] = [page.locator('.navknop'), page.locator('#navpaneel')];
    await knop.click();
    await expect(paneel).toBeVisible();
    // Dicht, en meteen weer open: het menu mag daarna niet alsnog verdwijnen
    await page.evaluate(() => { const k = document.querySelector('.navknop'); k.click(); setTimeout(() => k.click(), 80); });
    await page.waitForTimeout(700);
    await expect(paneel).toBeVisible();
    await expect(knop).toHaveAttribute('aria-expanded', 'true');
    // De volgende pagina laat even op zich wachten: het menu blijft staan, met je keuze gemarkeerd
    const tussentijd = await klikOpTragePagina(page, paneel.getByRole('link', { name: 'Contact', exact: true }), '/contact/');
    expect(tussentijd).toMatchObject({ bezig: 'true', zichtbaar: true });
    expect(tussentijd.klasse).toContain('is-gekozen');
    await expect(paneel).toBeHidden();
    // Een sprong op dezelfde pagina sluit het menu wel
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(paneel).toBeHidden();
    await expect(knop).toHaveAttribute('aria-expanded', 'false');
  });

  test('menu op een breed scherm: lijstje onder Groepen met muis, pijltje en toetsenbord', async ({ page, isMobile }) => {
    test.skip(isMobile, 'telefoons hebben het menupaneel');
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const groep = page.locator('#hoofdnav [data-submenu]').filter({ hasText: 'De Kluis' });
    const pijl = groep.getByRole('button');
    const kluis = groep.getByRole('link', { name: /De Kluis/ });
    await expect(kluis).toBeHidden();
    // Muis: aanwijzen opent, weggaan sluit
    await groep.getByRole('link', { name: 'Groepen' }).hover();
    await expect(kluis).toBeVisible();
    await expect(pijl).toHaveAttribute('aria-expanded', 'true');
    await page.mouse.move(200, 600);
    await expect(kluis).toBeHidden();
    // Toetsenbord: pijltje opent, Escape sluit en geeft de focus terug
    await pijl.focus();
    await page.keyboard.press('Enter');
    await expect(kluis).toBeVisible();
    await groep.getByRole('link', { name: /De zaal/ }).focus();
    await page.keyboard.press('Escape');
    await expect(kluis).toBeHidden();
    await expect(pijl).toBeFocused();
    // Eén lijstje tegelijk; ergens anders klikken sluit
    await pijl.click();
    await expect(kluis).toBeVisible();
    const ander = page.locator('#hoofdnav [data-submenu]').filter({ hasText: 'High Wine' });
    await ander.getByRole('button').click();
    await expect(kluis).toBeHidden();
    await expect(ander.getByRole('link', { name: /High Wine/ })).toBeVisible();
    await page.mouse.click(200, 700);
    await expect(ander.getByRole('link', { name: /High Wine/ })).toBeHidden();
    // De naam zelf is een gewone link, en een link in het lijstje ook
    await groep.getByRole('link', { name: 'Groepen' }).hover();
    await kluis.click();
    await expect(page).toHaveURL(/\/de-kluis\/$/);
  });

  test('hoofdmenu past altijd op één regel; op telefoon en tablet staat er een menuknop', async ({ page, isMobile }) => {
    test.skip(isMobile, 'we proberen hier zelf alle breedtes');
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    const onderdelen = page.locator('#hoofdnav .hoofdnav__lijst > li');
    for (const breedte of [1101, 1110, 1120, 1152, 1153, 1180, 1280, 1281, 1440]) {
      await page.setViewportSize({ width: breedte, height: 800 });
      const regels = await onderdelen.evaluateAll((li) => new Set(li.map((e) => Math.round(e.getBoundingClientRect().top))).size);
      expect(regels, `regels bij ${breedte} px`).toBe(1);
    }
    // Een iPad in de breedte krijgt de menuknop en de balk onderin
    await page.setViewportSize({ width: 1080, height: 810 });
    await expect(page.locator('#hoofdnav')).toBeHidden();
    await expect(page.locator('.navknop')).toBeVisible();
    await expect(page.locator('.actiebalk')).toBeVisible();
    // Over ons vind je meteen in het menu
    await page.locator('.navknop').click();
    await page.locator('#navpaneel').getByRole('link', { name: 'Over ons' }).click();
    await expect(page).toHaveURL(/\/over-ons\/$/);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator('#hoofdnav').getByRole('link', { name: 'Over ons' })).toHaveAttribute('aria-current', 'page');
  });

  test('menu open en weer dicht: de pagina blijft staan waar je was', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await blokkeerExtern(page);
    await page.goto('/groepen/');
    // 'instant': de site scrolt zelf vloeiend, en dan halen de twee stappen elkaar in (Firefox)
    const naar = (y) => page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
    const knop = page.locator('.navknop');
    await naar(1000);
    await expect(knop).not.toBeInViewport();
    await naar(900); // bewust omhoog: de kop met de menuknop komt terug
    await expect(knop).toBeInViewport();
    const stand = await page.evaluate(() => scrollY);
    for (let i = 0; i < 2; i += 1) { // Safari schoof bij elke keer sluiten 64 px op
      await page.evaluate(() => document.querySelector('.navknop').click());
      await expect(page.locator('#navpaneel')).toBeVisible();
      await page.evaluate(() => document.querySelector('.navknop').click());
      await expect(page.locator('#navpaneel')).toBeHidden();
    }
    expect(await page.evaluate(() => scrollY)).toBe(stand);
    await expect(knop).toBeFocused();
  });

  test('tablet: foto en tekst naast elkaar, geen foto die het hele scherm vult', async ({ page, isMobile }) => {
    test.skip(isMobile, 'we zetten hier zelf de maat van een tablet');
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 820, height: 1180 });
    for (const pad of ['/', '/groepen/', '/de-kluis/', '/de-zaal/', '/over-ons/', '/walk-in-fridge/', '/bierkaart/', '/arrangementen/', '/cadeaukaart/']) {
      await page.goto(pad, { waitUntil: 'domcontentloaded' });
      const stand = await page.evaluate(() => ({
        hoog: Math.max(0, ...[...document.querySelectorAll('main img')].map((i) => Math.round(i.getBoundingClientRect().height))),
        zijwaarts: document.documentElement.scrollWidth - innerWidth,
      }));
      expect(stand.hoog, `hoogste foto op ${pad}`).toBeLessThan(620);
      expect(stand.zijwaarts, `zijwaarts schuiven op ${pad}`).toBeLessThanOrEqual(0);
    }
  });

  test('zonder JavaScript is de navigatie zichtbaar', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('#hoofdnav').getByRole('link', { name: 'Menukaart', exact: true })).toBeVisible();
    // Openingstijden zonder JavaScript: in de voet (op mobiel staat de tabel niet dubbel op de homepage)
    await expect(page.locator('.site-voet__tijden')).toBeVisible();
    // De lijstjes in het menu gaan zonder JavaScript niet open: de drankenkaart vind je dan via de pagina Menukaart
    await page.goto('/menukaart/');
    await expect(page.locator('main a[href^="/drankenkaart/"]').first()).toBeVisible();
    await ctx.close();
  });
});

test.describe('menukaart', () => {
  test('zoeken en vegetarisch filter', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    const zichtbaar = () => page.locator('.menudeel .gerecht:visible').count();
    const totaal = await zichtbaar();
    expect(totaal).toBeGreaterThan(60);
    await page.fill('[data-menuzoek]', 'zuurvlees');
    await expect.poll(zichtbaar).toBe(2);
    await expect(page.locator('[data-menuteller]')).toHaveText(/2 van/);
    await page.fill('[data-menuzoek]', '');
    await page.check('[data-menuveg]');
    await expect.poll(zichtbaar).toBeLessThan(totaal);
    for (const naam of await page.locator('.menudeel .gerecht:visible .gerecht__naam').allTextContents()) expect(naam).toMatch(/V|Gnocchi|Wafel/);
    // Zegt de naam al 'vega', dan hoort het gerecht er altijd bij
    await expect(page.locator('.gerecht', { hasText: 'Vega club sandwich' })).toBeVisible();
    await page.fill('[data-menuzoek]', 'xyzonbekend');
    const leeg = page.locator('[data-menuleeg]');
    await expect(leeg).toBeInViewport();
    await expect(leeg).toContainText('zet het filter uit');
    await page.uncheck('[data-menuveg]');
    await expect(leeg).not.toContainText('filter');
  });

  test('zoeken begrijpt ook apostrofs, de kopjes en meer woorden, en het resultaat staat meteen in beeld', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    const gerechten = page.locator('.menudeel .gerecht:visible');
    const zoek = async (woord) => { await page.fill('[data-menuzoek]', woord); return gerechten.locator('.gerecht__naam').allTextContents(); };
    const tostis = await zoek('tosti');
    expect(tostis.length).toBeGreaterThan(1); // het woord staat alleen in het kopje erboven
    expect(await zoek("tosti's")).toEqual(tostis);
    expect(await zoek('Tostis')).toEqual(tostis);
    expect((await zoek('kaas ham')).join()).toContain('Ham & kaas');
    // Een heel onderdeel: alleen die tab blijft over, en het eerste gerecht staat in beeld zonder te scrollen
    await zoek('dessert');
    await expect(page.locator('.menunav__lijst li:visible')).toHaveText(['Desserts', 'Allergenen']);
    await expect(gerechten.first()).toBeInViewport();
    await expect(page.locator('.legenda')).toBeHidden();
    await expect(page.locator('.menudeel__foto:visible')).toHaveCount(0);
    // Ook als er al gezocht was en je zelf weer naar boven ging, met het vlak van het Chefsmenu erboven
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.click('[data-menuzoek]');
    await page.keyboard.type('s');
    await expect(gerechten.first()).toBeInViewport();
    // Zoekveld leeg: alles is weer terug
    await zoek('');
    expect(await page.locator('.menunav__lijst li:visible').count()).toBeGreaterThan(4);
    await expect(page.locator('.legenda')).toBeVisible();
  });

  test('zoeken op ‘vegetarisch’ geeft hetzelfde als het vinkje', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    const teller = page.locator('[data-menuteller]');
    await page.check('[data-menuveg]');
    const metVinkje = await teller.textContent();
    expect(metVinkje).toMatch(/^\d\d van/);
    await page.uncheck('[data-menuveg]');
    for (const woord of ['vegetarisch', 'vega']) {
      await page.fill('[data-menuzoek]', woord);
      await expect(teller, woord).toHaveText(metVinkje);
    }
  });

  test('zoeken op een allergie zegt eerlijk dat het zoekvak dat niet kan', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    const melding = (soort) => page.locator(`[data-menumelding="${soort}"]`);
    for (const woord of ['pinda', 'noten', 'glutenvrij', 'lactose', 'allergie', 'vegan', 'Nüsse', 'Milch', 'peanut', 'rogge', 'visvrij', 'garnalenvrij', 'zonder vis']) {
      await page.fill('[data-menuzoek]', woord);
      await expect(melding('allergie'), woord).toBeVisible();
      await expect(melding('allergie'), woord).toContainText('niet naar allergenen');
      // Nooit 'Geen gerechten gevonden' of '1 van 92': dat leest als 'hier zit het niet in'
      await expect(page.locator('[data-menuleeg]'), woord).toBeHidden();
      await expect(page.locator('[data-menuteller]'), woord).toBeEmpty();
    }
    // Wie geen vis of garnalen mag, krijgt niet juist die gerechten
    for (const woord of ['visvrij', 'garnalenvrij', 'geen garnalen', 'garnalenallergie', 'visallergie', 'niks met vis', 'geen vlees of kaas']) {
      await page.fill('[data-menuzoek]', woord);
      await expect(page.locator('.menudeel .gerecht:visible'), woord).toHaveCount(0);
    }
    // Kreeft kan een gerecht zijn dat je zoekt, en een allergeen: dan staat het er allebei
    await page.fill('[data-menuzoek]', 'kreeft');
    await expect(page.locator('[data-menuleeg]')).toBeVisible();
    await expect(melding('allergie')).toBeVisible();
    await page.fill('[data-menuzoek]', 'zuurvlees');
    await expect(melding('allergie')).toBeHidden();
  });

  test('zoeken op een drankje wijst naar de drankenkaart en de bierkaart, en gewone woorden vinden hun gerecht', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    const drank = page.locator('[data-menumelding="drank"]');
    for (const woord of ['bier', 'wijn', 'ube latte', 'mojito', 'cappuccino', 'warme chocolademelk', 'verse muntthee', 'red wine']) {
      await page.fill('[data-menuzoek]', woord);
      await expect(drank, woord).toBeVisible();
      await expect(drank.getByRole('link', { name: 'drankenkaart' }), woord).toHaveAttribute('href', '/drankenkaart/');
      await expect(drank.getByRole('link', { name: 'bierkaart' }), woord).toHaveAttribute('href', '/bierkaart/');
      await expect(page.locator('[data-menuleeg]'), woord).toBeHidden();
      await expect(page.locator('[data-menuteller]'), woord).toBeEmpty();
    }
    // Gewone woorden die ook op de drankenkaart staan, wijzen niet daarheen
    for (const woord of ['warme lunch', 'rood vlees', 'hot dog']) {
      await page.fill('[data-menuzoek]', woord);
      await expect(page.locator('[data-menuleeg]'), woord).toBeVisible();
      await expect(drank, woord).toBeHidden();
    }
    for (const woord of ['patat', 'hamburger', 'kindermenu', 'toetje', 'hoofdgerecht', 'vis', 'zoervleis', 'soep van de dag', 'menu van de dag', 'Suppe', 'chicken', 'zonder vlees', 'vegetarische gerechten', 'ik ben vegetarisch', 'varkensvlees']) {
      await page.fill('[data-menuzoek]', woord);
      await expect.poll(() => page.locator('.menudeel .gerecht:visible').count(), woord).toBeGreaterThan(0);
      await expect(drank, woord).toBeHidden();
    }
  });

  test('de reserveerknop staat in de vaste balk zodra de kop weg is, en zweeft niet over de prijzen', async ({ page, isMobile }) => {
    test.skip(isMobile, 'op telefoons is er de actiebalk onderin');
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/menukaart/');
    const knop = page.locator('.menunav__reserveer');
    await expect(knop).toBeHidden(); // bovenaan staat hij al in de kop
    await page.mouse.move(600, 500);
    await page.mouse.wheel(0, 1400);
    await expect(knop).toBeInViewport();
    await expect(knop).toHaveAttribute('data-reserveer', '');
  });

  test('telefoon: onder een lange kaart staan links naar de kopjes, en die springen naar de goede plek', async ({ page }) => {
    test.skip(!test.info().project.name.startsWith('mobiel'), 'op een breed scherm zie je de kopjes al naast elkaar');
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    const links = page.locator('#diner .menudeel__sprongen a');
    expect(await links.count()).toBeGreaterThan(3);
    const laatste = links.last();
    const doel = (await laatste.getAttribute('href')).slice(1);
    await laatste.click();
    const kop = page.locator(`[id="${doel}"]`);
    await expect(kop).toBeInViewport();
    // Niet onder de vaste balk verstopt
    await expect.poll(() => kop.evaluate((e) => {
      const balk = document.querySelector('.menunav').getBoundingClientRect();
      return e.getBoundingClientRect().top >= balk.bottom - 1;
    })).toBe(true);
  });

  test('gefilterd wordt de kop kleiner, ook met ‘minder beweging’', async ({ page, isMobile }) => {
    test.skip(isMobile, 'het verschil in maat is er op een breed scherm');
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const beweging of ['no-preference', 'reduce']) {
      await page.emulateMedia({ reducedMotion: beweging });
      await page.goto('/menukaart/');
      const maat = () => page.locator('#diner .kaartkop__woord').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      const eerst = await maat();
      await page.fill('[data-menuzoek]', 'zuurvlees');
      await expect.poll(maat, beweging).toBeLessThan(eerst / 2);
    }
  });

  test('printen: alleen de kaart, in twee kolommen, en elke prijs bij zijn eigen gerecht', async ({ page, isMobile }) => {
    test.skip(isMobile, 'printen rekent met de maat van het papier, niet met die van het scherm');
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 703, height: 1000 }); // A4 min de marges
    await page.goto('/menukaart/');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('[data-menugereedschap]')).toBeHidden();
    await expect(page.locator('.menu-onder > :visible')).toHaveCount(1);
    await expect(page.locator('#allergenen')).toBeVisible();
    const stand = await page.evaluate(() => ({
      kolommen: [...document.querySelectorAll('.menudeel__groepen')].map((e) => `${getComputedStyle(e).display} ${getComputedStyle(e).columnCount}`),
      buiten: [...document.querySelectorAll('.menudeel .gerecht')].filter((g) => {
        const r = g.getBoundingClientRect(), p = g.querySelector('.gerecht__prijs').getBoundingClientRect();
        return p.height && (p.top < r.top - 1 || p.bottom > r.bottom + 1);
      }).length,
    }));
    expect(new Set(stand.kolommen)).toEqual(new Set(['block 2']));
    expect(stand.buiten).toBe(0);
    if (test.info().project.name === 'chromium') { // alleen Chromium kan hier een pdf maken
      const pdf = (await page.pdf({ format: 'A4', margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' } })).toString('latin1');
      expect(pdf.match(/\/Type\s*\/Page\b/g).length).toBeLessThanOrEqual(4);
    }
  });

  test('kom je terug en staat je zoekwoord er nog, dan past de lijst daarbij', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    await page.waitForLoadState('load');
    // Zo zet de browser het veld terug: het woord staat er, zonder dat er getypt is
    await page.evaluate(() => {
      document.querySelector('[data-menuzoek]').value = 'zuurvlees';
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    await expect(page.locator('.menudeel .gerecht:visible')).toHaveCount(2);
  });

  test('prijzen en gerechten komen overeen met de bron', async ({ page }) => {
    await page.goto('/menukaart/');
    const burger = page.locator('#diner .gerecht', { hasText: 'Wieëtsjaf burger' });
    await expect(burger.locator('.gerecht__prijs')).toHaveText('23,50');
    await expect(page.locator('#lunch .gerecht', { hasText: 'Hartige muffin' }).locator('.gerecht__prijs')).toHaveText('15,-');
  });
});

test('geen JavaScript-fouten op de homepage', async ({ page }) => {
  await blokkeerExtern(page);
  const fouten = volgFouten(page);
  await page.goto('/');
  await page.waitForTimeout(500);
  expect(fouten.filter((f) => !f.includes('Failed to load resource'))).toEqual([]);
});

test.describe('nieuwe onderdelen (verbeterronde december 2026)', () => {
  test('De Kluis: aanvraag controleert de velden en verstuurt via de site, met duidelijke bevestiging', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/de-kluis/#aanvragen');
    const blok = page.locator('#aanvragen [data-aanvraag-blok]');
    const verstuur = blok.getByRole('button', { name: 'Vraag De Kluis aan' });
    // Twee groepen: eerst de plannen, dan je gegevens
    await expect(blok.getByRole('group', { name: 'Je plannen' }).getByLabel('Datum')).toBeVisible();
    await expect(blok.getByRole('group', { name: 'Je gegevens' }).getByLabel('Naam')).toBeVisible();
    // Bij elk leeg veld staat één melding, bij het veld zelf; het eerste is de datum
    await verstuur.click();
    await expect(page.locator('#kl-datum-fout')).toHaveText('Kies een datum.');
    await expect(page.locator('#kl-aantal-fout')).toHaveText('Vul in met hoeveel jullie komen.');
    await expect(page.locator('#kl-doel-fout')).toHaveText('Kies waarvoor je komt.');
    await expect(page.locator('#kl-naam-fout')).toHaveText('Vul je naam in.');
    await expect(page.locator('#kl-email-fout')).toHaveText('Vul je e-mailadres in.');
    await expect(page.locator('#kl-tijd-fout')).toBeHidden(); // optioneel
    await expect(page.locator('#kl-datum')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#kl-datum')).toHaveAccessibleDescription('Kies een datum.');
    await expect(page.locator('#kl-datum')).toBeFocused();
    await expect(page.locator('#kl-datum')).toBeInViewport();
    await expect(blok.locator('fieldset.aanvraag__doel')).toHaveAttribute('aria-invalid', 'true');
    // Geen keuze vooraf ingevuld
    await expect(blok.getByRole('radio', { checked: true })).toHaveCount(0);
    // De Kluis is voor maximaal 25 personen
    // (dat hoor je zodra je verdergaat naar het volgende veld)
    await page.fill('#kl-aantal', '30');
    await expect(page.locator('#kl-aantal-fout')).toBeHidden();
    await page.locator('#kl-wensen').focus();
    await expect(page.locator('#kl-aantal-fout')).toContainText('De Kluis is voor maximaal 25 personen');
    const datum = overDagen(75);
    await page.fill('#kl-datum', datum);
    await expect(page.locator('#kl-datum-fout')).toBeHidden();
    await page.fill('#kl-aantal', '14');
    await blok.getByRole('radio', { name: 'Proeverij (bier of wijn)' }).check();
    await expect(blok.locator('fieldset.aanvraag__doel')).not.toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#kl-doel-fout')).toBeHidden();
    // Het wensenvak begint klein en groeit mee
    const wensen = page.locator('#kl-wensen');
    const hoogteLeeg = (await wensen.boundingBox()).height;
    await wensen.fill('Scherm nodig\nÉén vegetariër\nLunch om 12 uur\nKoffie bij binnenkomst\nGraag een flip-over');
    await wensen.dispatchEvent('input');
    expect((await wensen.boundingBox()).height).toBeGreaterThan(hoogteLeeg + 30);
    await page.fill('#kl-naam', 'Sanne de Vries');
    await page.fill('#kl-email', 'sanne@voorbeeld.nl');
    const verzoek = page.waitForRequest((r) => r.url().endsWith('/api/aanvraag') && r.method() === 'POST');
    await verstuur.click();
    const body = (await verzoek).postDataJSON();
    expect(body).toMatchObject({ soort: 'kluis', naam: 'Sanne de Vries', email: 'sanne@voorbeeld.nl', datum, aantal: '14', doel: 'Proeverij (bier of wijn)', website: '' });
    // Invulduur in plaats van een tijdstip: een verkeerd staande klok bij de gast maakt van een aanvraag geen spam
    expect(body.duur).toBeGreaterThanOrEqual(0);
    expect(body).not.toHaveProperty('gestart');
    const klaar = blok.locator('[data-aanvraag-klaar]');
    await expect(klaar).toBeVisible();
    await expect(klaar).toContainText('Bedankt, Sanne! Je aanvraag is verstuurd.');
    // De kop is een flexrij: losse tekst ernaast wordt een eigen kolom ('Bedankt', ', Sanne', '! Je aanvraag…'). De zin moet dus in één element staan.
    const losseTekst = await klaar.locator('.aanvraag-uitslag__kop').evaluate((el) => [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim()).length);
    expect(losseTekst).toBe(0);
    await expect(klaar).toContainText('sanne@voorbeeld.nl');
    await expect(klaar).toContainText('nog geen definitieve reservering');
    await expect(klaar).toBeFocused();
    await expect(blok.locator('form')).toBeHidden();
  });

  test('aanvraag: een fout e-mailadres hoor je bij het veld, en de klik op de knop komt altijd aan', async ({ page, isMobile }) => {
    await blokkeerExtern(page);
    await page.goto('/de-zaal/#aanvragen');
    const blok = page.locator('#aanvragen [data-aanvraag-blok]');
    const [email, fout] = [page.locator('#za-email'), page.locator('#za-email-fout')];
    // Een leeg veld verlaten geeft nog geen melding: je bent nog bezig
    await page.locator('#za-naam').focus();
    await email.focus();
    await expect(page.locator('#za-naam-fout')).toBeHidden();
    await email.fill('koor@voorbeeld');
    await page.locator('#za-telefoon').focus();
    await expect(fout).toHaveText('Dit e-mailadres klopt niet. Kijk het even na.');
    await email.fill('koor@voorbeeld.nl');
    await expect(fout).toBeHidden();
    // Vanuit een fout veld meteen op de knop: er mag niets verschuiven tussen indrukken en loslaten
    if (!isMobile) {
      await email.fill('koor@');
      const knop = blok.getByRole('button', { name: 'Vraag de zaal aan' });
      await knop.scrollIntoViewIfNeeded();
      const vak = await knop.boundingBox();
      await page.mouse.move(vak.x + 20, vak.y + 20);
      await page.mouse.down();
      expect(Math.abs((await knop.boundingBox()).y - vak.y)).toBeLessThan(3); // hij veert alleen een fractie in
      await page.mouse.up();
      await expect(fout).toContainText('klopt niet');
      await expect(page.locator('#za-datum')).toBeFocused();
    }
    // Zegt de server dat er iets niet klopt, dan staat ook dat bij het veld
    await page.route('**/api/aanvraag', (r) => r.fulfill({ status: 422, json: { ok: false, fouten: { datum: 'Zo ver vooruit plannen we nog niet. Bel ons even.' } } }));
    await page.fill('#za-datum', overDagen(1200));
    await page.fill('#za-aantal', '40');
    await blok.getByRole('radio', { name: 'Feest' }).check();
    await page.fill('#za-naam', 'Koor Voorbeeld');
    await email.fill('koor@voorbeeld.nl');
    await blok.getByRole('button', { name: 'Vraag de zaal aan' }).click();
    await expect(page.locator('#za-datum-fout')).toHaveText('Zo ver vooruit plannen we nog niet. Bel ons even.');
    await expect(blok.locator('form')).toBeVisible();
  });

  test('aanvraag: lukt versturen niet, dan staat de aanvraag klaar om te kopiëren of te mailen', async ({ page }) => {
    await blokkeerExtern(page);
    // Zoals op een host zonder server (bijvoorbeeld de GitHub-preview)
    await page.route('**/api/aanvraag', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: 'Niet gevonden' }));
    await page.goto('/groepen/#aanvragen');
    const blok = page.locator('#aanvragen [data-aanvraag-blok]');
    await page.fill('#gr-naam', 'Piet Jansen');
    await page.fill('#gr-email', 'piet@voorbeeld.nl');
    const datum = overDagen(45);
    await page.fill('#gr-datum', datum);
    await page.fill('#gr-aantal', '16');
    await blok.getByRole('radio', { name: 'Vereniging' }).check();
    await blok.getByRole('button', { name: 'Vraag een plek voor je groep aan' }).click();
    const mislukt = blok.locator('[data-aanvraag-mislukt]');
    await expect(mislukt).toBeVisible();
    await expect(mislukt).toContainText('Versturen lukt nu even niet');
    await expect(mislukt).toContainText('045 888 85 42');
    const tekst = await mislukt.locator('textarea').inputValue();
    expect(tekst).toContain('Naam: Piet Jansen');
    expect(tekst).toContain(`Datum: ${datumVoluit(datum)}`);
    expect(tekst).toContain('(Vereniging)');
    const mailto = await mislukt.locator('[data-aanvraag-mailto]').getAttribute('href');
    expect(mailto).toMatch(/^mailto:info@wieetsjaf\.nl\?subject=Aanvraag%20groep/);
    await mislukt.getByRole('button', { name: 'Kopieer je aanvraag' }).click();
    await expect(mislukt.locator('[data-aanvraag-gekopieerd]')).toBeVisible();
    await mislukt.getByRole('button', { name: 'Terug naar het formulier' }).click();
    await expect(blok.locator('form')).toBeVisible();
    await expect(page.locator('#gr-naam')).toHaveValue('Piet Jansen');
  });

  test('groepen: geen losse maillinks; een vereniging komt bij het formulier van de zaal uit, met uitleg voor een vaste avond', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/groepen/');
    await expect(page.locator('main a[href^="mailto:"]:visible')).toHaveCount(0);
    await expect(page.locator('#aanvragen').getByRole('radio', { name: 'Bedrijfsfeest of borrel' })).toBeVisible();
    await page.locator('#verenigingen').getByRole('link', { name: 'Vraag de zaal aan' }).click();
    await expect(page).toHaveURL(/\/de-zaal\/#aanvragen$/);
    await expect(page.locator('#aanvragen')).toContainText('Elke week of maand? Kies de eerste datum en zet de rest bij Wensen.');
    for (const pad of ['/de-kluis/', '/de-zaal/']) {
      await page.goto(pad);
      await expect(page.locator('main a[href^="mailto:"]:visible')).toHaveCount(0);
    }
  });

  test('aanvraag van de zaal: eigen formulier, met de keuzes voor de zaal', async ({ page }) => {
    await blokkeerExtern(page);
    let verstuurd;
    await page.route('**/api/aanvraag', (r) => { verstuurd = r.request().postDataJSON(); return r.fulfill({ json: { ok: true } }); });
    await page.goto('/de-zaal/');
    await page.locator('.paginakop').getByRole('link', { name: 'Vraag de zaal aan' }).click();
    const blok = page.locator('#aanvragen [data-aanvraag-blok]');
    const datum = overDagen(65);
    await expect(page.locator('.zaal-info')).toContainText(/Personen\s*Zittend tot 45, staand tot 75/);
    await page.fill('#za-datum', datum);
    await page.fill('#za-aantal', '80');
    await blok.getByRole('radio', { name: 'Repetitie' }).check();
    await expect(blok.getByText('In de zaal passen maximaal 75 personen. Met meer mensen? Bel ons even.')).toBeVisible();
    await page.fill('#za-aantal', '40');
    await page.fill('#za-naam', 'Koor Voorbeeld');
    await page.fill('#za-email', 'koor@voorbeeld.nl');
    await blok.getByRole('button', { name: 'Vraag de zaal aan' }).click();
    await expect(blok.locator('[data-aanvraag-klaar]')).toBeVisible();
    expect(verstuurd).toMatchObject({ soort: 'zaal', doel: 'Repetitie', aantal: '40', datum });
  });

  test('aanvraag-server: controleert invoer, stelt beide mails op en negeert spam', async ({ request }) => {
    test.skip(test.info().project.name !== 'chromium', 'servertest: eenmaal is genoeg');
    const post = (data) => request.post('/api/aanvraag', { data });
    const datum = overDagen(95);
    const goed = { soort: 'groep', naam: 'Anouk Bos', email: 'anouk@voorbeeld.nl', datum, tijd: '18:30', aantal: '20', doel: 'Bedrijfsfeest of borrel', wensen: 'Één tafel graag <b>XQZ-vrij</b>', website: '' };
    const fout = await post({ ...goed, email: 'geen-adres', aantal: '0' });
    expect(fout.status()).toBe(422);
    expect(Object.keys((await fout.json()).fouten).sort()).toEqual(['aantal', 'email']);
    const r = await post(goed);
    expect(r.status()).toBe(200);
    const j = await r.json();
    expect(j.ok).toBe(true);
    const { zaak, gast } = j.voorbeeld;
    expect(zaak.to).toEqual(['info@wieetsjaf.nl']);
    expect(zaak.reply_to).toBe('anouk@voorbeeld.nl');
    expect(zaak.subject).toBe(`Aanvraag groep: ${datumVoluit(datum)}, 20 personen (Anouk Bos)`);
    expect(zaak.text).toContain('Één tafel graag <b>XQZ-vrij</b>');
    expect(zaak.html).toContain('Één tafel graag &lt;b&gt;XQZ-vrij&lt;/b&gt;');
    expect(gast.to).toEqual(['anouk@voorbeeld.nl']);
    expect(gast.reply_to).toBe('info@wieetsjaf.nl');
    expect(gast.text).toContain('Hoi Anouk,');
    expect(gast.text).toContain('ongeveer 18.30 uur');
    // Vrije tekst van de gast komt nooit in de bevestiging (anders kun je via het formulier andermans inbox vullen)
    expect(gast.text).not.toContain('XQZ');
    expect(gast.html).not.toContain('XQZ');
    // Spamval ingevuld: lijkt gelukt, maar er wordt niets opgesteld of verstuurd
    const spam = await (await post({ ...goed, website: 'https://spam.example' })).json();
    expect(spam).toEqual({ ok: true, bevestiging: true });
    expect((await request.get('/api/aanvraag')).status()).toBe(405);
  });

  test('telefoon: de vaste balk onderin maakt plaats voor het aanvraagformulier', async ({ page }) => {
    test.skip(!test.info().project.name.startsWith('mobiel'), 'de balk is er alleen op telefoons');
    await blokkeerExtern(page);
    for (const pad of ['/groepen/', '/de-zaal/', '/de-kluis/']) {
      await page.goto(pad);
      const balk = page.locator('.actiebalk');
      await expect(balk).toBeInViewport();
      await page.locator('[data-aanvraag-blok] input:visible').first().scrollIntoViewIfNeeded();
      await page.locator('[data-aanvraag-blok] input:visible').first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await expect(balk).not.toBeInViewport();
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(balk).toBeInViewport();
    }
  });

  test('computer: de kop met het menu en Reserveer blijft staan, en er zweeft geen tweede knop; op een tablet schuift hij weg', async ({ page }) => {
    test.skip(test.info().project.name.startsWith('mobiel'), 'op telefoons is er de actiebalk');
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/over-ons/');
    const kop = page.locator('.site-kop');
    const knop = kop.locator('.knop--reserveer');
    for (const y of [400, 1500, 1200, 900]) {
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.waitForTimeout(120); // de kop beslist pas na het scrollen
      await expect(kop).not.toHaveClass(/is-weg/);
      await expect(knop).toBeInViewport({ ratio: 1 });
    }
    // Het blijft de enige vaste reserveerknop in beeld
    expect(await page.locator('body *').evaluateAll((els) => els.filter((e) => getComputedStyle(e).position === 'fixed' && e.checkVisibility() && /reserveer/i.test(e.textContent)).map((e) => e.className))).toEqual([]);
    await page.setViewportSize({ width: 820, height: 1100 });
    await page.evaluate(() => scrollTo(0, 1300));
    await expect(kop).toHaveClass(/is-weg/);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(kop).not.toHaveClass(/is-weg/);
  });

  test('kop schuift weg bij omlaag scrollen en komt terug bij bewust omhoog scrollen', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    const kopTop = () => page.evaluate(() => Math.round(document.querySelector('.site-kop').getBoundingClientRect().top));
    const scroll = async (px) => {
      for (let i = 0; i < Math.abs(px) / 10; i++) {
        // 'instant': de site heeft scroll-behavior: smooth; anders onderbreken de stapjes elkaar (Firefox)
        await page.evaluate((s) => scrollBy({ top: s, behavior: 'instant' }), Math.sign(px) * 10);
        await page.waitForTimeout(16);
      }
    };
    await scroll(1200);
    await expect.poll(kopTop).toBeLessThan(-50);
    // Een klein stukje terug (even teruglezen): kop blijft weg
    await scroll(-30);
    await page.waitForTimeout(400);
    expect(await kopTop()).toBeLessThan(-50);
    // Verder omhoog: kop komt terug, en de tabbladen van de menukaart schuiven eronder
    await scroll(-60);
    await expect.poll(kopTop).toBe(0);
    const kopHoogte = await page.evaluate(() => document.querySelector('.site-kop').offsetHeight);
    await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('.menunav').getBoundingClientRect().top))).toBe(kopHoogte);
    await expect(page.getByRole('link', { name: 'Menukaart' }).or(page.getByRole('button', { name: 'Menu' })).first()).toBeInViewport();
    // Een tabblad aanklikken springt naar dat stuk zonder dat de kop eroverheen valt
    await page.locator('.menunav a').first().click();
    await expect.poll(kopTop).toBeLessThan(-50);
  });

  test('openingsstatus: voor elf uur is de keuken nog niet open, na acht uur gesloten', async ({ page }) => {
    await blokkeerExtern(page);
    for (const [tijd, tekst] of [['10:30', 'keuken vanaf 11.00 uur'], ['12:30', 'keuken tot 20.00 uur'], ['20:30', 'keuken gesloten']]) {
      await page.clock.setFixedTime(new Date(`2027-01-10T${tijd}:00+01:00`)); // een gewone zondag
      await page.goto('/contact/');
      await expect(page.locator('main [data-status="zaak"]')).toContainText(tekst);
    }
  });

  test('reserveren wijst op de feestdagen zolang die eraan komen', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/contact/');
    const dagen = await page.locator('#feestdagen').count();
    await page.goto('/reserveren/');
    await expect(page.locator('.puntenlijst a[href="/contact/#feestdagen"]')).toHaveCount(dagen);
  });

  test('Beermonday: de browser rekent de eerstvolgende editie uit, ook als de bouw verouderd is', async ({ page }) => {
    await blokkeerExtern(page);
    // Stel: de site is al even niet opnieuw gebouwd, en een bezoeker kijkt zes dagen na de editie die er als eerste op staat
    await page.goto('/agenda/beermonday/');
    const gebouwd = await page.locator('[data-terugkerend="beermonday"]').first().getAttribute('data-eind');
    const [j, m, d] = gebouwd.split('-').map(Number);
    await page.clock.setFixedTime(new Date(Date.UTC(j, m - 1, d + 6, 11)));
    const eersteMaandag = (n) => { const x = new Date(Date.UTC(j, m - 1 + n, 1, 12)); x.setUTCDate(1 + ((8 - x.getUTCDay()) % 7)); return x.toISOString().slice(0, 10); };
    const zonderDag = (iso) => datumVoluit(iso).replace(/^\S+ /, ''); // '1 februari 2027'
    await page.reload();
    const blok = page.locator('.bm-volgende__blok');
    const [dag, maand] = zonderDag(eersteMaandag(1)).split(' ');
    await expect(blok.locator('[data-bm="dag"]')).toHaveText(dag);
    await expect(blok.locator('[data-bm="maandlang"]')).toHaveText(maand);
    await expect(page.locator('[data-terugkerend-lijst] li').first()).toContainText(zonderDag(eersteMaandag(2)));
    await page.goto('/');
    const rij = page.locator('.agenda [data-terugkerend="beermonday"]');
    await expect(rij.locator('[data-bm="datumtekst"]')).toContainText(zonderDag(eersteMaandag(1)));
  });

  test('homepage toont hooguit drie agenda-items, niets wat al uitverkocht is, en geen statistiekblok', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/');
    const items = page.locator('.agenda-blok .agenda > li:visible');
    await expect(items.first()).toBeVisible();
    expect(await items.count()).toBeLessThanOrEqual(3);
    await expect(items.filter({ hasText: 'Uitverkocht' })).toHaveCount(0);
    await expect(page.locator('.biercijfers')).toHaveCount(0);
  });

  // De pdf van de papieren kaart staat uit (data/menukaart.json → pdf.pad): bij een paar gerechten spreken de
  // allergenentekens elkaar tegen. Hij mag pas terug als de keuken hem heeft nagekeken.
  test('menukaart: geen pdf met onzekere allergenen, wel een duidelijke weg naar wat je met een allergie doet', async ({ page, request }) => {
    await blokkeerExtern(page);
    await page.goto('/menukaart/');
    const { pdf } = JSON.parse(fs.readFileSync('data/menukaart.json', 'utf8'));
    await expect(page.locator('a[data-meet="menukaart_pdf"]')).toHaveCount(pdf.pad ? 1 : 0);
    // Ook wie het adres nog heeft (Google, een bladwijzer) krijgt niet de oude pdf, maar de kaart op de site
    for (const f of fs.readdirSync('assets/downloads').filter((x) => /^menukaart.*\.pdf$/.test(x) && !pdf.pad?.endsWith(x))) {
      const r = await request.get(`/assets/downloads/${f}`, { maxRedirects: 0 });
      expect([r.status(), r.headers().location]).toEqual([302, '/menukaart/']);
    }
    await page.getByRole('link', { name: 'Heb je een allergie?' }).click();
    await expect(page).toHaveURL(/#allergenen$/);
    await expect(page.locator('#allergenen')).toBeInViewport();
  });

  test('agenda: ‘Meer info’ eindigt met een link naar de pagina van dat evenement', async ({ page }) => {
    await blokkeerExtern(page);
    await page.goto('/agenda/');
    const rij = page.locator('.agenda__item').filter({ has: page.locator('.agenda__meer .tekstlink') }).first();
    await rij.locator('.agenda__meer summary').click();
    const link = rij.locator('.agenda__meer .tekstlink');
    await expect(link).toBeVisible();
    const pad = await link.getAttribute('href');
    expect(pad).toBe(await rij.locator('.titellink').getAttribute('href'));
    await link.click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(pad);
  });
});

/** Evenementen uit data/agenda.json die nog komen, op volgorde (zo hangt een test niet aan één datum) */
const komend = (kies) => {
  const vandaag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(new Date());
  return JSON.parse(fs.readFileSync('data/agenda.json', 'utf8')).evenementen.filter((e) => (e.eind || e.start).slice(0, 10) >= vandaag && kies(e)).sort((a, b) => a.start.localeCompare(b.start));
};

test('High Wine: elke editie met haar eigen Guestplan-diensten, de eerste groot en de rest onder ‘Daarna’', async ({ page }) => {
  const [eerste, ...rest] = komend((e) => e.reeks === 'high-wine');
  test.skip(!eerste, 'er staat nu geen High Wine in data/agenda.json');
  await blokkeerExtern(page);
  await page.goto('/high-wine/');
  const codes = (vak) => vak.locator('a[data-reserveer]').evaluateAll((a) => a.map((x) => [x.dataset.service, new URL(x.href).searchParams.get('id').slice(0, 7)]));
  const verwacht = (e) => e.reserveren.diensten.map((d) => [d.service, d.service]);
  await expect(page.getByRole('heading', { level: 2, name: `Volgende editie: ${eerste.titel}` })).toBeVisible();
  expect(await codes(page.locator('.hw-editie'))).toEqual(verwacht(eerste));
  const rijen = page.locator('.highwine-data .agenda__item');
  await expect(rijen).toHaveCount(rest.length);
  for (const [i, e] of rest.entries()) {
    await expect(rijen.nth(i).getByRole('heading', { level: 4, name: e.titel })).toHaveCSS('font-family', /Bebas/);
    expect(await codes(rijen.nth(i))).toEqual(verwacht(e));
  }
  // Ook wie via de agenda of Google op de datum zelf binnenkomt, leest bij de aanbetaling tot wanneer annuleren gratis is
  await page.goto(`/agenda/${eerste.id}/`);
  await expect(page.locator('main')).toContainText('Annuleer je tot 2 dagen van tevoren, dan krijg je je aanbetaling terug.');
});

test('evenement zonder reservering: geen reserveerknop, wel dat je gewoon binnenloopt', async ({ page }) => {
  const [e] = komend((x) => x.reserveren?.verplicht === false && !x.reserveren.guestplanService && !x.feiten);
  test.skip(!e, 'er staat nu geen evenement zonder reservering in data/agenda.json');
  await blokkeerExtern(page);
  await page.goto('/agenda/');
  await expect(page.locator('.agenda__item', { hasText: e.titel }).locator('[data-reserveer]')).toHaveCount(0);
  await page.goto(`/agenda/${e.id}/`);
  await expect(page.locator('main [data-reserveer]')).toHaveCount(0);
  await expect(page.locator('main .feiten')).toContainText('Hoeft niet, je loopt gewoon binnen');
  await expect(page.locator('main').getByRole('link', { name: 'Route en openingstijden' })).toHaveAttribute('href', '/contact/');
  // De vaste knoppen beloven hier ook geen reservering: anders boek je ongemerkt een gewone tafel
  for (const sel of ['.site-kop .knop--reserveer', '.actiebalk__reserveer']) {
    await expect(page.locator(sel)).toHaveAttribute('href', '/agenda/');
    await expect(page.locator(sel)).toHaveText('Agenda');
    await expect(page.locator(sel)).not.toHaveAttribute('data-reserveer', /.*/);
  }
});

// Zet Micha in het beheer één van de twee dagen op uitverkocht, dan staat er 'Zaterdagavond: uitverkocht' in plaats van een knop
test('één dag uitverkocht: dat label past ook op een kleine telefoon', async ({ page }) => {
  await blokkeerExtern(page);
  await page.setViewportSize({ width: 320, height: 640 });
  let gezien = 0;
  for (const pad of ['/', '/agenda/', '/high-wine/']) {
    await page.goto(pad);
    gezien += await page.locator('.agenda__actie a[data-service], .reserveerplek a[data-service]').evaluateAll((knoppen) => {
      for (const k of knoppen) { const s = document.createElement('span'); s.className = 'uitverkocht'; s.textContent = 'Zaterdagavond 6 maart: uitverkocht'; k.replaceWith(s); }
      return knoppen.length;
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), pad).toBe(0);
  }
  test.skip(!gezien, 'er is nu geen evenement met een eigen reserveerknop');
});

test('Beermonday: gratis in structured data, en de brouwerij staat erbij zodra die bekend is', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/agenda/beermonday/');
  const datum = await page.locator('[data-terugkerend="beermonday"]').getAttribute('data-eind');
  const bekend = JSON.parse(fs.readFileSync('data/agenda.json', 'utf8')).terugkerend[0].brouwerijPerDatum[datum];
  await expect(page.locator('.bm-volgende__brouwerij [data-bm]')).toHaveText(bekend || 'Brouwerij volgt');
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  const event = ld.find((j) => j['@type'] === 'Event');
  expect(event?.isAccessibleForFree).toBe(true);
  expect(event?.name).toBe(bekend ? `Beermonday: ${bekend}` : 'Beermonday');
});

/** Na de laatste dag van de gondels blijft de pagina staan, maar zonder keuzes en reserveerknoppen */
const gondelLoopt = () => {
  const { tot } = JSON.parse(fs.readFileSync('data/arrangementen.json', 'utf8')).items.find((a) => a.id === 'alpine-gondel-dining');
  return !tot || tot >= overDagen(0);
};

test('uitverkochte evenementen: geen reserveerknop, wel "Uitverkocht", ook voor Google', async ({ page }) => {
  const vol = komend((e) => e.uitverkocht);
  test.skip(!vol.length, 'er staat nu geen uitverkocht evenement in data/agenda.json');
  await blokkeerExtern(page);
  await page.goto('/agenda/');
  for (const { titel } of vol) {
    const rij = page.locator('.agenda__item', { hasText: titel });
    await expect(rij.locator('.uitverkocht')).toHaveText('Uitverkocht');
    await expect(rij.locator('[data-reserveer]')).toHaveCount(0);
  }
  await page.goto(`/agenda/${vol[0].id}/`);
  await expect(page.locator('main [data-reserveer]')).toHaveCount(0);
  await expect(page.locator('main .uitverkocht')).toBeVisible();
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  expect(ld.find((j) => j['@type'] === 'Event')?.offers?.availability).toBe('https://schema.org/SoldOut');
});

test('Gondelpagina: titel meteen in beeld op de telefoon, video speelt pas na het laden en zonder bediening', async ({ page, browserName }) => {
  await blokkeerExtern(page);
  const fouten = volgFouten(page);
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/arrangementen/alpine-gondel-dining/');
  // Titel volledig zichtbaar boven de vaste balk onderin (Bel/Route/Reserveer)
  const h1 = await page.locator('h1').boundingBox();
  expect(h1.y + h1.height).toBeLessThan(600);
  await expect(page.locator('h1')).toHaveText(/Borrelen of dineren\s*in een gondel/);
  const blok = page.locator('[data-held-video]');
  await expect(blok.locator('img')).toHaveAttribute('fetchpriority', 'high');
  const video = blok.locator('video');
  await expect(video).toHaveJSProperty('muted', true);
  await expect(video).toHaveJSProperty('loop', true);
  await expect(video).not.toHaveAttribute('controls');
  await expect(blok.locator('button')).toHaveCount(0);
  // AV1-webm speelt in Chromium en Firefox; de WebKit-build van Playwright kan dat niet overal
  if (browserName !== 'webkit') await expect(blok).toHaveClass(/speelt/, { timeout: 10_000 });
  expect(fouten.filter((f) => !f.includes('Failed to load resource'))).toEqual([]);
});

test('Gondelpagina: twee opties (Bites & Drinks en het menu), elk met eigen prijs en eigen Guestplan-diensten', async ({ page }) => {
  test.skip(!gondelLoopt(), 'de gondels zijn voorbij');
  await blokkeerExtern(page);
  await page.goto('/arrangementen/alpine-gondel-dining/');
  const bd = page.locator('#bites-drinks');
  const menu = page.locator('#shared-menu');
  await expect(bd.locator('h3')).toHaveText('Bites & Drinks');
  // Bites & Drinks kost € 50 per gondel (plank € 25 voor de hele gondel + € 25 drankentegoed), nooit p.p. (Micha 21-12-2026)
  await expect(bd).toContainText('€ 50 voor de hele gondel');
  await expect(bd).toContainText('€ 25 tegoed voor drankjes');
  await expect(bd).not.toContainText('p.p.');
  await expect(bd).toContainText('2 tot 6 personen');
  // De plank zit bij de € 50 in: geen los bedrag erbij, want dan lijkt het alsof je € 75 betaalt (zin akkoord 25-12-2026)
  await expect(page.locator('.gondel-plank')).toContainText('voor de hele gondel, niet per persoon');
  await expect(page.locator('.gondel-plank')).toContainText('zit hij bij de € 50 in');
  await expect(page.locator('.gondel-plank')).not.toContainText('€ 25');
  await expect(bd).toContainText('Geen verplicht diner');
  await expect(menu).toContainText('€ 49,50 p.p.');
  await expect(menu).toContainText('€ 100 aanbetaling');
  expect(await bd.locator('[data-reserveer]').evaluateAll((a) => a.map((x) => x.dataset.service))).toEqual(['C8H5hB5', 'KYXbsSr']);
  expect(await menu.locator('[data-reserveer]').evaluateAll((a) => a.map((x) => x.dataset.service))).toEqual(['LzwJrAP', '8BFcwYf']);
  // De knop bovenaan springt naar de keuze, niet meteen naar één dienst
  await expect(page.locator('.gondel-held a.knop')).toHaveAttribute('href', '#kiezen');
  await expect(page.locator('main')).not.toContainText('Geen à la carte');
  // Elke reserveerknop heeft een eigen naam voor schermlezers (niet twee keer 'Reserveer voor de avond')
  await expect(page.getByRole('link', { name: 'Reserveer voor de avond: Bites & Drinks' })).toHaveAttribute('data-service', 'C8H5hB5');
  await expect(page.getByRole('link', { name: 'Reserveer voor de avond: Alpine Shared Menu' })).toHaveAttribute('data-service', 'LzwJrAP');
  // De vaste knoppen (kop en actiebalk) openen hier geen gewone tafel, maar springen naar de keuze
  for (const sel of ['.site-kop .knop--reserveer', '.actiebalk__reserveer']) {
    await expect(page.locator(sel)).toHaveAttribute('href', '#kiezen');
    await expect(page.locator(sel)).not.toHaveAttribute('data-reserveer', /.*/);
  }
});

test('Op een pagina met een eigen reservering openen de vaste knoppen die, en geen gewone tafel', async ({ page }) => {
  await blokkeerExtern(page);
  const vast = ['.site-kop .knop--reserveer', '.actiebalk__reserveer'];
  // De eigen reserveerknoppen op de pagina bepalen wat de vaste knoppen moeten doen; zo blijft dit kloppen als er een
  // evenement bijkomt of voorbij is
  await page.goto('/agenda/');
  const paden = await page.locator('.agenda .titellink').evaluateAll((a) => a.map((x) => x.getAttribute('href')).filter((h) => !h.includes('beermonday')));
  await page.goto('/arrangementen/');
  paden.push(...await page.locator('.arr .titellink').evaluateAll((a) => a.map((x) => x.getAttribute('href')).filter((h) => !h.includes('gondel'))), '/high-wine/');
  let eigen = 0;
  for (const pad of paden) {
    await page.goto(pad);
    // Uitverkocht: dan geen gewone tafel, maar terug naar wat er nog wel is
    if (await page.locator('main .uitverkocht').count() && !await page.locator('#reserveren [data-reserveer]').count()) {
      for (const sel of vast) await expect(page.locator(sel), `${pad} ${sel}`).toHaveAttribute('href', /^\/(agenda|arrangementen)\/$/);
      continue;
    }
    // Gewoon binnenlopen: geen reservering, dus ook geen gewone tafel (zie de test 'evenement zonder reservering')
    if (await page.locator('main .feiten', { hasText: 'je loopt gewoon binnen' }).count()) continue;
    const diensten = await page.locator('#reserveren [data-reserveer]').evaluateAll((a) => a.map((x) => x.dataset.service).filter(Boolean));
    if (diensten.length) eigen++;
    for (const sel of vast) {
      if (diensten.length === 1) await expect(page.locator(sel), `${pad} ${sel}`).toHaveAttribute('data-service', diensten[0]);
      else if (diensten.length) await expect(page.locator(sel), `${pad} ${sel}`).toHaveAttribute('href', '#reserveren');
      else await expect(page.locator(sel), `${pad} ${sel}`).toHaveAttribute('data-reserveer', '');
    }
  }
  expect(eigen, 'geen enkele pagina met een eigen reservering gevonden').toBeGreaterThan(0);
});

test('Op andere pagina’s openen de vaste Reserveer-knoppen gewoon het tafelreserveren', async ({ page }) => {
  await blokkeerExtern(page);
  await page.goto('/over-ons/');
  for (const sel of ['.site-kop .knop--reserveer', '.actiebalk__reserveer']) {
    await expect(page.locator(sel)).toHaveAttribute('data-reserveer', '');
  }
});

test('De Kluis, de zaal en groepen: de vaste knoppen gaan naar het aanvraagformulier, niet naar een tafel', async ({ page }) => {
  await blokkeerExtern(page);
  for (const [pad, tekst] of [['/de-kluis/', 'De Kluis aanvragen'], ['/de-zaal/', 'De zaal aanvragen'], ['/groepen/', 'Een plek aanvragen']]) {
    await page.goto(pad);
    for (const sel of ['.site-kop .knop--reserveer', '.actiebalk__reserveer']) {
      const knop = page.locator(sel);
      await expect(knop, `${pad} ${sel}`).toHaveText('Aanvragen');
      await expect(knop, `${pad} ${sel}`).toHaveAttribute('aria-label', tekst);
      await expect(knop, `${pad} ${sel}`).toHaveAttribute('href', '#aanvragen');
      await expect(knop, `${pad} ${sel}`).not.toHaveAttribute('data-reserveer', /.*/);
    }
    await expect(page.locator('#aanvragen')).toHaveCount(1);
  }
});

test('Gondelpagina met ‘minder beweging’: alleen de foto, niets van de video geladen', async ({ page }) => {
  await blokkeerExtern(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const videoVerzoeken = [];
  page.on('request', (r) => { if (r.url().includes('/assets/video/')) videoVerzoeken.push(r.url()); });
  await page.goto('/arrangementen/alpine-gondel-dining/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  const video = page.locator('[data-held-video] video');
  // Bronnen staan in data-src: zonder start door het script heeft de video geen bron en haalt hij niets op
  expect(await video.evaluate((v) => ({ bron: v.currentSrc, data: v.readyState, gepauzeerd: v.paused })))
    .toEqual({ bron: '', data: 0, gepauzeerd: true });
  expect(videoVerzoeken).toEqual([]);
  await expect(page.locator('[data-held-video]')).not.toHaveClass(/speelt/);
  await expect(page.locator('[data-held-video] img')).toBeVisible();
});

test("Beermonday-video's: niets laden vóór een klik, daarna de eigen speler met bediening", async ({ page }) => {
  // Alleen de bediening; afspelen zelf kan de Playwright-Chromium niet (geen H.264)
  await blokkeerExtern(page);
  const fouten = volgFouten(page);
  const mp4 = [];
  page.on('request', (r) => { if (r.url().endsWith('.mp4')) mp4.push(r.url()); });
  await page.goto('/agenda/beermonday/');
  const tegels = page.locator('a[data-video]');
  await expect(tegels).toHaveCount(4);
  await page.waitForLoadState('networkidle');
  expect(mp4).toHaveLength(0);

  await tegels.first().click();
  const speler = page.locator('.speler').first();
  await expect(speler).toBeVisible();
  await expect(speler).toHaveAttribute('aria-label', /^Video: Frontaal/);
  await expect(speler.locator('video')).not.toHaveAttribute('controls');
  await expect(speler.locator('[data-actie="afspelen"]')).toBeFocused();
  for (const label of ['Positie in de video', 'Geluid uitzetten', 'Volledig scherm']) await expect(speler.getByLabel(label)).toBeVisible();
  // Na de klik krijgt de video zijn bron. (WebKit meldt het ophalen van media niet als request, dus kijk naar de video zelf.)
  await expect.poll(() => speler.locator('video').evaluate((v) => v.currentSrc)).toMatch(/\.mp4$/);
  await page.keyboard.press('m');
  await expect(speler.getByRole('button', { name: 'Geluid aanzetten' })).toBeVisible();
  expect(fouten.filter((f) => !f.includes('Failed to load resource'))).toEqual([]);
});