// De prinsen aan de muur (/prinsen/): zoeken op jaar of naam. Het licht gaat uit, behalve boven wie je zoekt.
// Zonder JavaScript staat de hele muur er gewoon, met het jaar onder elke lijst.
import { jarenInWoorden, plekInWoorden, zoekPrins } from '../lib/prinsen-zoek.js';
import { deel } from './delen.js';
import { meet } from './meten.js';

const FOTOS = new URL('../../assets/images/prinsen/', import.meta.url); // de grote portretten, 1983.webp
const muur = document.querySelector('[data-muur]');
const veld = document.querySelector('[data-prinszoek]');
const DOORGEEF = 'wieetsjaf-prins';
if (muur && veld) begin();

// Het zoekveld op Over ons. Wat je typt (vaak je geboortejaar), komt nergens in het adres te staan: dan kan het ook niet in de
// bezoekcijfers of bij Meta terechtkomen. Het gaat mee in de sessieopslag van dit tabblad, en de muur haalt het daar meteen weg.
document.querySelector('[data-naar-muur]')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const vraag = e.target.querySelector('input').value.trim();
  let mee = '';
  try { sessionStorage.setItem(DOORGEEF, vraag); } catch { mee = `#zoek=${encodeURIComponent(vraag)}`; } // opslag geblokkeerd: dan is er ook geen toestemming voor Meta
  location.href = e.target.action + mee;
});

