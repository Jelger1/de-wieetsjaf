// Beheer (/beheer/): inloggen, rondleiding, agenda toevoegen/bewerken/verwijderen, conflicten, team en de link uit een mail.
// Supabase wordt hier nagebootst (page.route): de tests raken nooit de echte database, sturen geen mail en publiceren niets.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { volgFouten, blokkeerExtern, keuzeGemaakt } from './helpers.mjs';

import { nepSupabase, WACHTWOORD } from './beheer-nep.mjs';

// De cookiemelding is al beantwoord, zodat hij de pagina niet afdekt.
test.use({ storageState: keuzeGemaakt() });

async function inloggen(page) {
  await page.goto('/beheer/');
  await page.getByLabel('E-mailadres').fill('test@voorbeeld.nl');
  await page.getByLabel('Wachtwoord', { exact: true }).fill(WACHTWOORD);
  await page.getByRole('button', { name: 'Inloggen' }).click();
  await expect(page.getByRole('navigation', { name: 'Beheer' })).toBeVisible();
}

test.describe('beheer', () => {
  test('inloggen: fout wachtwoord geeft een duidelijke melding, daarna het overzicht', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    await nepSupabase(page);
    await page.goto('/beheer/');
    await expect(page.getByRole('heading', { name: 'Inloggen' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    await page.getByLabel('E-mailadres').fill('test@voorbeeld.nl');
    await page.getByLabel('Wachtwoord', { exact: true }).fill('fout');
    await page.getByRole('button', { name: 'Toon' }).click();
    await expect(page.getByLabel('Wachtwoord', { exact: true })).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Inloggen' }).click();
    await expect(page.getByRole('alert')).toHaveText('Dit e-mailadres of wachtwoord klopt niet.');
    await page.getByLabel('Wachtwoord', { exact: true }).fill(WACHTWOORD);
    await page.getByRole('button', { name: 'Inloggen' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Test');
    await expect(page.getByRole('link', { name: /Nieuw evenement/ })).toBeVisible();
    await expect(page.locator('.tegel').nth(1)).toContainText('1');
    // Uitleg-knopje (?) klapt open en dicht
    const knop = page.getByRole('button', { name: 'Uitleg over laatste wijzigingen' });
    await knop.click();
    await expect(page.getByText('Alles wat iemand in het beheer verandert')).toBeVisible();
    await knop.click();
    await expect(page.getByText('Alles wat iemand in het beheer verandert')).toBeHidden();
    // De 400 van het foute wachtwoord logt de browser zelf; verder geen fouten
    expect(fouten.filter((f) => !f.includes('Failed to load resource'))).toEqual([]);
  });

  test('wachtwoord vergeten: altijd hetzelfde, vriendelijke antwoord', async ({ page }) => {
    await blokkeerExtern(page);
    const db = await nepSupabase(page);
    await page.goto('/beheer/');
    await page.getByRole('link', { name: 'Wachtwoord vergeten of nog geen wachtwoord?' }).click();
    await page.getByLabel('E-mailadres').fill('geen-adres');
    await page.getByRole('button', { name: 'Stuur me de mail' }).click();
    await expect(page.getByRole('alert')).toHaveText('Vul een geldig e-mailadres in.');
    await page.getByLabel('E-mailadres').fill('iemand@voorbeeld.nl');
    await page.getByRole('button', { name: 'Stuur me de mail' }).click();
    await expect(page.getByRole('heading', { name: 'Kijk in je mail' })).toBeVisible();
    expect(db.verzoeken.find((v) => v.pad === '/functions/v1/beheer')?.body).toEqual({ actie: 'wachtwoord-vergeten', email: 'iemand@voorbeeld.nl' });
  });

  test('link uit de uitnodiging: wachtwoord kiezen, daarna de rondleiding', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page, { onboardingKlaar: false, naam: '' });
    await page.goto('/beheer/#/link?token_hash=goede-code&type=invite&email=test%40voorbeeld.nl');
    await expect(page.getByRole('heading', { name: 'Welkom!' })).toBeVisible();
    // Nog niets ingewisseld vóór de klik (virusscanners openen links automatisch)
    expect(db.verzoeken.some((v) => v.pad.startsWith('/auth/v1/verify'))).toBe(false);
    await page.getByLabel('Nieuw wachtwoord').fill('kort');
    await page.getByRole('button', { name: 'Wachtwoord opslaan' }).click();
    await expect(page.getByRole('alert')).toContainText('minstens 10 tekens');
    await page.getByLabel('Nieuw wachtwoord').fill('bier-op-de-markt');
    await page.getByLabel('Herhaal je wachtwoord').fill('bier-op-de-mark');
    await page.getByRole('button', { name: 'Wachtwoord opslaan' }).click();
    await expect(page.getByRole('alert')).toContainText('niet hetzelfde');
    await page.getByLabel('Herhaal je wachtwoord').fill('bier-op-de-markt');
    await page.getByRole('button', { name: 'Wachtwoord opslaan' }).click();
    // Rondleiding met naam
    const rl = page.getByRole('dialog', { name: 'Rondleiding' });
    await expect(rl).toBeVisible();
    await expect(page).toHaveURL(/\/beheer\/$/);
    await rl.getByLabel('Hoe heet je?').fill('Lisa de Vries');
    for (let i = 0; i < 3; i++) await rl.getByRole('button', { name: 'Volgende' }).click();
    await rl.getByRole('button', { name: 'Aan de slag' }).click();
    await expect(rl).toBeHidden();
    await expect(page.locator('.kop__naam')).toHaveText('Lisa de Vries');
    await expect.poll(() => db.beheerders[0].onboarding_klaar).toBe(true);
    expect(db.beheerders[0].naam).toBe('Lisa de Vries');
    expect(db.verzoeken.some((v) => v.methode === 'PUT' && v.pad.startsWith('/auth/v1/user') && v.body.password === 'bier-op-de-markt')).toBe(true);
    expect(fouten).toEqual([]);
  });

  test('verlopen link: duidelijke melding met de weg naar een nieuwe link', async ({ page }) => {
    await blokkeerExtern(page);
    await nepSupabase(page);
    await page.goto('/beheer/#/link?token_hash=oude-code&type=recovery&email=test%40voorbeeld.nl');
    await page.getByLabel('Nieuw wachtwoord').fill('bier-op-de-markt');
    await page.getByLabel('Herhaal je wachtwoord').fill('bier-op-de-markt');
    await page.getByRole('button', { name: 'Wachtwoord opslaan' }).click();
    await expect(page.getByRole('alert')).toContainText('verlopen of al gebruikt');
    await page.getByRole('alert').getByRole('link', { name: 'Vraag een nieuwe link aan' }).click();
    await expect(page.getByRole('heading', { name: 'Wachtwoord kiezen' })).toBeVisible();
  });

  test('nieuw evenement: controle, voorbeeld en opslaan als concept', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    await inloggen(page);
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Agenda' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Wine in Bloom' })).toBeVisible();
    await page.getByRole('link', { name: /Nieuw evenement/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Nieuw evenement' })).toBeVisible();

    // Leeg opslaan: duidelijke meldingen bij de velden
    await page.getByRole('button', { name: 'Opslaan en op de site zetten' }).click();
    await expect(page.getByText('Vul een titel in.')).toBeVisible();
    await expect(page.getByText('Kies een datum.')).toBeVisible();
    await expect(page.getByLabel('Titel', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Titel', { exact: true })).toBeFocused();

    await page.getByLabel('Titel', { exact: true }).fill('Kerstborrel');
    await page.getByLabel('Datum', { exact: true }).fill('2027-12-23');
    await page.getByLabel(/^Begintijd/).fill('19:30');
    await page.getByLabel(/Korte tekst/).fill('Glühwein, bier van de tap en hapjes bij de kachel.');
    await page.getByLabel(/^Prijs/).fill('Gratis');
    await page.getByRole('radio', { name: /Gewoon binnenlopen/ }).check();
    await expect(page.getByLabel(/Guestplan-code/)).toBeHidden();
    // Voorbeeld en datumregel werken mee
    await expect(page.locator('[data-datumregel]')).toHaveText('Donderdag 23 december 2027, aanvang 19.30 uur');
    await expect(page.locator('.vb__titel')).toHaveText('Kerstborrel');
    await expect(page.locator('.vb__meta')).toContainText('Gratis');
    // Foto uit de bibliotheek
    await page.getByRole('button', { name: 'Foto kiezen' }).click();
    const venster = page.getByRole('dialog');
    await venster.getByPlaceholder(/Zoek/).fill('neon');
    await venster.locator('[data-foto="interieur-neon"]').click();
    await expect(venster).toBeHidden();
    await expect(page.locator('[data-foto-tekst]')).toContainText('neonletters');
    // Concept
    await page.locator('.opslaanbalk').getByRole('checkbox').uncheck();
    await page.getByRole('button', { name: 'Opslaan als concept' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible();
    await expect(page.getByText('Opgeslagen als concept')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Concepten/ })).toBeVisible();
    const nieuw = db.items.find((r) => r.data.titel === 'Kerstborrel');
    expect(nieuw.id).toBe('kerstborrel-2027');
    expect(nieuw.op_site).toBe(false);
    expect(nieuw.data).toMatchObject({ start: '2027-12-23T19:30', gratis: true, prijsWaarde: 0, afbeelding: 'interieur-neon', reserveren: { verplicht: false } });
    expect(Object.keys(nieuw.data).some((k) => k.startsWith('_'))).toBe(false);
    expect(fouten).toEqual([]);
  });

  test('bewerken: niet-opgeslagen wijzigingen, conflict met een collega, verwijderen en ongedaan maken', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    await inloggen(page);
    await page.goto('/beheer/#/agenda/wine-in-bloom-2027');
    await expect(page.getByLabel('Titel', { exact: true })).toHaveValue('Wine in Bloom');
    await page.getByLabel('Titel', { exact: true }).fill('Wine in Bloom 2027');
    // Weg zonder opslaan → vangnet
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Overzicht' }).click();
    await expect(page.getByRole('heading', { name: 'Niet opgeslagen' })).toBeVisible();
    await page.getByRole('button', { name: 'Blijven' }).click();
    await expect(page.getByLabel('Titel', { exact: true })).toHaveValue('Wine in Bloom 2027');
    await expect(page).toHaveURL(/#\/agenda\/wine-in-bloom-2027$/);
    // Intussen past een collega het ook aan
    db.items[0].bijgewerkt_op = '2026-12-16T09:00:00.000001+00:00';
    db.items[0].bijgewerkt_naam = 'Collega';
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Iemand anders was ook bezig' })).toBeVisible();
    await page.getByRole('button', { name: 'Mijn versie bewaren' }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Wine in Bloom 2027’/)).toBeVisible();
    expect(db.items[0].data.titel).toBe('Wine in Bloom 2027');
    expect(db.items[0].id).toBe('wine-in-bloom-2027'); // adres blijft hetzelfde
    await expect(page.locator('.label--bezig')).toHaveText('Onderweg naar de site');
    await expect(page.locator('[data-status]')).toContainText('1 wijziging onderweg naar de site');
    // Verwijderen en ongedaan maken
    await page.getByRole('button', { name: 'Verwijderen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Verwijderen' }).click();
    await expect(page.getByText('is verwijderd')).toBeVisible();
    expect(db.items.filter((r) => r.soort === 'agenda')).toHaveLength(0);
    await page.getByRole('button', { name: 'Ongedaan maken' }).click();
    await expect(page.getByText('staat er weer')).toBeVisible();
    expect(db.items.filter((r) => r.soort === 'agenda')).toHaveLength(1);
    await expect(page.getByRole('link', { name: 'Wine in Bloom 2027' })).toBeVisible();
    expect(fouten).toEqual([]);
  });

  test('team: uitnodigen met controle, rol en toegang alleen voor eigenaren', async ({ page }) => {
    await blokkeerExtern(page);
    const db = await nepSupabase(page);
    await inloggen(page);
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Team' }).click();
    await expect(page.getByText('collega@voorbeeld.nl')).toBeVisible();
    await page.getByLabel('E-mailadres').fill('collega@voorbeeld.nl');
    await page.getByLabel('Naam', { exact: true }).fill('Dubbel');
    await page.getByRole('button', { name: 'Stuur uitnodiging' }).click();
    await expect(page.getByText('staat al in het team')).toBeVisible();
    await page.getByLabel('E-mailadres').fill('nieuw@voorbeeld.nl');
    await page.getByLabel('Naam', { exact: true }).fill('Nieuwe Collega');
    await page.getByRole('button', { name: 'Stuur uitnodiging' }).click();
    await expect(page.getByText('Uitnodiging verstuurd naar nieuw@voorbeeld.nl')).toBeVisible();
    expect(db.verzoeken.find((v) => v.body?.actie === 'uitnodigen').body).toEqual({ actie: 'uitnodigen', naam: 'Nieuwe Collega', email: 'nieuw@voorbeeld.nl', rol: 'redacteur' });
    // Eigen rij heeft geen knoppen; die van de collega wel
    await expect(page.getByRole('button', { name: 'Toegang intrekken' })).toHaveCount(1);
    await page.getByRole('button', { name: 'Toegang intrekken' }).click();
    await expect(page.getByRole('dialog')).toContainText('kan daarna niet meer inloggen');
    await page.getByRole('dialog').getByRole('button', { name: 'Toegang intrekken' }).click();
    await expect.poll(() => db.verzoeken.find((v) => v.body?.actie === 'toegang-intrekken')?.body.user_id).toBe('00000000-0000-4000-8000-000000000002');
  });

  test('toegankelijkheid (axe) van inloggen, overzicht en formulier', async ({ page }, info) => {
    test.skip(!/chromium/.test(info.project.name), 'axe alleen in Chromium');
    await blokkeerExtern(page);
    await nepSupabase(page);
    const controleer = async () => {
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const s = axe.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      expect(s, s.join('\n')).toEqual([]);
    };
    await page.goto('/beheer/');
    await expect(page.getByRole('heading', { name: 'Inloggen' })).toBeVisible();
    await controleer();
    await inloggen(page);
    await controleer();
    await page.goto('/beheer/#/agenda/nieuw');
    await expect(page.getByLabel('Titel', { exact: true })).toBeVisible();
    await controleer();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
  });

  test('voorbeeld staat altijd helemaal in beeld, ook op een laag scherm met een lange datumregel', async ({ page }, info) => {
    test.skip(info.project.name.startsWith('mobiel'), 'op een telefoon staat het voorbeeld onderaan en in een venster');
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    await nepSupabase(page);
    await page.setViewportSize({ width: 1280, height: 600 }); // bijv. een laptop met 150% schaal
    await inloggen(page);
    await page.goto('/beheer/#/agenda/wine-in-bloom-2027');
    await page.getByRole('button', { name: 'Zelf aanpassen' }).click();
    await page.locator('#datumTekst').fill('Donderdag 26 t/m zaterdag 28 november 2026, aanvang tussen 16.00 en 17.30 uur');
    await page.locator('#prijs').fill('€ 40,50 p.p. (3 gangen)');
    const inBeeld = () => page.evaluate(() => {
      const kaart = document.querySelector('.voorbeeld .vb').getBoundingClientRect();
      const kop = document.querySelector('.kop').getBoundingClientRect();
      const balk = document.querySelector('.opslaanbalk').getBoundingClientRect();
      return kaart.top >= kop.bottom && kaart.bottom <= balk.top;
    });
    for (const y of [0, 500, 99999]) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      expect(await inBeeld(), `gescrold tot ${y}`).toBe(true);
    }
    expect(fouten).toEqual([]);
  });

  test('geen geheime sleutels in de pagina of de scripts', async ({ request }) => {
    const html = await (await request.get('/beheer/')).text();
    const config = JSON.parse(html.match(/<script type="application\/json" id="beheer-config">([^<]+)<\/script>/)[1]);
    expect(config.publishableKey).toMatch(/^sb_publishable_/);
    const scripts = ['app', 'api', 'agenda', 'menu', 'tijden', 'soorten', 'team', 'schermen', 'inloggen', 'ui', 'staat'].map((n) => `/js/beheer/${n}.js`);
    for (const pad of ['/beheer/', ...scripts]) {
      const tekst = await (await request.get(pad)).text();
      expect(tekst, pad).not.toMatch(/sb_secret_|service_role|re_[A-Za-z0-9]{8,}_|sbp_[a-f0-9]{20,}/);
    }
  });
});
