// Unittests voor het aanmelden voor de nieuwsbrief (api/lib/nieuwsbrief.mjs). Er wordt niets verstuurd.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { controleerAanmelding, schoneVoornaam, bevestigMail, bevestigBericht, maakCode, hashCode, CODE, GELDIG_UREN } from '../../api/lib/nieuwsbrief.mjs';
import { nieuwsbriefEndpoint } from '../../src/templates/nieuwsbrief.mjs';

test('endpoint: lokaal de dev-server (verstuurt niets), online de Supabase-functie', () => {
  const integraties = { nieuwsbrief: { aanmeldEndpoint: 'https://voorbeeld.supabase.co/functions/v1/nieuwsbrief-aanmelden' } };
  assert.equal(nieuwsbriefEndpoint({ basisUrl: 'http://localhost:4322', integraties }), '/api/nieuwsbrief-aanmelden');
  assert.equal(nieuwsbriefEndpoint({ basisUrl: 'https://jelger1.github.io/de-wieetsjaf', integraties }), integraties.nieuwsbrief.aanmeldEndpoint);
  assert.equal(nieuwsbriefEndpoint({ basisUrl: 'https://www.wieetsjaf.nl', integraties }), integraties.nieuwsbrief.aanmeldEndpoint);
});

test('het endpoint in data/integraties.json hoort bij hetzelfde Supabase-project als de rest', () => {
  const integraties = JSON.parse(fs.readFileSync(new URL('../../data/integraties.json', import.meta.url), 'utf8'));
  const supabase = JSON.parse(fs.readFileSync(new URL('../../data/supabase.json', import.meta.url), 'utf8'));
  assert.equal(integraties.nieuwsbrief.aanmeldEndpoint, `${supabase.url}/functions/v1/nieuwsbrief-aanmelden`);
});

test('controleer: goed adres in kleine letters, voornaam alleen als het een naam is', () => {
  const { waarden, fouten, spam } = controleerAanmelding({ email: '  Anouk@Voorbeeld.NL ', voornaam: ' Anouk  Bos', website: '', duur: 8000 });
  assert.deepEqual(fouten, {});
  assert.equal(spam, false);
  assert.deepEqual(waarden, { email: 'anouk@voorbeeld.nl', voornaam: 'Anouk' });
  assert.equal(schoneVoornaam('Anne-Marie'), 'Anne-Marie');
  assert.equal(schoneVoornaam('<b>Hoi</b>'), '');
  assert.equal(schoneVoornaam('https://spam.example'), '');
  assert.equal(schoneVoornaam(''), '');
});

test('controleer: lege of foute adressen geven een duidelijke melding', () => {
  assert.equal(controleerAanmelding({}).fouten.email, 'Vul je e-mailadres in.');
  assert.match(controleerAanmelding({ email: 'anouk@voorbeeld' }).fouten.email, /klopt niet/);
  assert.match(controleerAanmelding({ email: 'a b@voorbeeld.nl' }).fouten.email, /klopt niet/);
  assert.match(controleerAanmelding({ email: `${'a'.repeat(120)}@voorbeeld.nl` }).fouten.email, /klopt niet/);
  assert.match(controleerAanmelding({ email: 'anouk@voorbeeld.nl', voornaam: 'x'.repeat(41) }).fouten.voornaam, /maximaal 40/);
  assert.deepEqual(controleerAanmelding(null).fouten, { email: 'Vul je e-mailadres in.' });
});

test('spam: verborgen veld of te snel verstuurd; geen duur telt niet als spam', () => {
  const basis = { email: 'anouk@voorbeeld.nl' };
  assert.equal(controleerAanmelding({ ...basis, website: 'http://spam' }).spam, true);
  assert.equal(controleerAanmelding({ ...basis, duur: 300 }).spam, true);
  assert.equal(controleerAanmelding({ ...basis, duur: 4000 }).spam, false);
  assert.equal(controleerAanmelding({ ...basis, duur: -50 }).spam, false);
  assert.equal(controleerAanmelding(basis).spam, false);
});

test('code: 43 tekens, steeds anders; alleen de hash gaat de database in', async () => {
  const a = maakCode();
  const b = maakCode();
  assert.match(a, CODE);
  assert.notEqual(a, b);
  const h = await hashCode(a);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(h, await hashCode(a));
  assert.ok(!h.includes(a));
});

test('bevestigingsmail: knop met de link, geldigheid, geen vrije tekst van de bezoeker', () => {
  const link = 'https://jelger1.github.io/de-wieetsjaf/nieuwsbrief/bevestigen/?a=abc';
  const m = bevestigMail({ voornaam: 'Anouk', link });
  assert.equal(m.onderwerp, 'Bevestig je aanmelding voor de nieuwsbrief');
  assert.match(m.text, /^Hoi Anouk,/);
  assert.ok(m.text.includes(link));
  assert.ok(m.html.includes(`href="${link}"`));
  assert.match(m.html, /Ja, ik wil de nieuwsbrief/);
  assert.match(m.text, new RegExp(`werkt ${GELDIG_UREN / 24} dagen`));
  assert.match(m.text, /Zonder bevestiging sturen we je niets/);
  // van een rare 'voornaam' komt hooguit één woord in de aanhef, nooit een link of html
  const raar = bevestigMail({ voornaam: 'Klik hier: http://nep.example', link });
  assert.match(raar.text, /^Hoi Klik,/);
  assert.ok(!raar.html.includes('nep.example') && !raar.text.includes('nep.example'));
  assert.match(bevestigMail({ voornaam: '<script>', link }).text, /^Hoi,/);
});

test('bericht voor Resend: afzender nieuwsbrief@, antwoorden naar info@, tag', () => {
  const b = bevestigBericht({ email: 'anouk@voorbeeld.nl', voornaam: '', link: 'https://x/?a=1' });
  assert.equal(b.from, 'Dé Wieëtsjaf <nieuwsbrief@wieetsjaf.nl>');
  assert.deepEqual(b.to, ['anouk@voorbeeld.nl']);
  assert.equal(b.reply_to, 'info@wieetsjaf.nl');
  assert.deepEqual(b.tags, [{ name: 'soort', value: 'nieuwsbrief_bevestigen' }]);
  assert.equal(bevestigBericht({ email: 'a@b.nl', link: 'x', env: { NIEUWSBRIEF_AFZENDER: 'Test <t@wieetsjaf.nl>' } }).from, 'Test <t@wieetsjaf.nl>');
});
