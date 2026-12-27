import test from 'node:test';
import assert from 'node:assert/strict';
import { bepaalHerkomst, metHerkomst, naamInRapport } from '../../js/lib/herkomst-regels.js';

const S = 'https://www.wieetsjaf.nl/arrangementen/alpine-gondel-dining/';
const naam = (q, ref) => bepaalHerkomst(S + q, ref).naam;

test('campagnelinks: bron, advertentie en campagne in één leesbare naam', () => {
  assert.equal(naam('?utm_source=nieuwsbrief&utm_medium=email&utm_campaign=2026-12-gondel-bites'), 'nieuwsbrief-2026-12-gondel-bites');
  assert.equal(naam('?utm_source=ig&utm_medium=paid&utm_campaign=Gondel%20Bites'), 'instagram-advertentie-gondel-bites');
  assert.equal(naam('?utm_source=fb&utm_medium=paid_social&utm_campaign=gondel&fbclid=abc'), 'facebook-advertentie-gondel');
  assert.equal(naam('?utm_source=ig&utm_medium=social&utm_content=link_in_bio&fbclid=abc'), 'instagram');
  assert.equal(naam('?utm_source=google&utm_medium=cpc'), 'google-advertentie');
});

test('klik-ID’s: alleen dát ze er zijn telt, de waarde komt nergens terug', () => {
  assert.equal(naam('?gclid=GEHEIM'), 'google-advertentie');
  assert.equal(naam('?fbclid=GEHEIM'), 'facebook-of-instagram');
  assert.equal(naam('?fbclid=GEHEIM', 'https://l.instagram.com/'), 'instagram');
  assert.equal(naam('?fbclid=GEHEIM', 'https://lm.facebook.com/'), 'facebook');
});

test('gewone verwijzingen: bekende sites bij naam, andere met hun domein', () => {
  assert.equal(naam('', 'https://www.google.com/'), 'google');
  assert.equal(naam('', 'https://www.google.nl/'), 'google');
  assert.equal(naam('', 'https://mail.google.com/'), 'e-mail');
  assert.equal(naam('', 'android-app://com.google.android.gm/'), 'e-mail');
  assert.equal(naam('', 'https://www.tripadvisor.nl/'), 'tripadvisor');
  assert.equal(naam('', 'https://www.visitzuidlimburg.nl/eten'), 'visitzuidlimburg.nl');
  assert.equal(naam('', 'https://nepgoogle.example/'), 'nepgoogle.example');
});

test('eigen site, Guestplan en Stripe tellen niet als bron; zonder verwijzing is de herkomst onbekend', () => {
  for (const ref of ['', 'https://www.wieetsjaf.nl/menukaart/', 'https://wieetsjaf.pages.dev/', 'https://widget.guestplan.com/', 'https://checkout.stripe.com/', 'onzin']) assert.equal(naam('', ref), '', ref);
});

test('vreemde invoer wordt een korte, veilige naam', () => {
  assert.equal(naam('?utm_source=%3Cscript%3Ealert(1)%3C/script%3E'), 'script-alert-1-script');
  assert.ok(naam(`?utm_source=${'a'.repeat(300)}&utm_campaign=${'b'.repeat(300)}`).length <= 80);
  assert.equal(naam('?utm_source=%20'), '');
});

test('een campagnelink gaat voor, een gewone verwijzing niet', () => {
  assert.equal(bepaalHerkomst(`${S}?utm_source=ig`).zeker, true);
  assert.equal(bepaalHerkomst(S, 'https://www.google.nl/').zeker, false);
});

test('naam in het rapport: alles via de site begint met website, een nieuwsbrief of advertentie houdt zijn eigen naam', () => {
  assert.equal(naamInRapport(naam('')), 'website');
  assert.equal(naamInRapport(naam('', 'https://www.google.nl/')), 'website-via-google');
  assert.equal(naamInRapport(naam('?utm_source=ig&utm_medium=social&utm_content=link_in_bio&fbclid=abc')), 'website-via-instagram');
  assert.equal(naamInRapport(naam('?fbclid=abc')), 'website-via-facebook-of-instagram');
  assert.equal(naamInRapport(naam('', 'https://www.visitzuidlimburg.nl/eten')), 'website-via-visitzuidlimburg.nl');
  assert.equal(naamInRapport(naam('?utm_source=newsletter&utm_campaign=2026-12-gondel-bites')), 'nieuwsbrief-2026-12-gondel-bites');
  assert.equal(naamInRapport(naam('?utm_source=ig&utm_medium=paid&utm_campaign=gondel')), 'instagram-advertentie-gondel');
  assert.equal(naamInRapport(naam('?gclid=abc')), 'google-advertentie');
  assert.ok(naamInRapport(naam(`?utm_source=${'a'.repeat(300)}&utm_campaign=${'b'.repeat(300)}`)).length <= 80);
});

test('metHerkomst: alleen in Guestplan-links, en nooit over een bestaande bron heen', () => {
  assert.equal(metHerkomst('https://widget.guestplan.com/?id=C8H5hB50abc&locale=nl', 'instagram'), 'https://widget.guestplan.com/?id=C8H5hB50abc&locale=nl&referral=instagram');
  assert.equal(metHerkomst('https://guestplan.io/?i=abc', 'google'), 'https://guestplan.io/?i=abc&referral=google');
  assert.equal(metHerkomst('https://guestplan.io/?i=abc&referral=nieuwsbrief', 'google'), 'https://guestplan.io/?i=abc&referral=nieuwsbrief');
  assert.equal(metHerkomst('https://www.wieetsjaf.nl/reserveren/', 'google'), 'https://www.wieetsjaf.nl/reserveren/');
  assert.equal(metHerkomst('https://guestplan.io/?i=abc', ''), 'https://guestplan.io/?i=abc');
});
