// Alle pagina's: laden zonder fouten, SEO-basis, toegankelijkheid (axe), geen overflow, geen cookies.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { paginas, volgFouten, blokkeerExtern, keuzeGemaakt } from './helpers.mjs';
import { feestdagen } from '../../src/templates/componenten.mjs';
import { feestdagenIn } from '../../js/lib/tijden-regels.js';

const PADEN = paginas();

for (const pad of PADEN) {
  test(`pagina ${pad}`, async ({ page, context }, info) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const res = await page.goto(pad);
    expect(res.status()).toBe(200);

    // SEO-basis
    await expect(page.locator('h1')).toHaveCount(1);
    const titel = await page.title();
    expect(titel.length).toBeGreaterThan(10);
    expect(titel.length).toBeLessThanOrEqual(75);
    const desc = await page.locator('meta[name="description"]').getAttribute('content');
    expect(desc.length).toBeGreaterThan(50);
    expect(desc.length).toBeLessThanOrEqual(170);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${pad.replace(/\//g, '\\/')}$`));
    // Lokale omgeving mag nooit geïndexeerd worden
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    for (const blok of await page.locator('script[type="application/ld+json"]').allTextContents()) expect(() => JSON.parse(blok)).not.toThrow();

    // Afbeeldingen hebben alt-attribuut en laden
    const zonderAlt = await page.locator('img:not([alt])').count();
    expect(zonderAlt).toBe(0);

    // Geen horizontale overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // Toegankelijkheid (WCAG 2.2 AA-regels van axe-core)
    if (info.project.name === 'chromium' || info.project.name === 'mobiel-chromium') {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const samenvatting = axe.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      expect(samenvatting, samenvatting.join('\n')).toEqual([]);
    }

    // Privacy: de site zelf zet geen cookies en geen lokale opslag
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => localStorage.length)).toBe(0);

    expect(fouten.filter((f) => !f.includes('net::ERR_FAILED') && !f.includes('Failed to load resource')), fouten.join('\n')).toEqual([]);
  });
}

test('oude adressen uit Google: naar de pagina waar het over gaat, ook losse bijlagen onder een oud bericht', async ({ request }) => {
  for (const [van, naar] of [
    ['/direct-online-reserveren/', '/reserveren/'], ['/terras-reserveringen/', '/reserveren/'], ['/tijdelijk-nieuwe-locatie/', '/contact/'],
    ['/onze-kerst-bierboom/', '/bierkaart/'], ['/deconstructed-tiramisu-de-wieetsjaf/', '/menukaart/'], ['/maurits-i-sjtadsprins-va-kirchroa-2026/', '/prinsen/'],
    ['/menukaart/menukaart-2026-zomer-10/', '/menukaart/'], ['/menukaart/attachment/4/', '/menukaart/'], ['/verenigingen/logo-sjun-jek/', '/groepen/#verenigingen'],
    ['/gratis-parkeren-kerkrade-centrum/gratis-parkeren-kerkrade-centrum/', '/contact/#parkeren'], ['/zaal-mogelijkheden/foto/', '/de-zaal/'],
    ['/category/menukaart/page/2/', '/menukaart/'], ['/tag/cadeaubon/', '/cadeaukaart/'], ['/category/beermonday/', '/agenda/beermonday/'], ['/tag/kerkrade/', '/agenda/'],
  ]) {
    const r = await request.get(van, { maxRedirects: 0 });
    expect([r.status(), r.headers().location], van).toEqual([301, naar]);
  }
  // Een regel met een sterretje mag nooit een echte pagina wegsturen
  for (const pad of PADEN) expect((await request.get(pad, { maxRedirects: 0 })).status(), pad).toBe(200);
});

