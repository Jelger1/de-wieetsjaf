// Unittests voor de kern van het aanvraagformulier (api/lib/aanvraag.mjs). Er wordt niets echt verstuurd.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ZAAK, SOORTEN, controleer, aanhef, verwerkAanvraag, maakRem, mailVoorGast } from '../../api/lib/aanvraag.mjs';
import { aanvraagEndpoint } from '../../src/templates/aanvraag.mjs';

test('endpoint: lokaal en in de tests de dev-server (verstuurt niets), online de Supabase-functie', () => {
  const integraties = { aanvraag: { endpoint: 'https://voorbeeld.supabase.co/functions/v1/aanvraag' } };
  assert.equal(aanvraagEndpoint({ basisUrl: 'http://localhost:4321', integraties }), '/api/aanvraag');
  assert.equal(aanvraagEndpoint({ basisUrl: 'http://localhost:4322', integraties }), '/api/aanvraag');
  assert.equal(aanvraagEndpoint({ basisUrl: 'https://jelger1.github.io/de-wieetsjaf', integraties }), integraties.aanvraag.endpoint);
  assert.equal(aanvraagEndpoint({ basisUrl: 'https://www.wieetsjaf.nl', integraties }), integraties.aanvraag.endpoint);
});

const site = JSON.parse(fs.readFileSync(new URL('../../data/site.json', import.meta.url), 'utf8'));
const NU = new Date('2026-12-16T12:00:00+01:00');
const goed = { soort: 'kluis', naam: 'Sanne de Vries', email: 'Sanne@Voorbeeld.nl', telefoon: '06 12345678', datum: '2027-01-15', tijd: '12:00', aantal: '12', doel: 'Vergadering of overleg', wensen: 'Scherm nodig', website: '' };

test('bedrijfsgegevens in de mails zijn gelijk aan data/site.json', () => {
  assert.equal(ZAAK.email, site.email);
  assert.equal(ZAAK.telefoon, site.telefoon.weergave);
  assert.equal(ZAAK.telefoonE164, site.telefoon.e164);
  assert.equal(ZAAK.straat, site.adres.straat);
  assert.equal(ZAAK.postcodePlaats, `${site.adres.postcode} ${site.adres.plaats}`);
  assert.equal(ZAAK.naam, site.naam);
});

test('controleer: goede invoer, met e-mail in kleine letters', () => {
  const { waarden, fouten, spam } = controleer(goed, NU);
  assert.deepEqual(fouten, {});
  assert.equal(spam, false);
  assert.equal(waarden.email, 'sanne@voorbeeld.nl');
  assert.equal(waarden.aantal, 12);
});

test('controleer: datum in het verleden, ongeldige datum, te ver vooruit', () => {
  assert.equal(controleer({ ...goed, datum: '2026-12-15' }, NU).fouten.datum, 'Deze datum is al geweest.');
  assert.ok(!controleer({ ...goed, datum: '2026-12-16' }, NU).fouten.datum, 'vandaag mag');
  assert.equal(controleer({ ...goed, datum: '2027-02-30' }, NU).fouten.datum, 'Kies een datum.');
  assert.match(controleer({ ...goed, datum: '2029-01-01' }, NU).fouten.datum, /Zo ver vooruit/);
});

