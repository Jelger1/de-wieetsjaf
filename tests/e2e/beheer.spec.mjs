// Beheer (/beheer/): inloggen, rondleiding, agenda toevoegen/bewerken/verwijderen, conflicten, team en de link uit een mail.
// Supabase wordt hier nagebootst (page.route): de tests raken nooit de echte database, sturen geen mail en publiceren niets.
import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { volgFouten, blokkeerExtern, keuzeGemaakt, overDagen } from './helpers.mjs';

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

  test('link met e-mailadres (uitlegmail): adres staat al ingevuld, één klik stuurt de wachtwoordmail', async ({ page }) => {
    await blokkeerExtern(page);
    const db = await nepSupabase(page);
    await page.goto('/beheer/#/vergeten?email=iemand%40voorbeeld.nl');
    await expect(page.getByRole('heading', { name: 'Wachtwoord kiezen' })).toBeVisible();
    await expect(page.getByLabel('E-mailadres')).toHaveValue('iemand@voorbeeld.nl');
    expect(db.verzoeken.some((v) => v.pad === '/functions/v1/beheer')).toBe(false); // pas na een klik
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
    const klok = Date.parse('2026-12-10T10:00:00+01:00');
    await page.clock.setFixedTime(klok);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page, { klok: () => klok });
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
    // Reserveren of binnenlopen staat niet vooraf aangevinkt: anders krijgt een vrije avond ongemerkt een reserveerknop
    await expect(page.getByRole('radiogroup', { name: 'Reserveren' }).getByRole('radio', { checked: true })).toHaveCount(0);
    await expect(page.getByText('Kies of gasten moeten reserveren of gewoon binnenlopen.')).toBeVisible();
    await expect(page.locator('.vb .knop')).toHaveCount(0);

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

  test('evenement: één dag uitverkocht in het voorbeeld, en een kopie met ‘Gewoon binnenlopen’ neemt de oude codes niet mee', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    db.items[0].data.reserveren = { verplicht: true, via: 'guestplan', guestplanService: 'abcdefg', diensten: [{ label: 'Reserveer zaterdagavond', service: 'hijklmn' }, { label: 'Reserveer zondagmiddag', service: 'opqrstu', uitverkocht: true }] };
    await inloggen(page);
    await page.goto('/beheer/#/agenda/wine-in-bloom-2027');
    await expect(page.locator('.formulier .vb .knop')).toHaveText(['Reserveer zaterdagavond']);
    await expect(page.locator('.formulier .vb')).toContainText('Zondagmiddag: uitverkocht');
    // Eigen knoppen gaan voor: de losse code erboven telt dan niet, dus die staat er ook niet
    const losseCode = page.locator('#guestplanService');
    await expect(losseCode).toBeHidden();
    for (const over of [1, 0]) {
      await page.getByRole('button', { name: 'Weg: deze reserveerknop' }).first().click();
      await expect(page.locator('[data-dienst]')).toHaveCount(over);
      await expect(page.getByRole('button', { name: '+ Reserveerknop toevoegen' })).toBeFocused(); // met het toetsenbord blijf je op je plek
    }
    await expect(losseCode).toBeVisible();
    // Toch een knop erbij: de losse code wordt de eerste knop. Het rood gaat weg zodra je iets invult of de knop weghaalt.
    const rijen = page.locator('[data-dienst]'), onderaan = page.getByText('De codes van de reserveerknoppen staan onderaan');
    const opslaan = page.getByRole('button', { name: 'Opslaan', exact: true });
    await expect(onderaan).toBeHidden();
    await page.getByRole('button', { name: '+ Reserveerknop toevoegen' }).click();
    await expect(rijen).toHaveCount(2);
    await expect(rijen.first().getByLabel('Guestplan-code')).toHaveValue('abcdefg');
    await expect(rijen.first().getByLabel('Tekst op de knop')).toBeFocused();
    await expect(losseCode).toBeHidden();
    await expect(onderaan).toBeVisible();
    await opslaan.click();
    await expect(page.getByText('Geef elke reserveerknop een tekst')).toBeVisible();
    await rijen.first().getByLabel('Tekst op de knop').fill('Reserveer zaterdag');
    await expect(page.getByText('Geef elke reserveerknop een tekst')).toBeHidden();
    await rijen.nth(1).getByLabel('Tekst op de knop').fill('Reserveer zondag');
    await opslaan.click();
    await expect(page.getByText('Elke reserveerknop heeft een Guestplan-code nodig')).toBeVisible();
    await rijen.nth(1).getByRole('button', { name: 'Weg: deze reserveerknop' }).click();
    await expect(page.getByText('Elke reserveerknop heeft een Guestplan-code nodig')).toBeHidden();
    // In de lijst zie je welke dag vol is, en bij de gondels welke keuze
    db.items.find((r) => r.id === 'alpine-gondel-dining').data.opties[0].uitverkocht = true;
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Agenda' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Weg zonder opslaan' }).click();
    await expect(page.locator('.item', { hasText: 'Wine in Bloom' }).locator('.label--uit')).toHaveText(['Zondagmiddag: uitverkocht']);
    await page.goto('/beheer/#/arrangementen');
    await expect(page.locator('.item .label--uit')).toHaveText(['Bites & Drinks: uitverkocht']);
    // Kopie: de keuze, de tijd en de codes staan er al, met de vraag om ze na te kijken
    await page.goto('/beheer/#/agenda');
    await page.locator('.item', { hasText: 'Wine in Bloom' }).getByRole('link', { name: 'Kopiëren' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Kopie van een evenement' })).toBeVisible();
    await expect(page.getByText('kijk of de tekst en de Guestplan-code nog kloppen')).toBeVisible();
    await expect(page.getByLabel('Datum', { exact: true })).toHaveValue('');
    await expect(page.getByLabel(/^Begintijd/)).toHaveValue('20:00');
    await expect(losseCode).toHaveValue('abcdefg');
    await expect(onderaan).toBeVisible();
    const knoppen = page.getByText('Meerdere reserveerknoppen').first(); // 'Meer opties' staat al open omdat hier iets is ingevuld
    await expect(knoppen).toBeVisible();
    // Twee losse dagen: de tijd van de eerste dag hoort niet in de datumregel. En bij het opslaan: het zijn nog de oude codes.
    await page.getByLabel('Datum', { exact: true }).fill(overDagen(130));
    await expect(page.locator('[data-datumregel]')).toContainText('aanvang 20.00 uur');
    await page.getByRole('checkbox', { name: /Duurt meer dan één dag/ }).check();
    await page.getByLabel('Laatste dag').fill(overDagen(131));
    await expect(page.locator('[data-datumregel]')).not.toContainText('aanvang');
    await page.getByRole('button', { name: 'Opslaan en op de site zetten' }).click();
    await expect(page.getByRole('dialog')).toContainText(/De Guestplan-codes hijklmn en opqrstu zijn van ‘Wine in Bloom’ \(\d+ \p{L}+ \d{4}\)\. Wie op de reserveerknop klikt, komt dus daar uit\./u);
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Nog aanpassen' })).toBeFocused(); // Enter zet zo niets verkeerds online
    await page.getByRole('dialog').getByRole('button', { name: 'Nog aanpassen' }).click();
    await page.getByRole('radio', { name: /Gewoon binnenlopen/ }).check();
    await expect(page.locator('#guestplanService')).toBeHidden();
    await expect(onderaan).toBeHidden();
    await expect(knoppen).toBeHidden();
    await expect(page.locator('.formulier .vb .knop')).toHaveCount(0);
    await page.getByLabel('Titel', { exact: true }).fill('Vrije inloop');
    await page.getByLabel('Datum', { exact: true }).fill(overDagen(130));
    await page.getByRole('button', { name: 'Opslaan en op de site zetten' }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Vrije inloop’/)).toBeVisible();
    const kopie = db.items.find((r) => r.data.titel === 'Vrije inloop').data;
    expect(kopie.reserveren.verplicht).toBe(false);
    expect(JSON.stringify(kopie.reserveren)).not.toMatch(/abcdefg|hijklmn|opqrstu/);
    expect(JSON.stringify(db.items[0].data.reserveren)).toContain('abcdefg'); // het oude evenement blijft zoals het was
    expect(fouten).toEqual([]);
  });

  // Een kopie bewaar je vaak eerst als concept, omdat de nieuwe code er nog niet is. De vraag komt dan pas als hij online gaat.
  test('evenement: een kopie die eerst als concept is bewaard, wordt nagekeken als hij op de site komt', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const klok = Date.parse('2027-06-10T10:00:00+02:00');
    await page.clock.setFixedTime(klok);
    const db = await nepSupabase(page, { klok: () => klok });
    db.items.find((r) => r.id === 'wine-in-bloom-2027').data = { titel: 'Kerst 2027', kort: 'Zes gangen, voor iedereen.', omschrijving: 'Schuif aan voor het kerstmenu 2027.', start: '2027-12-25T18:00', eind: '2027-12-26', link: '/arrangementen/kerstmenu-2027/', reserveren: { verplicht: true, via: 'guestplan', guestplanService: 'abcdefg' } };
    await inloggen(page);
    await page.goto('/beheer/#/agenda');
    await page.locator('.item', { hasText: 'Kerst 2027' }).getByRole('link', { name: 'Kopiëren' }).click();
    await page.getByLabel('Titel', { exact: true }).fill('Kerst 2028');
    await page.getByLabel('Datum', { exact: true }).fill('2028-12-25');
    await page.getByRole('checkbox', { name: /Op de site/ }).uncheck();
    const venster = page.getByRole('dialog');
    await page.getByRole('button', { name: 'Opslaan als concept' }).click();
    // Als concept: wel wat er nog in de tekst staat, nog niets over de code
    await expect(venster).toContainText(/In de tekst staat nog ‘2027’, bij: [^.]+\. Klopt dat nog\?/);
    await expect(venster).toContainText('De extra knop gaat nog naar een pagina van 2027: /arrangementen/kerstmenu-2027/');
    await expect(venster).not.toContainText('Guestplan-code');
    await venster.getByRole('button', { name: 'Toch opslaan' }).click();
    await expect(page.getByText('Opgeslagen als concept. Alleen het team ziet ‘Kerst 2028’.')).toBeVisible();
    // Het origineel was even van de site en gaat er weer op: de code is van hem, dus geen vraag over zijn eigen kopie
    db.items.find((r) => r.id === 'wine-in-bloom-2027').op_site = false;
    await page.goto('/beheer/#/agenda/wine-in-bloom-2027');
    await page.getByRole('checkbox', { name: /Op de site/ }).check();
    await page.getByRole('button', { name: 'Opslaan en op de site zetten' }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Kerst 2027’/)).toBeVisible();
    // Later op de site zetten: dan alles, ook al weet het beheer niet meer dat het een kopie was
    await page.locator('.item', { hasText: 'Kerst 2028' }).getByRole('link', { name: 'Bewerken' }).click();
    await page.getByRole('checkbox', { name: /Op de site/ }).check();
    const online = page.getByRole('button', { name: 'Opslaan en op de site zetten' });
    await online.click();
    await expect(venster).toContainText('In de tekst staat nog ‘2027’');
    await expect(venster).toContainText('De Guestplan-code abcdefg is van ‘Kerst 2027’ (25 december 2027). Wie op de reserveerknop klikt, komt dus daar uit.');
    await venster.getByRole('button', { name: 'Nog aanpassen' }).click();
    // Alles bijgewerkt: dan is er niets meer te vragen
    await page.getByLabel('Uitgebreide tekst').fill('Schuif aan voor het kerstmenu 2028 op maandag 25 december.');
    await page.locator('#link').fill('');
    await page.locator('#guestplanService').fill('nieuwe1');
    await online.click();
    await expect(page.getByText(/Opgeslagen\. ‘Kerst 2028’/)).toBeVisible();
    expect(db.items.find((r) => r.data.titel === 'Kerst 2028')).toMatchObject({ op_site: true, data: { reserveren: { guestplanService: 'nieuwe1' } } });
    expect(fouten).toEqual([]);
  });

  test('evenement: meer dan één dag zonder laatste dag, en terug in de browser terwijl de vraag openstaat', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    const aantal = db.items.length;
    await inloggen(page);
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Agenda' }).click();
    await page.getByRole('link', { name: 'Kopiëren' }).first().click();
    await page.getByLabel('Titel', { exact: true }).fill('Vraag open');
    await page.getByLabel('Datum', { exact: true }).fill(overDagen(-30));
    const opslaan = page.getByRole('button', { name: 'Opslaan en op de site zetten' }), venster = page.getByRole('dialog');
    // De laatste dag vergeten: niet stilletjes als één dag bewaren
    await page.getByRole('checkbox', { name: 'Duurt meer dan één dag' }).check();
    await page.getByLabel('Laatste dag').fill('');
    await opslaan.click();
    await expect(page.getByText('Vul de laatste dag in, of zet ‘Duurt meer dan één dag’ uit.')).toBeVisible();
    await expect(venster).toHaveCount(0);
    await page.getByRole('checkbox', { name: 'Duurt meer dan één dag' }).uncheck();
    // Terug terwijl 'Even checken' openstaat: dat venster gaat dicht, er blijft één vraag over
    for (const antwoord of ['Blijven', 'Weg zonder opslaan']) {
      await opslaan.click();
      await expect(venster).toContainText('Deze datum is al voorbij.');
      await page.goBack();
      await expect(venster).toHaveCount(1);
      await expect(venster).toContainText('Niet opgeslagen');
      await venster.getByRole('button', { name: antwoord }).click();
      await expect(venster).toHaveCount(0);
      if (antwoord === 'Blijven') await expect(page.getByLabel('Titel', { exact: true })).toHaveValue('Vraag open');
    }
    await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible();
    // En daarna doet het menu het gewoon
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Menukaart' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Menukaart' })).toBeVisible();
    expect(db.items).toHaveLength(aantal);
    expect(fouten).toEqual([]);
  });

  test('eigen foto uploaden: je ziet meteen welke foto het is, en daarna staat hij bij het evenement', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    await inloggen(page);
    await page.goto('/beheer/#/agenda');
    await page.getByRole('link', { name: 'Kopiëren' }).first().click();
    await page.getByLabel('Titel', { exact: true }).fill('Eigen foto');
    await page.locator('[data-foto-kies]').click();
    const venster = page.getByRole('dialog');
    await venster.getByRole('tab', { name: 'Eigen foto uploaden' }).click();
    // Een kleine groene foto, in de browser gemaakt. Zonder type: sommige telefoons geven dat niet mee.
    const foto = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); [c.width, c.height] = [600, 400]; const g = c.getContext('2d'); g.fillStyle = '#176b3a'; g.fillRect(0, 0, 600, 400); return c.toDataURL('image/jpeg').split(',')[1]; }), 'base64');
    await venster.locator('[data-bestand]').setInputFiles({ name: 'Terras in de zon.JPG', mimeType: '', buffer: foto });
    await expect(venster.getByText('Terras in de zon.JPG')).toBeVisible();
    // Het voorbeeld is echt te zien en wordt niet tegengehouden door de beveiligingsregels van de site
    await expect.poll(() => venster.locator('[data-upload-voorbeeld]').evaluate((el) => new Promise((klaar) => {
      const img = new Image();
      img.onload = () => klaar(`${img.naturalWidth}x${img.naturalHeight}`);
      img.onerror = () => klaar('niet te zien');
      img.src = getComputedStyle(el).backgroundImage.slice(5, -2);
    }))).toBe('600x400');
    await venster.getByRole('button', { name: 'Foto gebruiken' }).click();
    await expect(venster.getByText('Beschrijf kort wat er op de foto staat.')).toBeVisible();
    await venster.getByLabel(/^Wat staat er op de foto/).fill('Het terras in de zon');
    // Per ongeluk terug: na 'Blijven' ga je gewoon verder met dezelfde foto en beschrijving
    await page.goBack();
    await expect(venster).toHaveCount(2);
    await page.getByRole('button', { name: 'Blijven' }).click();
    await expect(venster).toHaveCount(1);
    await expect(venster.getByLabel(/^Wat staat er op de foto/)).toHaveValue('Het terras in de zon');
    await venster.getByRole('button', { name: 'Foto gebruiken' }).click();
    await expect(venster).toHaveCount(0);
    expect(db.verzoeken.some((v) => v.pad.startsWith('/storage/v1/object/site-beelden/agenda/eigen-foto'))).toBe(true);
    // Ga je echt weg, dan blijft het fotovenster niet over het volgende scherm hangen
    await page.locator('[data-foto-kies]').click();
    await expect(venster).toHaveCount(1);
    await page.goBack();
    await page.getByRole('button', { name: 'Weg zonder opslaan' }).click();
    await expect(venster).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible();
    expect(fouten.filter((f) => !f.includes('Failed to load resource'))).toEqual([]); // de geüploade foto zelf bestaat hier niet echt
  });

  // Op een kleine telefoon komt 'Toch opslaan' precies te staan waar je net op Opslaan tikte
  test('telefoon: dubbel tikken op Opslaan slaat de vraag niet over', async ({ page }) => {
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 360, height: 640 });
    const db = await nepSupabase(page);
    const aantal = db.items.length;
    await inloggen(page);
    await page.goto('/beheer/#/agenda');
    await page.getByRole('link', { name: 'Kopiëren' }).first().click();
    await page.getByLabel('Titel', { exact: true }).fill('Dubbele tik');
    await page.getByLabel('Datum', { exact: true }).fill(overDagen(-30));
    await expect(page.getByRole('button', { name: 'Opslaan en op de site zetten' })).toBeInViewport();
    // Eerste tik op Opslaan, en meteen een tweede op de plek waar de knop van het venster verschijnt
    for (const waarde of ['ja', 'nee']) {
      const geraakt = await page.evaluate((w) => {
        if (!document.querySelector('dialog.venster')) document.querySelector('[data-opslaan]').click();
        const { x, y, width, height } = document.querySelector(`dialog.venster [value="${w}"]`).getBoundingClientRect();
        const el = document.elementFromPoint(x + width / 2, y + height / 2);
        el.click();
        return el.closest('button')?.value ?? 'geen knop';
      }, waarde);
      expect(geraakt).toBe('geen knop');
    }
    const venster = page.getByRole('dialog');
    await expect(venster).toContainText('Deze datum is al voorbij.');
    expect(db.items).toHaveLength(aantal);
    // Een halve tel later doet de knop het gewoon
    await venster.getByRole('button', { name: 'Toch opslaan' }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Dubbele tik’/)).toBeVisible();
    expect(db.items).toHaveLength(aantal + 1);
  });

  // Op een telefoon werd de pagina na het opslaan breder dan het scherm, en zakte de knop Opslaan onder de rand
  test('telefoon: met een wijziging onderweg past alles in beeld, ook Opslaan en het hele menu', async ({ page }) => {
    await blokkeerExtern(page);
    await page.setViewportSize({ width: 360, height: 640 });
    await nepSupabase(page);
    await inloggen(page);
    await page.goto('/beheer/#/agenda/wine-in-bloom-2027');
    await page.getByLabel('Titel', { exact: true }).fill('Wine in Bloom!');
    const opslaan = page.getByRole('button', { name: 'Opslaan', exact: true });
    await opslaan.click();
    await expect(page.locator('[data-status]')).toContainText('1 wijziging onderweg naar de site');
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 640 });
      for (const pad of ['agenda/wine-in-bloom-2027', 'menukaart/voorgerechten/0', 'openingstijden']) {
        await page.goto(`/beheer/#/${pad}`);
        await expect(opslaan, `${pad} op ${width}`).toBeInViewport({ ratio: 1 });
        await expect(page.locator('[data-status]')).toBeInViewport({ ratio: 1 });
        for (const link of await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link').all()) await expect(link).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${pad} op ${width}`).toBe(0);
      }
    }
  });

  // Niets ligt eroverheen: niet de kop, niet de balk met Opslaan en niet de melding
  const vrijInBeeld = (tekst) => expect.poll(() => tekst.evaluate((el) => {
    const v = el.getBoundingClientRect();
    return [v.top + 3, v.bottom - 3].every((y) => el.contains(document.elementFromPoint(v.left + 8, y)));
  })).toBe(true);

  // De rode tekst viel achter de knop Opslaan en bleef staan nadat het vak was ingevuld
  test('telefoon: wat er nog mist staat in beeld, het bovenste eerst, en het rood gaat weg zodra je het invult', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    await page.setViewportSize({ width: 360, height: 640 });
    await nepSupabase(page);
    await inloggen(page);
    await page.goto('/beheer/#/agenda/nieuw');
    const opslaan = page.getByRole('button', { name: 'Opslaan en op de site zetten' });
    const melding = page.locator('#meldingen [data-mist]');
    await page.getByLabel('Titel', { exact: true }).fill('Proefavond');
    await opslaan.click();
    await expect(page.getByLabel(/^Korte tekst/)).toBeFocused();
    await vrijInBeeld(page.locator('[data-fout-voor="kort"]'));
    await page.getByLabel(/^Korte tekst/).fill('Zes bieren met kleine hapjes.');
    await expect(page.locator('[data-fout-voor="kort"]')).toBeHidden();
    await expect(page.getByLabel(/^Korte tekst/)).not.toHaveAttribute('aria-invalid', 'true');
    await expect(melding).toHaveCount(0);
    await page.getByLabel('Datum', { exact: true }).fill(overDagen(40));
    await opslaan.click();
    const keuze = page.getByText('Kies of gasten moeten reserveren of gewoon binnenlopen.');
    await expect(melding).toHaveCount(1);
    await vrijInBeeld(keuze);
    await page.getByRole('radio', { name: /Gewoon binnenlopen/ }).check();
    await expect(keuze).toBeHidden();
    await expect(page.locator('[aria-invalid]')).toHaveCount(0);
    await expect(melding).toHaveCount(0);
    // Een fout in een dichtgeklapt blok: dat blok gaat open
    const meer = page.locator('details.blok');
    await meer.locator('summary').click();
    await page.getByLabel(/^Extra knop naar een pagina/).fill('kerstmenu');
    await meer.locator('summary').click();
    await expect(meer).not.toHaveAttribute('open');
    await opslaan.click();
    await expect(meer).toHaveAttribute('open');
    await vrijInBeeld(page.locator('[data-fout-voor="link"]'));
    // Het voorbeeld begint bij de kop, ook als het langer is dan het scherm
    await page.goto('/beheer/#/arrangementen/alpine-gondel-dining');
    await page.getByRole('button', { name: 'Weg zonder opslaan' }).click();
    await page.getByRole('button', { name: 'Voorbeeld', exact: true }).click();
    const venster = page.getByRole('dialog');
    await expect(venster.getByRole('heading', { name: 'Voorbeeld' })).toBeInViewport({ ratio: 1 });
    expect(await venster.evaluate((d) => [d.scrollTop, d.scrollHeight > d.clientHeight])).toEqual([0, true]);
    expect(fouten).toEqual([]);
  });

  test('kleine telefoon: bij openingstijden en lange teksten staat de rode zin in beeld, en een nieuwe dag ook', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    await page.setViewportSize({ width: 375, height: 553 });
    await nepSupabase(page);
    await inloggen(page);
    await page.goto('/beheer/#/agenda/wine-in-bloom-2027');
    const opslaan = page.getByRole('button', { name: 'Opslaan', exact: true });
    // Het tekstvak groeit mee en is hier veel hoger dan het scherm
    await page.locator('#omschrijving').fill('Een lange tekst over wijn en gerechten. '.repeat(52));
    await opslaan.click();
    await vrijInBeeld(page.locator('[data-fout-voor="omschrijving"]'));
    await page.goto('/beheer/#/openingstijden');
    await page.getByRole('button', { name: 'Weg zonder opslaan' }).click();
    const vak = (naam) => page.locator(`[name="${naam}"]`);
    // Alle dagen uit: de zin geldt voor de hele week, en is weg zodra er weer een dag open is
    for (const dag of ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']) await vak(`zaak-${dag}-aan`).uncheck();
    await opslaan.click();
    const allesDicht = page.getByText('Alle dagen staan op gesloten.');
    await vrijInBeeld(allesDicht);
    await vak('zaak-wo-aan').check();
    await expect(allesDicht).toBeHidden();
    // Een halve tijd: de zin staat bij 'tot', maar gaat ook weg als je 'van' invult
    await vak('zaak-wo-tot').fill('23:00');
    await vak('zaak-wo-van').fill('');
    await opslaan.click();
    const half = page.getByText('Vul bij woensdag beide tijden in');
    await vrijInBeeld(half);
    await vak('zaak-wo-van').fill('12:00');
    await expect(half).toBeHidden();
    await expect(page.locator('[aria-invalid]')).toHaveCount(0);
    // Een nieuwe dag: het vak waar je verder moet, staat niet achter de groene kop
    await page.getByRole('button', { name: '+ Andere dag' }).click();
    const nieuw = page.locator('[data-dag]').last();
    await expect(nieuw.getByLabel('Naam')).toBeFocused();
    await vrijInBeeld(nieuw.getByLabel('Naam'));
    expect(fouten).toEqual([]);
  });

  // In Safari stond de kop van een blok op de rand, en plakte het eerste vak eraan vast. Na open- en dichttikken van de
  // uitleg bij een kop schoof het onderdeel eronder rechts uit het blok.
  test('formulier: de kop van elk blok staat vrij van de rand en van het eerste vak, ook na de uitleg', async ({ page }) => {
    await blokkeerExtern(page);
    await nepSupabase(page);
    await inloggen(page);
    const meet = async (waar) => {
      const ruimte = await page.locator('fieldset.blok:visible').evaluateAll((blokken) => blokken.map((b) => {
        const kop = b.querySelector(':scope > legend');
        const eerste = [...b.children].find((x) => x !== kop && x.offsetHeight);
        const [r, k, e] = [b, kop, eerste].map((x) => x?.getBoundingClientRect());
        return k && e ? [k.top - r.top, e.top - k.bottom, e.left - r.left, r.right - e.right].map(Math.round) : null;
      }).filter(Boolean));
      expect(ruimte.length, waar).toBeGreaterThan(0);
      for (const [boven, onder, links, rechts] of ruimte) {
        expect(boven, `${waar}: kop vrij van de rand`).toBeGreaterThanOrEqual(12);
        expect(onder, `${waar}: ruimte onder de kop`).toBeGreaterThanOrEqual(10);
        expect(onder, `${waar}: geen gat onder de kop`).toBeLessThanOrEqual(32);
        expect(links, `${waar}: links in het blok`).toBeLessThanOrEqual(32);
        expect(rechts, `${waar}: niet rechts uit het blok`).toBeGreaterThanOrEqual(12);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), waar).toBe(0);
    };
    for (const pad of ['agenda/wine-in-bloom-2027', 'beermonday', 'menukaart/voorgerechten/0', 'arrangementen/alpine-gondel-dining', 'arrangementen/kerstmenu-2026', 'openingstijden']) {
      await page.goto(`/beheer/#/${pad}`);
      await expect(page.locator('.opslaanbalk')).toBeVisible();
      await meet(pad);
      for (const uitleg of await page.locator('fieldset.blok:visible > legend [data-hulp]').all()) { await uitleg.click(); await uitleg.click(); }
      await meet(`${pad}, na de uitleg`);
    }
  });

  test('na het opslaan: ‘onderweg’ tot de site bijgewerkt is, daarna ‘staat nu online’', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    await page.clock.install();
    const db = await nepSupabase(page);
    await inloggen(page);
    await page.goto('/beheer/#/agenda/wine-in-bloom-2027');
    await page.getByLabel('Titel', { exact: true }).fill('Wine in Bloom 2027');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    const status = page.locator('[data-status]');
    await expect(status).toContainText('1 wijziging onderweg naar de site');
    // Het beheer kijkt elke 20 seconden op de site zelf (nooit op een ander adres)
    const kijk = async () => {
      const antwoord = page.waitForResponse(/\/inhoud-status\.json/);
      await page.clock.fastForward(21_000);
      expect(new URL((await antwoord).url()).origin).toBe(new URL(page.url()).origin);
    };
    await kijk();
    await expect(status).toContainText('1 wijziging onderweg naar de site');
    db.zetOnline();
    await kijk();
    await expect(page.getByText('‘Wine in Bloom 2027’ staat nu online.')).toBeVisible();
    await expect(status).toContainText('Alles staat online');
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

  test('uitleg bij een schakelaar of kop: eronder, helemaal in beeld, en een tik erop zet niets om', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await nepSupabase(page);
    await inloggen(page);
    await page.goto('/beheer/#/arrangementen/alpine-gondel-dining');
    const inBeeld = async (tekst) => {
      const vak = await tekst.boundingBox();
      expect(vak.x).toBeGreaterThanOrEqual(0);
      expect(vak.x + vak.width).toBeLessThanOrEqual(360);
      expect(vak.width).toBeGreaterThan(220);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    };
    const uitverkocht = page.locator('[name="optie-0-uitverkocht"]');
    await page.getByRole('button', { name: 'Wat doet uitverkocht?' }).first().click();
    const uitleg = page.getByText('Is er maar één dag vol?').first();
    await inBeeld(uitleg);
    await uitleg.click();
    await expect(uitverkocht).not.toBeChecked();
    await page.getByRole('button', { name: 'Wat doet uitverkocht?' }).first().click();
    await expect(uitleg).toBeHidden();
    // Hetzelfde vraagteken staat bij allebei de keuzes: de uitleg klapt open waar je tikt, niet bij de andere
    await page.locator('[data-optie="1"] summary').click();
    const code = (i) => page.locator(`[data-optie="${i}"]`).getByText('Elk arrangement heeft in Guestplan een eigen');
    await page.locator('[data-optie="1"]').getByRole('button', { name: 'Waar vind ik de Guestplan-code?' }).click();
    await expect(code(1)).toBeVisible();
    await expect(code(0)).toBeHidden();
    // In een kop: gewone letters. In de balk onderaan: het vraagteken blijft op zijn plek
    await page.goto('/beheer/#/beermonday');
    await page.getByRole('button', { name: 'Hoe werkt dit?' }).click();
    const bijKop = page.getByText('Laat het vak leeg');
    await inBeeld(bijKop);
    await expect(bijKop).toHaveCSS('font-family', /Hanken/);
    const vraagteken = page.getByRole('button', { name: 'Wat doet Op de site?' });
    const voor = await vraagteken.boundingBox();
    await vraagteken.click();
    await inBeeld(page.getByText('Zet dit uit als jullie een tijd stoppen met Beermonday'));
    expect(Math.abs((await vraagteken.boundingBox()).y - voor.y)).toBeLessThan(2);
  });

  test('menukaart: prijs aanpassen bij lunch en diner, foutmeldingen en de site-status', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    await inloggen(page);
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Menukaart' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Menukaart' })).toBeVisible();
    // De melding over de pdf staat er alleen als de papieren kaart ook echt als pdf op de site staat
    const { pdf } = JSON.parse(fs.readFileSync('data/menukaart.json', 'utf8'));
    await expect(page.getByText('pdf van de papieren kaart')).toHaveCount(pdf.pad ? 1 : 0);
    // Zoeken
    await page.getByLabel('Zoek een gerecht').fill('zuurvlees');
    await expect(page.getByText(/^\d+ gerechten gevonden$/)).toBeVisible();
    await page.getByLabel('Zoek een gerecht').fill('zzzz');
    await expect(page.getByText('Geen gerecht gevonden')).toBeVisible();
    await page.getByLabel('Zoek een gerecht').fill('limburgs zuurvlees');
    await page.getByRole('link', { name: /^Limburgs zuurvlees/ }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Limburgs zuurvlees' })).toBeVisible();
    // Onleesbare prijs
    await page.locator('#prijs').fill('duur');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText('Schrijf de prijs als 16,50.')).toBeVisible();
    await expect(page.locator('#prijs')).toBeFocused();
    await expect(page.getByText('Nog niet opgeslagen')).toHaveCount(1);
    expect(db.log).toHaveLength(0);
    // Goede prijs, ook bij het andere gerecht
    const rijen = () => db.items.filter((r) => r.soort === 'menukaart' && r.data.items.some((i) => /limburgs zuurvlees/i.test(i.naam)));
    const prijzen = () => rijen().map((r) => r.data.items.find((i) => /limburgs zuurvlees/i.test(i.naam)).prijs);
    const vooraf = prijzen();
    await page.locator('#prijs').fill('23,75');
    await expect(page.locator('.formulier .vbg__prijs')).toHaveText('23,75');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    if (vooraf.length > 1 && new Set(vooraf).size === 1) {
      await expect(page.getByRole('heading', { name: 'Daar ook aanpassen?' })).toBeVisible();
      await page.goBack(); // terug in de browser is geen antwoord: de vraag blijft staan
      await page.waitForTimeout(600);
      await expect(page.getByRole('dialog')).toHaveCount(1);
      await page.getByRole('button', { name: 'Ja, daar ook' }).click();
    }
    await expect(page.getByText(/Opgeslagen\. ‘Limburgs zuurvlees’/)).toBeVisible();
    await expect(page.getByText('Nog niet opgeslagen')).toHaveCount(0); // niet twee meldingen die elkaar tegenspreken
    expect(prijzen()).toEqual(vooraf.map(() => 23.75));
    await expect(page.locator('[data-status]')).toContainText('onderweg naar de site');
    await expect(page.locator('.label--bezig').first()).toHaveText('Onderweg naar de site');
    expect(fouten).toEqual([]);
  });

  test('menukaart: staat een gerecht bij Lunch én Diner, dan vraagt het beheer of het daar ook van de kaart moet', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    const stand = () => db.items.filter((r) => r.soort === 'menukaart').flatMap((r) => r.data.items.filter((i) => i.naam === 'Limburgs zuurvlees').map((i) => `${i.verborgen ? 'uit' : 'aan'} ${i.prijs}`));
    const prijs = stand()[0].split(' ')[1];
    expect(stand()).toEqual([`aan ${prijs}`, `aan ${prijs}`]);
    const open = () => page.getByRole('link', { name: /^Limburgs zuurvlees/ }).first().click();
    const opslaan = () => page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    const opDeKaart = page.locator('.opslaanbalk').getByRole('checkbox');
    await inloggen(page);
    await page.goto('/beheer/#/menukaart');
    // Op is op: bij de andere kaart ook
    await open();
    await opDeKaart.uncheck();
    await opslaan();
    await expect(page.getByRole('heading', { name: 'Daar ook van de kaart?' })).toBeVisible();
    await page.getByRole('button', { name: 'Ja, daar ook' }).click();
    await expect(page.getByText(/‘Limburgs zuurvlees’ staat bij .+ en .+ niet op de site tot je het weer aanzet/)).toBeVisible();
    expect(stand()).toEqual([`uit ${prijs}`, `uit ${prijs}`]);
    // Weer aan en meteen een nieuwe prijs: twee losse vragen, elk met een eigen antwoord
    await open();
    await opDeKaart.check();
    await page.locator('#prijs').fill('24,25');
    await opslaan();
    await expect(page.getByRole('heading', { name: 'Daar ook weer op de kaart?' })).toBeVisible();
    await page.getByRole('button', { name: 'Ja, daar ook' }).click();
    await expect(page.getByRole('heading', { name: 'Daar ook aanpassen?' })).toBeVisible();
    await page.getByRole('button', { name: 'Nee, alleen hier' }).click();
    await expect.poll(stand).toEqual(['aan 24.25', `aan ${prijs}`]);
    // Alleen hier uit: de andere kaart blijft zoals hij is
    await open();
    await opDeKaart.uncheck();
    await opslaan();
    await page.getByRole('button', { name: 'Nee, alleen hier' }).click();
    await expect.poll(stand).toEqual(['uit 24.25', `aan ${prijs}`]);
    await expect(page.getByText(/‘Limburgs zuurvlees’ staat bij [^)]+\(Lunch\) niet op de site tot je het weer aanzet/)).toBeVisible(); // alleen hier, dus zonder 'en … (Diner)'
    expect(fouten).toEqual([]);
  });

  test('menukaart: een nieuwe naam of tekst kan ook naar de andere kaart, maar een eigen tekst daar blijft staan', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    const gerecht = (id, naam) => db.items.find((r) => r.soort === 'menukaart' && r.id === id).data.items.find((i) => i.naam === naam);
    const opslaan = async () => { await page.getByRole('button', { name: 'Opslaan', exact: true }).click(); };
    const vraag = page.getByRole('dialog');
    const eigenTekst = gerecht('vlees', 'Limburgs zuurvlees').omschrijving;
    expect(eigenTekst).not.toBe(gerecht('classics', 'Limburgs zuurvlees').omschrijving);
    await inloggen(page);
    // Soep: op allebei de kaarten dezelfde tekst, dus die gaat mee
    await page.goto('/beheer/#/menukaart');
    await page.getByRole('link', { name: /^Soep van de chef/ }).first().click();
    await page.getByLabel(/^Omschrijving/).fill('Elke week een andere soep');
    await opslaan();
    await expect(vraag).toContainText('nog met de oude tekst');
    await vraag.getByRole('button', { name: 'Ja, daar ook' }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Soep van de chef’/)).toBeVisible();
    expect(['lunch-soepen', 'diner-soepen'].map((g) => gerecht(g, 'Soep van de chef').omschrijving)).toEqual(['Elke week een andere soep', 'Elke week een andere soep']);
    // De burger heet bij het diner net anders. Alleen de tekst verandert, dus die naam blijft staan
    await page.getByRole('link', { name: /^De Wieëtsjaf burger/ }).first().click();
    await page.getByLabel(/^Omschrijving/).fill('100% Heuvelangus van het Limburgse land');
    await opslaan();
    await expect(vraag).toContainText('nog met de oude tekst');
    await vraag.getByRole('button', { name: 'Ja, daar ook' }).click();
    await expect(page.getByText(/Opgeslagen\. ‘De Wieëtsjaf burger’/)).toBeVisible();
    expect(gerecht('vlees', 'Wieëtsjaf burger')?.omschrijving).toBe('100% Heuvelangus van het Limburgse land');
    // Zuurvlees: een nieuwe tekst bij de lunch raakt de eigen tekst van het diner niet, dus geen vraag
    await page.getByRole('link', { name: /^Limburgs zuurvlees/ }).first().click();
    await page.getByLabel(/^Omschrijving/).fill('Mals stoofvlees, langzaam gegaard');
    await opslaan();
    await expect(page.getByText(/Opgeslagen\. ‘Limburgs zuurvlees’/)).toBeVisible();
    await expect(vraag).toHaveCount(0);
    expect(gerecht('vlees', 'Limburgs zuurvlees').omschrijving).toBe(eigenTekst);
    // De naam wel: die hoort op allebei de kaarten hetzelfde te zijn
    await page.getByRole('link', { name: /^Limburgs zuurvlees/ }).first().click();
    await page.getByLabel('Naam', { exact: true }).fill('Kerkraads zuurvlees');
    await opslaan();
    await expect(vraag).toContainText('Daar ook ‘Kerkraads zuurvlees’ van maken?');
    await vraag.getByRole('button', { name: 'Ja, daar ook' }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Kerkraads zuurvlees’/)).toBeVisible();
    expect(gerecht('vlees', 'Kerkraads zuurvlees').omschrijving).toBe(eigenTekst);
    expect(gerecht('vlees', 'Limburgs zuurvlees')).toBeUndefined();
    expect(fouten).toEqual([]);
  });

  test('drankenkaart: zoeken, een prijs aanpassen en een drankje verwijderen, los van het eten', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    const met = (naam) => db.items.filter((r) => r.soort === 'menukaart').flatMap((r) => r.data.items.filter((i) => i.naam === naam).map((i) => [r.id, i.prijs]));
    await inloggen(page);
    // Van eten naar drinken met de wissel bovenaan
    await page.goto('/beheer/#/menukaart');
    await page.getByRole('navigation', { name: 'Eten of drinken' }).getByRole('link', { name: 'Drinken' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Drankenkaart' })).toBeVisible();
    await expect(page.getByText(/pas je aan in Untappd/)).toBeVisible();
    // Zoeken: ook op de extra keuze, en zonder accenten
    const zoek = page.getByLabel('Zoek een drankje');
    await zoek.fill('salted caramel');
    await expect(page.locator('.gerechtrij:visible')).toHaveCount(1);
    await expect(page.locator('.gerechtrij:visible')).toContainText('Chai latte');
    await zoek.fill('koffie creme');
    await expect(page.locator('.gerechtrij:visible').first()).toContainText('Koffie crème');
    await zoek.fill('');
    // 'De Wieëtsjaf' is een cocktail én een tosti: een andere prijs voor de cocktail gaat niet over de tosti
    const vooraf = met('De Wieëtsjaf');
    expect(vooraf.length).toBe(2);
    await page.getByRole('link', { name: /^De Wieëtsjaf/ }).click();
    await expect(page.getByRole('group', { name: /Hartje en extra/ })).toBeVisible();
    await page.locator('#prijs').fill('10');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText(/Opgeslagen\. ‘De Wieëtsjaf’/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(met('De Wieëtsjaf')).toEqual(vooraf.map(([id, prijs]) => [id, id.startsWith('cocktails') ? 10 : prijs]));
    await expect(page).toHaveURL(/#\/drankenkaart$/); // terug bij de drankjes, niet bij het eten
    // Een wijn heeft een prijs per glas en per fles
    await page.getByRole('link', { name: /^Paparuda Pinot Grigio/ }).click();
    await expect(page.getByRole('radio', { name: /Meer prijzen/ })).toBeChecked();
    expect(await page.locator('[data-prijs]').evaluateAll((l) => l.map((r) => [...r.querySelectorAll('input')].map((i) => i.value)))).toEqual([['glas', '5,50'], ['fles', '28,75']]);
    await page.getByRole('link', { name: 'Annuleren' }).click();
    // Verwijderen en terug
    await page.getByRole('link', { name: /^Mai Tai/ }).click();
    await page.getByRole('button', { name: 'Drankje verwijderen' }).click();
    await expect(page.getByRole('dialog')).toContainText('verdwijnt van de drankenkaart');
    await page.getByRole('dialog').getByRole('button', { name: 'Verwijderen' }).click();
    await expect(page.getByText('‘Mai Tai’ is verwijderd.')).toBeVisible();
    expect(met('Mai Tai')).toEqual([]);
    await page.getByRole('button', { name: 'Ongedaan maken' }).click();
    await expect(page.getByRole('link', { name: /^Mai Tai/ })).toBeVisible();
    expect(met('Mai Tai').length).toBe(1);
    expect(fouten).toEqual([]);
  });

  test('drankenkaart: staan de drankjes nog niet klaar, dan zegt het beheer dat', async ({ page }) => {
    await blokkeerExtern(page);
    const db = await nepSupabase(page);
    const dranken = new Set(JSON.parse(fs.readFileSync('data/drankenkaart.json', 'utf8')).kaarten.flatMap((k) => k.groepen.map((g) => g.id)));
    db.items.splice(0, db.items.length, ...db.items.filter((r) => !dranken.has(r.id)));
    await inloggen(page);
    await page.goto('/beheer/#/drankenkaart');
    await expect(page.getByText('De drankjes worden nog klaargezet. Kijk over een paar minuten opnieuw.')).toBeVisible();
    await page.goto('/beheer/#/menukaart');
    await expect(page.getByRole('link', { name: /^Limburgs zuurvlees/ }).first()).toBeVisible(); // het eten werkt gewoon door
  });

  test('menukaart: nieuw gerecht, tijdelijk van de kaart, verwijderen en ongedaan maken', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    const groep = () => db.items.find((r) => r.soort === 'menukaart' && r.id === 'voorgerechten').data.items;
    const vooraf = structuredClone(groep());
    await inloggen(page);
    await page.goto('/beheer/#/menukaart/voorgerechten/nieuw');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText('Vul de naam van het gerecht in.')).toBeVisible();
    await page.getByLabel('Naam', { exact: true }).fill('Erwtensoep');
    await page.getByRole('radio', { name: /Meer prijzen/ }).check();
    await page.getByRole('button', { name: '+ Prijs toevoegen' }).click();
    await page.getByRole('button', { name: 'Weg: deze prijs' }).last().click();
    await expect(page.locator('[data-prijs]')).toHaveCount(2);
    await expect(page.getByRole('button', { name: '+ Prijs toevoegen' })).toBeFocused();
    await page.locator('[data-p="prijs"]').nth(0).fill('9,50');
    await page.locator('[data-p="prijs"]').nth(1).fill('6');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Erwtensoep’/)).toBeVisible();
    expect(groep().at(-1)).toEqual({ naam: 'Erwtensoep', prijzen: [{ label: 'normaal', prijs: 9.5 }, { label: 'klein', prijs: 6 }] });
    expect(groep().slice(0, -1)).toEqual(vooraf);
    // Tijdelijk van de kaart
    await page.getByRole('link', { name: /^Erwtensoep/ }).click();
    await page.locator('.opslaanbalk').getByRole('checkbox').uncheck();
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText(/‘Erwtensoep’ staat bij .+ niet op de site tot je het weer aanzet/)).toBeVisible();
    expect(groep().at(-1).verborgen).toBe(true);
    // Verwijderen en terug
    await page.getByRole('link', { name: /^Erwtensoep/ }).click();
    await page.getByRole('button', { name: 'Gerecht verwijderen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Verwijderen' }).click();
    await expect(page.getByText('‘Erwtensoep’ is verwijderd.')).toBeVisible();
    expect(groep()).toEqual(vooraf);
    await page.getByRole('button', { name: 'Ongedaan maken' }).click();
    await expect(page.getByText('‘Erwtensoep’ staat er weer.')).toBeVisible();
    await expect(page.getByRole('link', { name: /^Erwtensoep/ })).toBeVisible();
    expect(groep().at(-1).naam).toBe('Erwtensoep');
    expect(fouten).toEqual([]);
  });

  test('menukaart: volgorde, en een collega die in dezelfde groep bezig is', async ({ page }) => {
    await blokkeerExtern(page);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page);
    const rij = db.items.find((r) => r.soort === 'menukaart' && r.id === 'voorgerechten');
    const [een, twee] = rij.data.items.map((i) => i.naam);
    await inloggen(page);
    await page.goto('/beheer/#/menukaart/voorgerechten');
    await expect(page.getByRole('button', { name: `${een} omhoog` })).toBeDisabled();
    await page.getByRole('button', { name: `${een} omlaag` }).click();
    await expect(page.locator('.volgorde__naam').first()).toHaveText(twee);
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText(/^Opgeslagen\./)).toBeVisible();
    expect(rij.data.items.slice(0, 2).map((i) => i.naam)).toEqual([twee, een]);

    // Collega past een ander gerecht aan: beide wijzigingen blijven, zonder vraag
    await page.goto('/beheer/#/menukaart/voorgerechten/0');
    await expect(page.getByRole('heading', { level: 1, name: twee })).toBeVisible();
    rij.data.items[1].omschrijving = 'Aangepast door de collega';
    rij.bijgewerkt_op = '2026-12-24T09:00:00.000001+00:00';
    await page.getByLabel(/^Omschrijving/).fill('Aangepast door mij');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Menukaart' })).toBeVisible();
    expect(rij.data.items.slice(0, 2).map((i) => i.omschrijving)).toEqual(['Aangepast door mij', 'Aangepast door de collega']);

    // Collega past hetzelfde gerecht aan: eerst vragen
    await page.goto('/beheer/#/menukaart/voorgerechten/0');
    await expect(page.getByLabel(/^Omschrijving/)).toHaveValue('Aangepast door mij');
    rij.data.items[0].omschrijving = 'Van de collega';
    rij.bijgewerkt_op = '2026-12-24T09:05:00.000001+00:00';
    rij.bijgewerkt_naam = 'Collega';
    await page.getByLabel(/^Omschrijving/).fill('Mijn nieuwe tekst');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Iemand anders was ook bezig' })).toBeVisible();
    expect(rij.data.items[0].omschrijving).toBe('Van de collega');
    await page.getByRole('button', { name: 'Mijn versie bewaren' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Menukaart' })).toBeVisible();
    expect(rij.data.items[0].omschrijving).toBe('Mijn nieuwe tekst');
    expect(fouten).toEqual([]);
  });

  test('openingstijden: feestdag toevoegen, controle, vaste week en terugzetten', async ({ page }) => {
    await blokkeerExtern(page);
    const klok = Date.parse('2027-04-01T10:00:00+02:00');
    await page.clock.setFixedTime(klok);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page, { afwijkend: [], klok: () => klok });
    const data = () => db.items.find((r) => r.soort === 'openingstijden').data;
    const vooraf = structuredClone(data());
    await inloggen(page);
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Openingstijden' }).click();
    await page.getByRole('button', { name: /Koningsdag/ }).click();
    const blok = page.locator('[data-dag]').last();
    await expect(blok.getByLabel('Naam')).toHaveValue('Koningsdag');
    await expect(blok.getByLabel('Datum')).toHaveValue('2027-04-27');
    await blok.getByRole('radio', { name: 'Open', exact: true }).check();
    await blok.getByLabel(/^Open vanaf/).fill('18:00');
    await blok.getByLabel(/^Open tot/).fill('12:00');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(blok.getByText('De sluittijd ligt vóór de openingstijd')).toBeVisible();
    await blok.getByLabel(/^Open vanaf/).fill('12:00');
    await blok.getByLabel(/^Open tot/).fill('');
    await blok.getByLabel(/^Toelichting/).fill('met live muziek');
    await expect(blok.locator('[data-s-tijd]')).toHaveText('Open vanaf 12.00 uur, met live muziek');
    await expect(page.locator('.formulier .vb--tijden')).toContainText('Koningsdag');
    // Een nieuwe dag zonder naam en datum mag niet
    await page.getByRole('button', { name: '+ Andere dag' }).click();
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText('Kies een datum.')).toBeVisible();
    await page.getByRole('button', { name: 'Deze dag weghalen' }).last().click();
    // Maandag dicht: de keuken gaat mee
    await page.getByRole('checkbox', { name: 'Zaak open op maandag' }).uncheck();
    await expect(page.getByRole('checkbox', { name: 'Keuken open op maandag' })).toBeDisabled();
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText('De nieuwe tijden staan binnen ongeveer 10 minuten op de site')).toBeVisible();
    expect(data().afwijkend).toEqual([{ datum: '2027-04-27', label: 'Koningsdag', zaak: ['12:00', null], toelichting: 'met live muziek' }]);
    expect(data().zaak.ma).toBe(null);
    expect(data().keuken.ma).toBe(null);
    expect(data().zaak.di).toEqual(vooraf.zaak.di);
    // Op het overzicht: wat er is veranderd, en terugzetten
    await expect(page.getByRole('heading', { level: 1, name: /Test/ })).toBeVisible();
    await expect(page.getByText(/maandag · Koningsdag/)).toBeVisible();
    await page.getByRole('button', { name: 'Vorige versie terugzetten' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: /[Tt]erugzetten/ }).click();
    await expect.poll(() => data()).toEqual(vooraf);
    expect(fouten).toEqual([]);
  });

  test('Beermonday: brouwerij, andere datum, vervallen, uitzetten en de agenda', async ({ page }) => {
    await blokkeerExtern(page);
    const klok = Date.parse('2026-12-10T10:00:00+01:00');
    await page.clock.setFixedTime(klok);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page, { klok: () => klok });
    const data = () => db.items.find((r) => r.soort === 'beermonday').data;
    await inloggen(page);
    await expect(page.locator('.tegel', { hasText: 'Volgende Beermonday' })).toContainText('4 jan');
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Agenda' }).click();
    await page.getByRole('link', { name: 'Brouwerij en datums' }).click();
    const jan = page.getByRole('group', { name: 'maandag 4 januari 2027' });
    const feb = page.getByRole('group', { name: 'maandag 1 februari 2027' });
    const mrt = page.getByRole('group', { name: 'maandag 1 maart 2027' });
    await jan.getByLabel('Brouwerij').fill('Gulpener');
    await expect(page.locator('.formulier .vb__titel').first()).toHaveText('Beermonday: Gulpener');
    await feb.getByLabel('Gaat hij door?').selectOption('Vervalt');
    await expect(feb.getByLabel('Brouwerij')).toBeDisabled();
    await expect(page.locator('.formulier .vb--tijden')).not.toContainText('1 februari');
    await mrt.getByLabel('Gaat hij door?').selectOption('Andere datum');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(mrt.getByText('Kies de nieuwe datum.')).toBeVisible();
    await mrt.getByLabel('Nieuwe datum').fill('2027-03-08');
    await mrt.getByLabel('Brouwerij').fill('Alfa');
    await expect(page.locator('.formulier .vb--tijden')).toContainText('Maandag 8 maart 2027');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText('Beermonday staat binnen ongeveer 10 minuten bijgewerkt op de site')).toBeVisible();
    expect(data().edities).toEqual([{ datum: '2027-01-04', brouwerij: 'Gulpener' }, { datum: '2027-02-01', vervalt: true }, { datum: '2027-03-01', brouwerij: 'Alfa', naar: '2027-03-08' }]);
    expect(data().tijd).toBe('20:00');
    // De agenda laat het meteen zien, het overzicht zegt wat er is veranderd
    await expect(page.locator('.item--vast')).toContainText('Gulpener');
    await page.goto('/beheer/#/');
    await expect(page.getByText(/4 jan: Gulpener/)).toBeVisible();
    // Helemaal uitzetten: eerst een vraag
    await page.goto('/beheer/#/beermonday');
    await expect(jan.getByLabel('Brouwerij')).toHaveValue('Gulpener');
    await page.getByRole('checkbox', { name: /Op de site/ }).uncheck();
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('verdwijnt overal van de site');
    await page.getByRole('button', { name: 'Toch opslaan' }).click();
    await expect.poll(() => data().actief).toBe(false);
    expect(data().edities).toHaveLength(3);
    expect(fouten).toEqual([]);
  });

  test('arrangementen: gondelprijs aanpassen, oude prijs in de tekst en één keuze uitzetten', async ({ page }) => {
    await blokkeerExtern(page);
    const klok = Date.parse('2026-12-10T10:00:00+01:00');
    await page.clock.setFixedTime(klok);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page, { klok: () => klok });
    const gondel = () => db.items.find((r) => r.id === 'alpine-gondel-dining');
    const vooraf = structuredClone(gondel().data);
    await inloggen(page);
    await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Arrangementen' }).click();
    // De gondels hebben een vaste pagina: wel uit te zetten, niet te verwijderen
    await expect(page.locator('.item', { hasText: 'Bites & Drinks' }).getByRole('button', { name: 'Verwijderen' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Borrelen of dineren in een gondel' }).click();
    await page.locator('#optie-0-prijs').fill('€ 60 voor de hele gondel');
    await page.locator('#prijs').fill('Vanaf € 60 per gondel');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('In de tekst staat nog ‘€ 50’');
    await page.getByRole('button', { name: 'Nog aanpassen' }).click();
    expect(gondel().data).toEqual(vooraf);
    // Een foute code in een dichtgeklapt blok: het blok gaat open
    const tweede = page.locator('[data-optie="1"]');
    await tweede.locator('summary').click();
    await tweede.getByLabel('Guestplan-code').first().fill('fout!');
    await tweede.locator('summary').click();
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(tweede.getByText('Elke reserveerknop heeft een code nodig')).toBeVisible();
    await tweede.getByLabel('Guestplan-code').first().fill('8BFcwYf');
    // Alpine Shared Menu even niet aanbieden
    await tweede.getByRole('checkbox', { name: /Te kiezen op de site/ }).uncheck();
    await expect(page.locator('.formulier [data-voorbeeld]')).not.toContainText('2 gangen');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await page.getByRole('button', { name: 'Toch opslaan' }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Borrelen of dineren in een gondel’/)).toBeVisible();
    expect(gondel().data.opties[0].prijs).toBe('€ 60 voor de hele gondel');
    expect(gondel().data.opties[0].diensten).toEqual(vooraf.opties[0].diensten);
    expect(gondel().data.opties[1].verborgen).toBe(true);
    expect(gondel().data.plank).toEqual(vooraf.plank);
    expect(gondel().data.wisselen).toEqual(vooraf.wisselen);
    await expect(page.getByText('Alpine Shared Menu staat uit')).toBeVisible();
    await expect(page.locator('[data-status]')).toContainText('1 wijziging onderweg naar de site');
    expect(fouten).toEqual([]);
  });

  test('arrangementen: menu en gangen, uitverkocht, kopiëren, homepage en verwijderen', async ({ page }) => {
    await blokkeerExtern(page);
    const klok = Date.parse('2026-12-10T10:00:00+01:00');
    await page.clock.setFixedTime(klok);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page, { klok: () => klok });
    const rij = (id) => db.items.find((r) => r.soort === 'arrangement' && r.id === id);
    const vooraf = structuredClone(rij('kerstmenu-2026').data);
    await inloggen(page);
    // Uitverkocht en de volgorde van de gangen
    await page.goto('/beheer/#/arrangementen/kerstmenu-2026');
    const menu = page.locator('[data-menu]').first();
    await menu.locator('summary').click();
    await menu.getByRole('button', { name: 'Deze gang omlaag' }).first().click();
    await menu.getByLabel('Prijs p.p.').fill('negentig');
    await page.getByRole('checkbox', { name: /Uitverkocht/ }).check();
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(menu.getByText('Schrijf de prijs als 49,50.')).toBeVisible();
    await menu.getByLabel('Prijs p.p.').fill('89,50');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Kerstmenu/)).toBeVisible();
    const [g0, g1, ...rest] = vooraf.menus[0].gangen;
    expect(rij('kerstmenu-2026').data).toEqual({ ...vooraf, uitverkocht: true, menus: [{ ...vooraf.menus[0], gangen: [g1, g0, ...rest] }, vooraf.menus[1]] });
    // Kopie voor volgend jaar: nieuwe titel en datum, eigen webadres, en groot op de homepage
    const kerst = page.locator('.item', { hasText: 'Kerstmenu op' });
    await expect(kerst).toContainText('Uitverkocht');
    await kerst.getByRole('link', { name: 'Kopiëren' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Kopie van een arrangement' })).toBeVisible();
    // Eigen reserveerknoppen gaan voor: dan staat de losse code er niet
    const losseCode = page.locator('#guestplanService');
    await page.getByText('Meerdere reserveerknoppen').click();
    await page.getByRole('button', { name: '+ Reserveerknop toevoegen' }).click();
    await expect(page.locator('[data-dienst] [data-d="service"]').first()).toHaveValue(vooraf.reserveren.guestplanService);
    await expect(losseCode).toBeHidden();
    for (const over of [1, 0]) {
      await page.locator('[data-dienst] [data-weg]').first().click();
      await expect(page.locator('[data-dienst]')).toHaveCount(over);
    }
    await expect(losseCode).toBeVisible();
    await page.getByLabel('Titel', { exact: true }).fill('Paasmenu');
    await page.locator('#tot').fill('2027-03-29');
    await page.getByText('Meer opties').click();
    await page.getByRole('checkbox', { name: /Groot op de homepage/ }).check();
    await page.getByRole('button', { name: 'Opslaan en op de site zetten' }).click();
    await expect(page.getByText('Kies een foto.')).toBeVisible();
    await page.getByRole('button', { name: 'Foto kiezen' }).click();
    await page.getByRole('dialog').locator('[data-fotos] button').first().click();
    await page.getByRole('button', { name: 'Opslaan en op de site zetten' }).click();
    await expect(page.getByRole('dialog')).toContainText('Op de homepage staat nu ‘Borrelen of dineren in een gondel’ groot');
    await page.getByRole('button', { name: 'Toch opslaan' }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Paasmenu’/)).toBeVisible();
    const paas = db.items.find((r) => r.data.titel === 'Paasmenu');
    expect(paas.id).toBe('paasmenu-2027');
    expect(paas.op_site).toBe(true);
    expect(paas.data.uitgelicht).toBe(true);
    expect(paas.data.uitverkocht).toBeUndefined();
    expect(rij('alpine-gondel-dining').data.uitgelicht).toBeUndefined();
    // Verwijderen en ongedaan maken
    const item = page.locator('.item', { hasText: 'Paasmenu' });
    await item.getByRole('button', { name: 'Verwijderen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Verwijderen' }).click();
    await expect(page.getByText('‘Paasmenu’ is verwijderd.')).toBeVisible();
    expect(rij('paasmenu-2027')).toBeUndefined();
    await page.getByRole('button', { name: 'Ongedaan maken' }).click();
    await expect(page.getByText('staat er weer')).toBeVisible();
    expect(rij('paasmenu-2027').data.titel).toBe('Paasmenu');
    expect(fouten).toEqual([]);
  });

  test('Chefsmenu: staat bij de menukaart, niet bij de arrangementen, en krijgt elke maand nieuwe gangen', async ({ page }) => {
    await blokkeerExtern(page);
    const klok = Date.parse('2027-01-08T10:00:00+01:00');
    await page.clock.setFixedTime(klok);
    const fouten = volgFouten(page);
    const db = await nepSupabase(page, { klok: () => klok });
    const rij = db.items.find((r) => r.soort === 'arrangement' && r.id === 'chefsmenu');
    rij.data = { ...rij.data, tot: '2027-01-07' };
    await inloggen(page);
    await page.goto('/beheer/#/arrangementen');
    await expect(page.getByRole('heading', { level: 1, name: 'Arrangementen' })).toBeVisible();
    await expect(page.locator('.item', { hasText: 'Chefsmenu' })).toHaveCount(0);
    // De laatste dag was gisteren: dat staat erbij, en het formulier zegt wat je moet doen
    await page.goto('/beheer/#/menukaart');
    const vak = page.locator('.menugroep', { has: page.getByRole('heading', { name: 'Chefsmenu' }) });
    await expect(vak).toContainText('Voorbij, staat niet op de site');
    await vak.getByRole('link', { name: 'Aanpassen' }).click();
    await expect(page).toHaveURL(/#\/menukaart\/chefsmenu$/);
    await expect(page.locator('[data-nav="menukaart"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByText('dus dit menu staat niet meer op de site')).toBeVisible();
    await page.getByLabel('Naam van het gerecht').first().fill('Gerookte zalm');
    await page.getByLabel('Prijs p.p.').fill('49,50');
    await page.locator('#tot').fill('2027-02-04');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await expect(page.getByText(/Opgeslagen\. ‘Chefsmenu’/)).toBeVisible();
    await expect(page).toHaveURL(/#\/menukaart$/);
    await expect(vak).toContainText('tot en met 4 februari 2027. Gerookte zalm');
    const nu = db.items.find((r) => r.soort === 'arrangement' && r.id === 'chefsmenu').data;
    expect([nu.tot, nu.menus[0].prijs, nu.menus[0].gangen[0][1]]).toEqual(['2027-02-04', 49.5, 'Gerookte zalm']);
    // Op de drankenkaart staat het niet, en een oude link komt bij hetzelfde formulier uit
    await page.goto('/beheer/#/drankenkaart');
    await expect(page.getByRole('heading', { level: 1, name: 'Drankenkaart' })).toBeVisible();
    await expect(vak).toHaveCount(0);
    await page.goto('/beheer/#/arrangementen/chefsmenu');
    await expect(page).toHaveURL(/#\/menukaart\/chefsmenu$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Chefsmenu' })).toBeVisible();
    expect(fouten).toEqual([]);
  });

  // Safari liet de klik vallen als het formulier tijdens die klik de tekst op de knop verving
  test('vanuit een tekstvak meteen op Opslaan klikken werkt bij elk formulier', async ({ page }) => {
    await blokkeerExtern(page);
    const klok = Date.parse('2026-12-10T10:00:00+01:00');
    await page.clock.setFixedTime(klok);
    const db = await nepSupabase(page, { klok: () => klok });
    await inloggen(page);
    for (const [pad, veld, waarde, soort, id] of [
      ['agenda/wine-in-bloom-2027', '#titel', 'Wine in Bloom!', 'agenda', 'wine-in-bloom-2027'],
      ['menukaart/chefsmenu', '#titel', 'Chefsmenu!', 'arrangement', 'chefsmenu'],
      ['beermonday', '#kort', 'Een brouwerij komt langs.', 'beermonday', 'beermonday'],
      ['menukaart/voorgerechten/0', '#naam', 'Proefgerecht', 'menukaart', 'voorgerechten'],
      ['openingstijden', '[name="zaak-di-tot"]', '23:30', 'openingstijden', 'openingstijden'],
    ]) {
      await page.goto(`/beheer/#/${pad}`);
      await page.locator(veld).fill(waarde);
      await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
      await expect.poll(() => JSON.stringify(db.items.find((r) => r.soort === soort && r.id === id).data), pad).toContain(waarde);
    }
  });

  test('tijdens het opslaan al verder klikken: opgeslagen, geen waarschuwing en je blijft waar je heen ging', async ({ page }) => {
    await blokkeerExtern(page);
    const db = await nepSupabase(page);
    await inloggen(page);
    let traag = true;
    await page.route(/\/rest\/v1\//, async (r) => {
      if (traag && r.request().method() !== 'GET') await new Promise((k) => setTimeout(k, 700));
      return r.fallback();
    });
    await page.goto('/beheer/#/menukaart/voorgerechten/0');
    await page.locator('#naam').fill('Proefgerecht');
    await page.getByRole('button', { name: 'Opslaan', exact: true }).click();
    await page.evaluate(() => { location.hash = '#/openingstijden'; });
    await expect(page.locator('[name="zaak-di-tot"]')).toBeVisible();
    expect(JSON.stringify(db.items.find((r) => r.id === 'voorgerechten').data)).toContain('Proefgerecht');
    await expect(page.getByText('Niet opgeslagen')).toHaveCount(0);
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/#\/openingstijden$/);
    // Niet opgeslagen en toch weg: de waarschuwing blijft gewoon werken
    traag = false;
    await page.locator('[name="zaak-di-tot"]').fill('23:45');
    await page.evaluate(() => { location.hash = '#/agenda'; });
    await expect(page.getByText('Niet opgeslagen')).toBeVisible();
    await page.getByRole('button', { name: 'Blijven' }).click();
    await expect(page.locator('[name="zaak-di-tot"]')).toHaveValue('23:45');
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

  test('toegankelijkheid (axe) van alle schermen', async ({ page }, info) => {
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
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(await overflow()).toBe(false);
    for (const [pad, kop] of [['menukaart', 'Menukaart'], ['menukaart/voorgerechten', /Voorgerechten/], ['menukaart/voorgerechten/nieuw', 'Nieuw gerecht'], ['openingstijden', 'Openingstijden'], ['agenda', 'Agenda'], ['beermonday', 'Beermonday'], ['arrangementen', 'Arrangementen'], ['arrangementen/alpine-gondel-dining', /gondel/], ['arrangementen/kerstmenu-2026', /Kerstmenu/], ['arrangementen/nieuw', 'Nieuw arrangement']]) {
      await page.goto(`/beheer/#/${pad}`);
      await expect(page.getByRole('heading', { level: 1, name: kop })).toBeVisible();
      if (pad === 'openingstijden') await page.getByRole('button', { name: '+ Andere dag' }).click();
      if (pad.startsWith('arrangementen/')) await page.evaluate(() => { for (const d of document.querySelectorAll('.formulier details')) d.open = true; });
      await controleer();
      expect(await overflow(), pad).toBe(false);
      if (pad === 'openingstijden') await page.getByRole('button', { name: 'Deze dag weghalen' }).last().click();
    }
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