test('de zaal en De Kluis: te vinden als ruimte om te huren, met dezelfde aantallen op de pagina en in de gegevens voor Google', async ({ page }) => {
  await blokkeerExtern(page);
  const site = JSON.parse(fs.readFileSync('data/site.json', 'utf8'));
  for (const [pad, titel, personen] of [['/de-zaal/', /^Zaal huren in Kerkrade/, site.zaal.maxStaand], ['/de-kluis/', /^Vergaderlocatie in Kerkrade/, site.kluis.maxPersonen]]) {
    await page.goto(pad);
    await expect(page).toHaveTitle(titel);
    await expect(page.locator('h1')).toContainText('huren in Kerkrade');
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t)).find((j) => [j['@type']].flat().includes('EventVenue'));
    expect(ld.maximumAttendeeCapacity).toBe(personen);
    expect(ld.containedInPlace['@id']).toMatch(/\/#restaurant$/);
    await expect(page.locator('.paginakop .lead')).toContainText(`${personen} personen`);
  }
  await page.goto('/');
  const zaak = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t)).find((j) => j.containsPlace);
  expect(zaak.containsPlace.map((r) => new URL(r.url).pathname)).toEqual(['/de-zaal/', '/de-kluis/']);
  for (const [naam, pad] of [['een zaal huren', '/de-zaal/'], ['vergaderen in een oude bankkluis', '/de-kluis/']]) await expect(page.locator('.held').getByRole('link', { name: naam })).toHaveAttribute('href', pad);
});

test('homepage: alleen de foto die je bovenaan ziet wordt alvast opgehaald (telefoon: de barman, breed scherm: de bar)', async ({ page }) => {
  await blokkeerExtern(page);
  for (const [breedte, hoogte, foto] of [[390, 844, 'sanctus-tap'], [820, 1180, 'interieur-bar'], [1280, 800, 'interieur-bar']]) {
    await page.setViewportSize({ width: breedte, height: hoogte });
    await page.goto('/');
    const vooraf = await page.evaluate(() => [...document.querySelectorAll('link[rel="preload"][as="image"]')].filter((l) => !l.media || matchMedia(l.media).matches).map((l) => l.getAttribute('imagesrcset')));
    expect(vooraf, `${breedte} px`).toHaveLength(1);
    expect(vooraf[0]).toContain(`/${foto}-`);
    // Zelfde rij maten als bij de foto zelf, anders haalt de browser hem twee keer op
    expect(await page.locator(`.held source[type="image/avif"][srcset*="/${foto}-"]`).getAttribute('srcset')).toBe(vooraf[0]);
    await expect.poll(() => page.locator(`.held img[src*="/${foto}-"]`).evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
  }
});

test('404-pagina geeft status 404 met eigen opmaak', async ({ page }) => {
  const res = await page.goto('/deze-pagina-bestaat-niet/');
  expect(res.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText(/Deze pagina bestaat niet/i);
});

test('oude URL’s worden doorgestuurd (301)', async ({ request }) => {
  // Loopt het kerstmenu nog, dan gaat de oude link naar die pagina; is het voorbij, dan naar alle arrangementen
  const kerst = (await request.get('/arrangementen/kerstmenu-2026/', { maxRedirects: 0 })).status() === 200 ? '/arrangementen/kerstmenu-2026/' : '/arrangementen/';
  for (const [van, naar] of [['/wijnkaart/', '/drankenkaart/#wijn'], ['/have-you-tried-ube-latte-yet/', '/drankenkaart/#ube-latte'], ['/kerstmenu-2026/', kerst], ['/saldo-2/', '/cadeaukaart/'], ['/verenigingen/', '/groepen/#verenigingen'], ['/vacatures/', '/werken-bij/'], ['/voorwaarden/', '/voorwaarden/loyaltyprogramma/'], ['/cadeaubon/', '/cadeaukaart/']]) {
    const r = await request.get(van, { maxRedirects: 0 });
    expect(r.status(), van).toBe(301);
    expect(r.headers().location, van).toBe(naar);
  }
  // Afmeldlinks in mails van vóór deze site: naar de afmeldpagina, niet naar het aanmeldformulier
  expect((await request.get('/nieuwsbrief-afmelden/', { maxRedirects: 0 })).headers().location).toBe('/nieuwsbrief/afmelden/');
  // Een evenement zonder eigen pagina (voorbij of van de site): naar de agenda, en tijdelijk
  const oud = await request.get('/agenda/volkstoneel-menu-2026/', { maxRedirects: 0 });
  expect([oud.status(), oud.headers().location]).toEqual([302, '/agenda/']);
});

test('Chefsmenu: bij de menukaart en in het hoofdmenu, niet bij de arrangementen; voorbij? dan nergens', async ({ browser, request }) => {
  const page = await (await browser.newContext({ storageState: keuzeGemaakt() })).newPage();
  await blokkeerExtern(page);
  const chef = JSON.parse(fs.readFileSync('data/arrangementen.json', 'utf8')).items.find((a) => a.id === 'chefsmenu');
  const loopt = PADEN.includes('/menukaart/chefsmenu/');
  const oud = await request.get('/arrangementen/chefsmenu/', { maxRedirects: 0 });
  expect([oud.status(), oud.headers().location]).toEqual([302, loopt ? '/menukaart/chefsmenu/' : '/menukaart/']);
  await page.goto('/arrangementen/');
  await expect(page.locator('main')).not.toContainText(chef.titel);
  await page.goto('/menukaart/');
  await expect(page.locator('.chefvlak')).toHaveCount(loopt ? 1 : 0);
  await expect(page.locator('#hoofdnav .submenu__vlak')).toHaveCount(loopt ? 1 : 0);
  if (!loopt) return;
  // Zoeken op een gerecht ervan wijst de weg, maar nooit bij een allergie of met het vinkje Vegetarisch
  const wijst = page.locator('[data-menumelding="chef"]');
  for (const woord of ['chefsmenu', 'maandmenu', chef.menus[0].gangen[0][1]]) {
    await page.fill('[data-menuzoek]', woord);
    await expect(wijst, woord).toBeVisible();
    await expect(page.locator('[data-menuleeg]'), woord).toBeHidden();
  }
  for (const woord of ['burger', 'zonder vis', 'c', '']) {
    await page.fill('[data-menuzoek]', woord);
    await expect(wijst, woord).toBeHidden();
  }
  await page.locator('.chefvlak').getByRole('link').click();
  await expect(page).toHaveURL(/\/menukaart\/chefsmenu\/$/);
  for (const [, gerecht] of chef.menus[0].gangen) await expect(page.locator('.gangen')).toContainText(gerecht);
  await expect(page.locator('#hoofdnav [aria-current="page"]')).toHaveCount(1); // alleen het Chefsmenu, niet ook 'Eten'
});

test('alle interne links werken', async ({ page, request }) => {
  test.skip(test.info().project.name !== 'chromium', 'eenmaal is genoeg');
  const gezien = new Set();
  for (const pad of PADEN) {
    await page.goto(pad);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))) gezien.add(href.split('#')[0]);
  }
  for (const href of gezien) {
    const r = await request.get(href);
    expect(r.status(), href).toBeLessThan(400);
  }
});