function begin() {
  const schuif = document.querySelector('[data-muurschuif]');
  const kaart = document.querySelector('[data-prinskaart]');
  const kaartdeel = (naam) => kaart.querySelector(`[data-kaart="${naam}"]`);
  const kolommenRechts = Number(muur.dataset.kolommenRechts);
  const lijsten = [...muur.querySelectorAll('.portret')];
  const opLijst = (a) => a.querySelector('.portret__naam').textContent;
  const prinsen = lijsten.map((a) => ({ jaren: a.dataset.jaren.split('-').map(Number), naam: 'zonderNaam' in a.dataset ? '' : opLijst(a) }));
  const rustig = matchMedia('(prefers-reduced-motion: reduce)');
  let treffers = [], nu = -1, gemeten = '';

  const eerste = prinsen[0], laatste = prinsen.at(-1);
  const wie = ({ naam }) => (naam ? `${naam}, ` : ''); // van wie er liever niet bij staat, is de naam leeg
  const daarna = (jaar) => { const p = prinsen.find(({ jaren }) => jaren[0] > jaar); return `De eerste daarna was ${wie(p)}in ${p.jaren[0]}.`; };
  const UITLEG = {
    leeg: ['Wie hangt hier?', 'Je kunt ook op een lijst aan de muur tikken.'],
    deel: ['Typ het hele jaar', 'Bijvoorbeeld 1983.'],
    oorlog: ['Geen prins', `In de oorlog is er geen stadsprins uitgeroepen. ${daarna(1945)}`],
    corona: ['Geen prins', `In 2021 en 2022 is er geen nieuwe stadsprins uitgeroepen. ${daarna(2022)}`],
    eerder: ['Geen prins', `De eerste prins in de lijst is ${wie(eerste)}van ${eerste.jaren[0]}.`],
    later: ['Nog niet in de lijst', `De laatste prins in de lijst is ${wie(laatste)}van ${laatste.jaren.at(-1)}.`],
    geen: ['Niet gevonden', 'Probeer alleen de achternaam, of een jaar.'],
  };

  function teken(soort) {
    const i = treffers[nu], prins = prinsen[i];
    muur.classList.toggle('zoekt', treffers.length > 0);
    muur.classList.toggle('met-spot', treffers.length > 0 && treffers.length <= 9);
    lijsten.forEach((a, n) => {
      a.classList.toggle('raak', treffers.includes(n));
      if (n === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    hang(i);
    kaartdeel('jaar').textContent = prins ? prins.jaren.join('–') : '?';
    kaartdeel('naam').textContent = prins ? opLijst(lijsten[i]) : UITLEG[soort][0];
    kaartdeel('regel').textContent = prins ? `Stadsprins in ${jarenInWoorden(prins.jaren)}` : UITLEG[soort][1];
    kaartdeel('plek').textContent = prins ? plekInWoorden(i, kolommenRechts) : '';
    kaartdeel('teller').textContent = treffers.length > 1 ? `${nu + 1} van ${treffers.length}` : `${i + 1} van ${prinsen.length}`;
    kaartdeel('hoorbaar').textContent = prins && treffers.length > 1 ? `${nu + 1} van ${treffers.length}` : '';
    kaartdeel('zomaar').hidden = Boolean(prins);
    kaartdeel('blader').hidden = !prins;
    kaartdeel('stuur').hidden = !prins?.naam;
    // Het jaar staat niet in het adres (zie bovenaan). De browser onthoudt het zelf, voor als je herlaadt of terugkomt
    const adres = new URL(location.href);
    adres.searchParams.delete('zoek');
    adres.hash = '';
    try { history.replaceState({ ...history.state, prins: prins ? prins.jaren[0] : veld.value }, '', adres); } catch { /* Safari: te vaak achter elkaar */ }
    if (treffers.length) inBeeld(lijsten[prins ? i : treffers.at(-1)]);
  }

  /** Het grote portret: meteen het kleine van de muur (dat is er al), en daaroverheen de scherpe foto zodra die binnen is. */
  function hang(i) {
    const groot = kaartdeel('foto'), scherp = kaartdeel('scherp'), klein = lijsten[i]?.querySelector('.met-foto');
    groot.classList.toggle('met-foto', Boolean(klein));
    groot.style.cssText = klein ? klein.style.cssText : '';
    scherp.hidden = true;
    if (!klein) return;
    const foto = new Image();
    foto.src = `${FOTOS.pathname}${prinsen[i].jaren[0]}.webp`;
    foto.decode().then(() => { if (treffers[nu] === i) { scherp.src = foto.src; scherp.hidden = false; } }).catch(() => {});
  }

  /** Op een smal scherm schuift de muur; dan komt de lijst in het midden. */
  function inBeeld(lijst) {
    const v = lijst.getBoundingClientRect(), s = schuif.getBoundingClientRect();
    if (schuif.scrollWidth > schuif.clientWidth + 1) schuif.scrollBy({ left: v.left + v.width / 2 - s.left - s.width / 2, behavior: rustig.matches ? 'auto' : 'smooth' });
  }

  function zoek() {
    const uit = zoekPrins(prinsen, veld.value);
    treffers = uit.treffers;
    nu = uit.soort === 'raak' ? 0 : -1;
    teken(uit.soort);
    if (uit.soort !== 'leeg' && uit.soort !== 'deel' && uit.soort !== gemeten) meet('prins_gezocht', { uitkomst: uit.soort });
    gemeten = uit.soort;
  }

  /** Eén prins kiezen: door op zijn lijst te tikken, te bladeren, of met een link naar zijn jaar. */
  function kies(i) {
    if (treffers.includes(i) && nu >= 0) nu = treffers.indexOf(i);
    else { treffers = [i]; nu = 0; veld.value = prinsen[i].jaren[0]; }
    teken('raak');
  }

  /** Vorige of volgende: langs wie er gevonden is, en is dat er één, dan jaar voor jaar langs de hele muur. */
  function blader(stap) {
    if (treffers.length > 1) kies(treffers[(nu + stap + treffers.length) % treffers.length]);
    else kies((treffers[0] + stap + prinsen.length) % prinsen.length);
  }

  /** Een doorgestuurde link: /prinsen/#zoek=1983 of #zoek=jansen (?zoek= werkt ook). Een lijst zelf linkt naar #1983. */
  function vanLink() {
    let vraag = location.hash.match(/^#(?:zoek=(.+)|(\d{4}))$/)?.slice(1).find(Boolean) || ''; // #inhoud en #na-de-muur zijn geen vraag
    try { vraag = decodeURIComponent(vraag); } catch { vraag = ''; }
    return vraag || new URLSearchParams(location.search).get('zoek') || '';
  }

  /** Wat je net op Over ons typte. Eén keer lezen, dan is het weg. */
  function vanOverOns() {
    try { const vraag = sessionStorage.getItem(DOORGEEF); sessionStorage.removeItem(DOORGEEF); return vraag; } catch { return ''; }
  }

  function zoekNaar(vraag) {
    if (!vraag) return;
    veld.value = vraag;
    zoek();
  }

  const naarKaart = (block) => kaart.scrollIntoView({ block, behavior: rustig.matches ? 'auto' : 'smooth' });

  veld.addEventListener('input', zoek);
  // Enter op een telefoon: toetsenbord weg, en de lijst met de hele muur eronder in beeld
  veld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (matchMedia('(pointer: coarse)').matches) { veld.blur(); naarKaart('start'); } } });
  muur.addEventListener('click', (e) => {
    const lijst = e.target.closest('.portret');
    if (!lijst || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // met Ctrl of Cmd: in een nieuw tabblad
    e.preventDefault();
    kies(lijsten.indexOf(lijst));
    naarKaart('nearest');
  });
  kaart.addEventListener('click', (e) => {
    const knop = e.target.closest('button');
    if (!knop) return;
    if (knop.dataset.blader) blader(Number(knop.dataset.blader));
    else if (knop.dataset.kaart === 'stuur') stuur(knop, prinsen[treffers[nu]]);
    else { kies(Math.floor(Math.random() * prinsen.length)); kaart.querySelector('[data-blader="1"]').focus({ preventScroll: true }); }
  });

  function stuur(knop, prins) {
    deel(knop, `${prins.naam} was in ${jarenInWoorden(prins.jaren)} carnavalsprins van Kerkrade. Zijn portret hangt aan de muur bij Dé Wieëtsjaf.`, `/prinsen/#zoek=${prins.jaren[0]}`, 'prins');
  }

  addEventListener('hashchange', () => zoekNaar(vanLink()));
  const meegegeven = vanOverOns();
  zoekNaar(vanLink() || meegegeven || history.state?.prins || veld.value); // na herladen zet de browser soms zelf terug wat er stond
}