test('controleer: aantal, keuze, tijd, telefoon en onbekend soort', () => {
  assert.equal(SOORTEN.kluis.maxPersonen, 25, 'De Kluis is voor 25 personen (eigenaar 15-12-2026)');
  assert.ok(!controleer({ ...goed, aantal: '25' }, NU).fouten.aantal, '25 mag');
  assert.match(controleer({ ...goed, aantal: '26' }, NU).fouten.aantal, /maximaal 25 personen.*De zaal/);
  const site = JSON.parse(fs.readFileSync(new URL('../../data/site.json', import.meta.url), 'utf8'));
  assert.deepEqual([site.zaal.maxZittend, site.zaal.maxStaand, SOORTEN.zaal.maxPersonen], [45, 75, 75], 'de zaal: zittend 45, staand 75 (eigenaar 28-12-2026)');
  assert.equal(site.kluis.maxPersonen, SOORTEN.kluis.maxPersonen);
  const zaal = (aantal) => controleer({ ...goed, soort: 'zaal', doel: 'Feest', aantal }, NU).fouten.aantal;
  assert.ok(!zaal('75'));
  assert.match(zaal('76'), /maximaal 75 personen.*Bel ons/);
  assert.match(controleer({ ...goed, soort: 'groep', doel: SOORTEN.groep.doelen[0], aantal: String(SOORTEN.groep.maxPersonen + 1) }, NU).fouten.aantal, /Bel ons/);
  // Een keuze die net van de site is (iemand had de pagina nog open), gaat gewoon door
  for (const doel of SOORTEN.groep.oudeDoelen) assert.deepEqual(controleer({ ...goed, soort: 'groep', doel }, NU).fouten, {});
  assert.ok(controleer({ ...goed, aantal: '2.5' }, NU).fouten.aantal);
  assert.ok(controleer({ ...goed, doel: 'Iets wat niet in de lijst staat' }, NU).fouten.doel);
  assert.ok(controleer({ ...goed, tijd: '25:00' }, NU).fouten.tijd);
  assert.ok(controleer({ ...goed, telefoon: 'bel me' }, NU).fouten.telefoon);
  assert.ok(controleer({ ...goed, soort: 'feest' }, NU).fouten.soort);
});

test('controleer: spamvallen (verborgen veld, binnen 2 seconden ingevuld)', () => {
  assert.equal(controleer({ ...goed, website: 'x' }, NU).spam, true);
  assert.equal(controleer({ ...goed, duur: 500 }, NU).spam, true, 'binnen 2 seconden ingevuld');
  assert.equal(controleer({ ...goed, duur: 30_000 }, NU).spam, false);
  assert.equal(controleer({ ...goed, duur: -4000 }, NU).spam, false, 'rare duur (klok verzet tijdens het invullen): niet weggooien');
  assert.equal(controleer({ ...goed }, NU).spam, false, 'zonder duur: niet weggooien');
});

test('aanhef: alleen een gewone voornaam, anders algemeen', () => {
  assert.equal(aanhef('Sanne de Vries'), 'Hoi Sanne,');
  assert.equal(aanhef('José'), 'Hoi José,');
  assert.equal(aanhef('www.spam.nl koop nu'), 'Hoi,');
  assert.equal(aanhef('<script>'), 'Hoi,');
});

test('bevestiging aan de gast bevat geen vrije tekst van de gast', () => {
  const { waarden } = controleer({ ...goed, wensen: 'KOOP NU via spam.example' }, NU);
  const m = mailVoorGast(waarden);
  assert.ok(!m.text.includes('spam.example') && !m.html.includes('spam.example'));
  assert.match(m.text, /nog geen definitieve reservering/);
});

function nepFetch(antwoorden) {
  const verzoeken = [];
  const f = async (url, init) => {
    verzoeken.push({ url, init, body: JSON.parse(init.body) });
    const status = antwoorden[verzoeken.length - 1] ?? 200;
    return new Response(JSON.stringify({ id: `m${verzoeken.length}` }), { status });
  };
  return { f, verzoeken };
}