test('antwoorden van de eigenaar (15-12-2026) staan op de juiste plekken', async ({ page, request }) => {
  test.skip(test.info().project.name !== 'chromium', 'eenmaal is genoeg');
  await page.goto('/');
  await expect(page.locator('.site-voet__onder')).toContainText(/Wieetsjaf B\.V\.\s+KvK 83533028\s+btw NL862906908B01/); // gescheiden door het puntje (.punt)
  await expect(page.locator('.site-voet a[href="/werken-bij/"]')).toHaveCount(0);
  await page.goto('/groepen/');
  await expect(page.locator('#kluis')).toContainText('Tot 25');
  await expect(page.locator('#kluis')).not.toContainText('30');

  await page.goto('/de-kluis/');
  const feiten = page.locator('.kluis .feiten');
  await expect(feiten).toContainText('Tot 25 personen');
  await expect(feiten).toContainText('€ 25 als je samen minder dan € 100');
  await expect(feiten).toContainText('wifi en airco');
  await expect(feiten).toContainText('Koffie met vlaai € 8,50 p.p., een lunchplank € 16,50 p.p.');

  await page.goto('/reserveren/');
  await expect(page.locator('.reserveren__actie')).toContainText('tot en met 9 personen');
  await expect(page.locator('main')).toContainText('Zonder reservering ben je ook welkom');
  await page.goto('/cadeaukaart/');
  await expect(page.locator('main')).toContainText('Een cadeaukaart koop je bij ons in de zaak');

  await page.goto('/walk-in-fridge/');
  await expect(page.locator('main')).toContainText('meenemen naar huis');

  await page.goto('/arrangementen/alpine-gondel-dining/');
  await expect(page.locator('main .feiten').first()).toContainText('tot 2 dagen van tevoren');

  // Geen vacature: de pagina zegt dat, staat niet in de sitemap en niet in het menu op Over ons
  await page.goto('/werken-bij/');
  await expect(page.locator('h1')).toHaveText(/Werken bij/);
  await expect(page.locator('main')).toContainText('geen vacatures');
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/werken-bij/');
  await page.goto('/over-ons/');
  await expect(page.locator('main a[href="/werken-bij/"]')).toHaveCount(0);
  await expect(page.locator('#wandelen a[href="/wandelen/"]')).toBeVisible();

  // Menu: Wandelen en de stadsprinsen staan onder Over ons, op de computer en op de telefoon
  await page.goto('/');
  for (const menu of ['#sub-overons', '#navpaneel']) for (const pad of ['/wandelen/', '/prinsen/']) await expect(page.locator(`${menu} a[href="${pad}"]`), `${menu} ${pad}`).toHaveCount(1);
  // Homepage: elke route in het wandelblok komt uit bij die route zelf
  await page.goto('/');
  const lijst = await page.locator('.wandellijst a').evaluateAll((l) => l.map((a) => [a.getAttribute('href'), a.querySelector('.wandellijst__naam').textContent]));
  expect(lijst).toHaveLength(4);
  for (const [href, naam] of lijst) {
    await page.goto(href);
    await expect(page.locator('h1'), href).toContainText(naam.split(' ')[0]);
  }
  await page.goto('/wandelen/');
  await expect(page.locator('.route')).toHaveCount(4);
  // Elke route heeft een eigen pagina en een pdf om te printen; de maker van de routes staat erbij
  await expect(page.locator('.route a[href^="/wandelen/"]')).toHaveCount(4);
  const pdfs = await page.locator('.route a[href^="/assets/wandelen/"]').evaluateAll((l) => l.map((a) => a.getAttribute('href')));
  expect(pdfs).toHaveLength(4);
  for (const pdf of pdfs) { const r = await request.get(pdf); expect(r.status(), pdf).toBe(200); expect((await r.body()).subarray(0, 5).toString(), pdf).toBe('%PDF-'); }
  await expect(page.locator('main a[href="https://www.wandelgidseuregio.nl/"]')).toHaveCount(1);
  await expect(page.locator('main .kader')).toContainText('Voordeel voor wandelaars');
  // Waar je begint en eindigt staat één keer bovenaan, niet bij elke route opnieuw
  await expect(page.locator('main').getByText('Je begint en eindigt bij Dé Wieëtsjaf op de Markt')).toHaveCount(1);
  // Kies een vertrektijd en de terugkomtijd loopt mee
  const terug = page.locator('.route__terug');
  await expect(terug.last()).toHaveText(/Vertrek om 13\.00\suur, terug rond 15\.25\suur/);
  await page.getByLabel('Hoe laat vertrek je?').selectOption('15:30');
  await expect(terug.first()).toHaveText(/Vertrek om 15\.30\suur, terug rond 16\.50\suur/);
  await expect(terug.last()).toHaveText(/Vertrek om 15\.30\suur, terug rond 17\.55\suur/);
  for (const oud of ['/wandelingen/', '/wandeltip/']) {
    await page.goto(oud);
    expect(new URL(page.url()).pathname, oud).toBe('/wandelen/');
  }
});

