// Zoeken in de prinsen aan de muur (js/lib/prinsen-zoek.js) en de gegevens zelf (data/prinsen.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kaal, plekAanDeMuur, plekInWoorden, zoekPrins } from '../../js/lib/prinsen-zoek.js';

const data = JSON.parse(fs.readFileSync(new URL('../../data/prinsen.json', import.meta.url), 'utf8'));
const prinsen = data.prinsen.map(([jaren, naam]) => ({ jaren: jaren.split('-').map(Number), naam }));
const namen = (vraag) => zoekPrins(prinsen, vraag).treffers.map((i) => prinsen[i].naam);
const soort = (vraag) => zoekPrins(prinsen, vraag).soort;

test('op jaar: precies één prins, ook in het tweede jaar van een prins die twee jaar bleef', () => {
  assert.equal(namen('1983').length, 1);
  assert.deepEqual(namen('1953'), namen('1954'));
  assert.equal(soort('1983'), 'raak');
});

test('op naam: accenten, hoofdletters en volgorde maken niet uit', () => {
  const [, naam] = data.prinsen.find(([, n]) => /^P\u00e9 /.test(n));
  assert.ok(namen(kaal(naam)).includes(naam));
  assert.ok(namen(naam.split(' ').reverse().join(' ')).includes(naam));
  assert.ok(namen('BUCK').length > 1, 'één achternaam kan vaker aan de muur hangen');
  assert.deepEqual(namen('uck'), [], 'midden in een naam telt niet');
});

test('op naam: f of v, ij of y, je vindt dezelfde prinsen', () => {
  assert.deepEqual(namen('quaedvlieg'), namen('quaedflieg'));
  assert.ok(namen('quaedvlieg').some((n) => n.endsWith('flieg')) && namen('quaedvlieg').some((n) => n.endsWith('vlieg')));
  const [, y] = data.prinsen.find(([, n]) => /y/.test(n));
  assert.ok(namen(y.replace('y', 'ij')).includes(y));
  const [, ij] = data.prinsen.find(([, n]) => /ij/.test(n));
  assert.ok(namen(ij.replace('ij', 'y')).includes(ij) && namen(ij.slice(0, ij.indexOf('ij') + 1)).includes(ij));
});

test('een half jaartal laat de muur alvast oplichten', () => {
  assert.equal(soort('198'), 'deel');
  assert.equal(namen('198').length, 10);
  assert.equal(soort('19'), 'deel', 'het begin van een jaartal is nog geen kort jaartal');
  assert.equal(soort('20'), 'deel');
  assert.equal(soort('23-04-198'), 'deel');
});

test('een jaartal zoals mensen het typen', () => {
  const [[goed]] = [namen('1983')];
  for (const v of ['1983.', ' 1983 ', '19 83', '83', "'83", '\u201983', '23-04-1983', '23/4/1983', 'prins 1983', `1983 ${goed}`, `${goed} (1983)`]) assert.deepEqual(namen(v), [goed], v);
  for (const v of ['1953-1954', '1953 en 1954', '1953 1954', '54']) assert.deepEqual(namen(v), namen('1953'), v);
  assert.deepEqual(namen('04'), namen('2004'));
  assert.equal(soort("'43"), 'oorlog');
  assert.equal(soort('31'), 'eerder', 'geboren in 1931, niet in 2031');
});

test('een naam zoals mensen hem typen: leestekens, voorletters en de spelling maken niet uit', () => {
  const streep = data.prinsen.map(([, n]) => n).find((n) => /^\w+-\w+ \w+$/.test(n)), [voor, achter] = streep.split(' ');
  for (const v of [`${achter}, ${voor}`, `${achter}.`, `${voor.split('-').map((x) => `${x[0]}.`).join('')} ${achter}`, `prins ${voor} ${achter}`]) assert.ok(namen(v).includes(streep), v);
  const umlaut = data.prinsen.map(([, n]) => n).find((n) => /\u00f6/.test(n)), kort = umlaut.split(' ').at(-1);
  for (const v of [kort, kort.replace('\u00f6', 'o'), kort.replace('\u00f6', 'oe')]) assert.ok(namen(v).includes(umlaut), v);
  const ck = data.prinsen.map(([, n]) => n).find((n) => /ck/.test(n)).split(' ').at(-1);
  assert.deepEqual(namen(ck.replace('ck', 'kk')), namen(ck));
  // Letter voor letter typen: onderweg nooit 'niet gevonden'
  for (const [, n] of data.prinsen) { const a = n.split(' ').at(-1); for (let i = 2; i <= a.length; i++) assert.ok(namen(a.slice(0, i)).includes(n), `${a.slice(0, i)} hoort ${n} te vinden`); }
});

test('een jaar zonder prins krijgt een uitleg', () => {
  for (const [jaar, uitleg] of [['1943', 'oorlog'], ['1940', 'oorlog'], ['1945', 'oorlog'], ['2021', 'corona'], ['2022', 'corona'], ['1920', 'eerder'], ['2099', 'later'], ['19831', 'geen']]) assert.equal(soort(jaar), uitleg, jaar);
});

test('nog niets te zoeken, of niemand gevonden', () => {
  assert.equal(soort(''), 'leeg');
  assert.equal(soort('b'), 'leeg');
  assert.equal(soort('-'), 'leeg');
  assert.equal(soort('prins'), 'leeg');
  assert.equal(soort('zzz'), 'geen');
});

test('de lijst loopt op, zonder dubbele jaren', () => {
  const jaren = prinsen.flatMap((p) => p.jaren);
  assert.deepEqual(jaren, [...new Set(jaren)].sort((a, b) => a - b));
  assert.ok(prinsen.every(({ naam }) => naam === '' || (naam.trim() === naam && naam.includes(' '))), 'een hele naam, of leeg voor wie er liever niet bij staat');
});

test('wie er liever niet bij staat (lege naam), vind je alleen op zijn jaar', () => {
  const lijst = [{ jaren: [1937], naam: 'Jan Jansen' }, { jaren: [1938], naam: '' }];
  assert.deepEqual(zoekPrins(lijst, '1938'), { soort: 'raak', treffers: [1] });
  assert.deepEqual(zoekPrins(lijst, 'jansen').treffers, [0]);
  for (const vraag of ['naam', 'weggelaten', 'ja']) assert.ok(!zoekPrins(lijst, vraag).treffers.includes(1), vraag);
});

test('de plek aan de muur: rechtsboven begint het, naast de tv springt het over', () => {
  const r = data.kolommenRechts;
  assert.deepEqual(plekAanDeMuur(0, r), { kolom: 1, rij: 1, kant: 'rechts', vanaf: r });
  assert.deepEqual(plekAanDeMuur(3 * r - 1, r), { kolom: r, rij: 3, kant: 'rechts', vanaf: 1 });
  assert.deepEqual(plekAanDeMuur(3 * r, r), { kolom: r + 1, rij: 1, kant: 'links', vanaf: 1 });
  assert.equal(plekInWoorden(3 * r, r), 'In de zaak: bovenste rij, direct links van de tv');
  assert.equal(plekInWoorden(3 * r + 7, r), 'In de zaak: middelste rij, 3e lijst links van de tv');
});