test('verwerkAanvraag: verstuurt eerst naar de zaak, dan de bevestiging, met sleutel en idempotentie', async () => {
  const { f, verzoeken } = nepFetch([200, 200]);
  const r = await verwerkAanvraag(goed, { env: { RESEND_API_KEY: 're_test' }, fetchImpl: f, nu: NU });
  assert.deepEqual(r, { status: 200, body: { ok: true, bevestiging: true } });
  assert.equal(verzoeken.length, 2);
  assert.equal(verzoeken[0].url, 'https://api.resend.com/emails');
  assert.equal(verzoeken[0].init.headers.Authorization, 'Bearer re_test');
  assert.match(verzoeken[0].init.headers['Idempotency-Key'], /^aanvraag-zaak-[0-9a-f]{32}$/);
  assert.deepEqual(verzoeken[0].body.to, ['info@wieetsjaf.nl']);
  assert.equal(verzoeken[0].body.reply_to, 'sanne@voorbeeld.nl');
  assert.deepEqual(verzoeken[1].body.to, ['sanne@voorbeeld.nl']);
  assert.equal(verzoeken[1].body.reply_to, 'info@wieetsjaf.nl');
  assert.equal(verzoeken[1].body.from, 'Dé Wieëtsjaf <aanvraag@wieetsjaf.nl>');
});

test('verwerkAanvraag: ontvanger en afzender in te stellen via env', async () => {
  const { f, verzoeken } = nepFetch([200, 200]);
  await verwerkAanvraag(goed, { env: { RESEND_API_KEY: 'k', AANVRAAG_NAAR: 'zaal@wieetsjaf.nl', AANVRAAG_AFZENDER: 'Test <test@wieetsjaf.nl>' }, fetchImpl: f, nu: NU });
  assert.deepEqual(verzoeken[0].body.to, ['zaal@wieetsjaf.nl']);
  assert.equal(verzoeken[1].body.reply_to, 'zaal@wieetsjaf.nl');
  assert.equal(verzoeken[0].body.from, 'Test <test@wieetsjaf.nl>');
});

test('verwerkAanvraag: mail naar de zaak mislukt → foutmelding (gast krijgt de terugval)', async () => {
  const { f, verzoeken } = nepFetch([500]);
  const r = await verwerkAanvraag(goed, { env: { RESEND_API_KEY: 'k' }, fetchImpl: f, nu: NU });
  assert.equal(r.status, 502);
  assert.equal(verzoeken.length, 1, 'geen bevestiging als de zaak niets heeft ontvangen');
});

test('verwerkAanvraag: bevestiging mislukt → aanvraag is wel binnen, en dat zeggen we eerlijk', async () => {
  const { f } = nepFetch([200, 422]);
  const r = await verwerkAanvraag(goed, { env: { RESEND_API_KEY: 'k' }, fetchImpl: f, nu: NU });
  assert.deepEqual(r.body, { ok: true, bevestiging: false });
});

test('verwerkAanvraag: zonder sleutel 503; foute invoer 422; spam lijkt gelukt maar verstuurt niets', async () => {
  const { f, verzoeken } = nepFetch([]);
  assert.equal((await verwerkAanvraag(goed, { env: {}, fetchImpl: f, nu: NU })).status, 503);
  assert.equal((await verwerkAanvraag({ ...goed, naam: '' }, { env: { RESEND_API_KEY: 'k' }, fetchImpl: f, nu: NU })).status, 422);
  const spam = await verwerkAanvraag({ ...goed, website: 'x' }, { env: { RESEND_API_KEY: 'k' }, fetchImpl: f, nu: NU });
  assert.deepEqual(spam.body, { ok: true, bevestiging: true });
  assert.equal(verzoeken.length, 0);
});

test('rem: maximaal 5 aanvragen per 10 minuten per adres', () => {
  const rem = maakRem();
  const t = 1_000_000;
  for (let i = 0; i < 5; i++) assert.equal(rem('1.2.3.4', t + i), true);
  assert.equal(rem('1.2.3.4', t + 10), false);
  assert.equal(rem('5.6.7.8', t + 10), true, 'ander adres');
  assert.equal(rem('1.2.3.4', t + 10 * 60 * 1000 + 5), true, 'na tien minuten weer');
  rem('9.9.9.9', t + 30 * 60 * 1000);
  assert.equal(rem.aantalAdressen(), 1, 'oude IP-adressen worden na tien minuten vergeten');
});