// Per breedte een eigen test: samen zijn het zo'n 175 pagina's, en zo lopen ze naast elkaar
for (const breedte of [320, 360, 390, 414, 768, 1024, 1440]) {
  test(`nergens een woord midden in het woord afgebroken op ${breedte} px (alle pagina’s)`, async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'eenmaal is genoeg; breedtes worden hier zelf gezet');
    test.setTimeout(120_000);
    await blokkeerExtern(page);
    const fouten = [];
    await page.setViewportSize({ width: breedte, height: 900 });
    for (const pad of [...PADEN, '/werken-bij/', '/404/']) {
      await page.goto(pad);
      await page.evaluate(() => document.fonts.ready);
      const gebroken = await page.evaluate(() => {
        const uit = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n; (n = walker.nextNode());) {
          const el = n.parentElement;
          if (!el || el.closest('script, style, noscript, template, [hidden], .sr-only')) continue;
          // Woorden = stukken tussen spaties, streepjes, zachte afbreekstreepjes en schuine strepen
          for (const m of n.textContent.matchAll(/[^\s\-\u00ad/]{2,}/g)) {
            // Lange webadressen en e-mailadressen mogen afbreken; die passen soms gewoon niet
            if (/@|\.(nl|com|be|de)\b|^https?:/i.test(m[0])) continue;
            const regelsVan = (van, tot) => {
              const r = document.createRange();
              r.setStart(n, van); r.setEnd(n, tot);
              return [...r.getClientRects()].filter((x) => x.width > 0.5).map((x) => Math.round(x.top));
            };
            if (new Set(regelsVan(m.index, m.index + m[0].length)).size < 2) continue;
            // Controle per letter: Chrome rekent het zichtbare streepje van een &shy; ervoor soms bij
            // het volgende woord. De laatste rechthoek van een letter is de letter zelf.
            const perLetter = new Set([...m[0]].map((_, i) => regelsVan(m.index + i, m.index + i + 1).at(-1)));
            if (perLetter.size > 1) uit.push(`<${el.tagName.toLowerCase()}> “${m[0]}”`);
          }
        }
        return uit;
      });
      for (const g of gebroken) fouten.push(`${pad} ${g}`);
    }
    expect(fouten, 'Afgebroken woorden; geef de kop meer ruimte of een &shy; op een logische plek').toEqual([]);
  });
}

// Het blok met de feestdagen is leeg als er niets aankomt. Daarom hier het echte blok met alle dagen die het beheer voorstelt.
test('feestdagen: elke dagnaam uit het beheer blijft heel, ook op een smalle telefoon', async ({ page }) => {
  test.skip(!['chromium', 'mobiel-webkit'].includes(test.info().project.name), 'Chrome en Safari zijn genoeg; breedtes worden hier zelf gezet');
  await blokkeerExtern(page);
  await page.goto('/contact/');
  const afwijkend = [...feestdagenIn(2027).map((f) => f.label), 'Nieuwjaarsreceptie'].map((label, i) => (
    { datum: `2027-03-${String(i + 1).padStart(2, '0')}`, label, zaak: ['17:00', `${20 + (i % 3)}:00`], toelichting: i % 2 ? 'Muziek vanaf 18.00 uur' : '' }));
  await page.evaluate((blok) => {
    document.querySelectorAll('.feestdagen').forEach((el) => el.remove());
    document.querySelector('main').insertAdjacentHTML('beforeend', blok);
    return document.fonts.ready.then(() => true);
  }, String(feestdagen({ tijden: { afwijkend }, vandaag: '2027-03-01' })));
  await expect(page.locator('.feestdag')).toHaveCount(afwijkend.length);
  const fouten = [];
  for (const breedte of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width: breedte, height: 900 });
    fouten.push(...await page.evaluate((b) => {
      const regels = (el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; };
      const uit = [...document.querySelectorAll('.feestdag__dag strong')].filter((el) => !el.textContent.includes(' ') && regels(el) > 1).map((el) => `${b}px ${el.textContent}`);
      if (document.documentElement.scrollWidth > innerWidth) uit.push(`${b}px schuift opzij`);
      return uit;
    }, breedte));
  }
  expect(fouten).toEqual([]);
});

test('officieel NIX18-logo staat in de voet, op de bierkaart, de drankenkaart en bij de walk-in fridge', async ({ page }) => {
  test.skip(test.info().project.name !== 'chromium', 'eenmaal is genoeg');
  const geladen = (img) => img.evaluate((el) => el.complete && el.naturalWidth > 0);
  // De slogan staat één keer, in de voet; bij het bier staat alleen nog de leeftijd
  for (const [pad, sel, variant, tekst] of [
    ['/', '.site-voet__nix img', 'nix18-wit.svg', 'Geniet, maar drink met mate.'],
    ['/bierkaart/', 'main .nix img', 'nix18-grijs.svg', 'geen alcohol aan jongeren onder de 18 jaar'],
    ['/drankenkaart/', 'main .nix img', 'nix18-grijs.svg', 'geen alcohol aan jongeren onder de 18 jaar'],
    ['/walk-in-fridge/', 'main .nix img', 'nix18-grijs.svg', 'geen alcohol aan jongeren onder de 18 jaar'],
  ]) {
    await page.goto(pad);
    const img = page.locator(sel);
    await expect(img).toHaveCount(1);
    await expect(img).toHaveAttribute('alt', 'NIX18');
    await expect(img).toHaveAttribute('src', `/assets/brand/${variant}`);
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => geladen(img)).toBe(true);
    await expect(img.locator('xpath=..')).toContainText(tekst);
  }
});

test('antwoorden van de eigenaar (28-12-2026): zaal, High Wine annuleren en punten sparen', async ({ browser }) => {
  // De cookiekeuze is al gemaakt: anders ligt de melding over de link die we aanklikken
  const context = await browser.newContext({ storageState: keuzeGemaakt() });
  const page = await context.newPage();
  await blokkeerExtern(page);
  await page.goto('/groepen/');
  await expect(page.locator('#zaal')).toContainText('Zittend tot 45');
  await page.goto('/high-wine/');
  await expect(page.locator('.highwine-data')).toContainText('Annuleer je tot 2 dagen van tevoren, dan krijg je je aanbetaling terug.');
  await page.goto('/reserveren/');
  await expect(page.locator('main')).toContainText('annuleer je gratis tot 2 dagen van tevoren');
  await page.goto('/cadeaukaart/#punten');
  const punten = page.locator('#punten');
  await expect(punten.getByRole('link', { name: 'Bekijk je punten' })).toHaveAttribute('href', 'https://dewieetsjaf.dishloyalty.com/nl-nl/member/login');
  await expect(punten.getByRole('link', { name: 'Word lid' })).toHaveAttribute('href', 'https://dewieetsjaf.dishloyalty.com/nl-nl/membership/register');
  await punten.getByRole('link', { name: 'voorwaarden' }).click();
  await expect(page).toHaveURL(/\/voorwaarden\/loyaltyprogramma\/$/);
  await expect(page.locator('main').getByRole('link', { name: /Log in bij/ })).toBeVisible();
  await context.close();
});

test('wandelroute volgen: je ziet waar je bent, bij welke stap, en wat er gebeurt als je verkeerd loopt', async ({ browser }) => {
  test.skip(!/chromium|mobiel-webkit/.test(test.info().project.name), 'Firefox geeft in de test geen plek door');
  const context = await browser.newContext({ storageState: keuzeGemaakt() });
  const page = await context.newPage();
  await blokkeerExtern(page);
  await page.goto('/wandelen/mijnroute/');
  // De pagina mag om je locatie vragen; de rest van de site niet
  expect((await page.request.get('/wandelen/mijnroute/')).headers()['permissions-policy']).toContain('geolocation=(self)');
  expect((await page.request.get('/')).headers()['permissions-policy']).toContain('geolocation=()');
  await expect(page.locator('[data-proefloop]')).toHaveCount(process.env.SITE_URL ? 0 : 1);
  const plek = await page.evaluate(() => {
    const k = JSON.parse(document.querySelector('[data-routegegevens]').textContent);
    const om = ([x, y]) => ({ longitude: (x + k.x0) / k.kx, latitude: (k.y0 - y) / k.ky });
    return { stap: om(k.route[k.stappen[9]]), naast: om([k.route[k.stappen[9]][0] + 5000, k.route[k.stappen[9]][1]]) };
  });
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ ...plek.stap, accuracy: 5 });
  await page.getByRole('button', { name: 'Waar ben ik?' }).click();
  const stand = page.locator('.routekaart__stand');
  await expect(stand).toHaveText('Je bent bij stap 10 van 30.');
  await expect(page.locator('[data-ik]')).toBeVisible();
  await expect(page.locator('.routestap[aria-current="step"]')).toHaveAttribute('id', 'stap-10');
  await context.setGeolocation({ ...plek.naast, accuracy: 5 });
  await expect(stand).toHaveText(/niet in de buurt van de route/);
  await page.getByRole('button', { name: 'Stop met volgen' }).click();
  await expect(page.locator('[data-ik]')).toBeHidden();
  await context.close();
});
