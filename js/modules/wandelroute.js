// Wandelroute volgen: de kaart beweegt mee met de stap die je leest, of met waar je loopt (alleen als je daarom vraagt).
// Je locatie blijft in de browser en gaat nergens heen.
import { gelopen, opKaart, plekOpRoute, puntNa, stapBij } from '../lib/route-volgen.js';

const el = document.querySelector('[data-routekaart]');
const k = JSON.parse(document.querySelector('[data-routegegevens]').textContent);
const raam = el.querySelector('.routekaart__raam'); const vel = el.querySelector('.routekaart__vel');
const ik = el.querySelector('[data-ik]'); const stand = el.querySelector('.routekaart__stand'); const nuLijn = el.querySelector('.routelijn--nu');
const stappen = [...document.querySelectorAll('.routestap')]; const punten = [...el.querySelectorAll('[data-punt]')]; const pijlen = [...el.querySelectorAll('[data-na]')];
const meters = gelopen(k.route); const starts = k.stappen.map((i) => meters[i]);
const volgKnop = el.querySelector('[data-volg]'); const loopKnop = el.querySelector('[data-proefloop]');
let beeld = { x: k.w / 2, y: k.h / 2, s: 1 }; let stap = -1; let volgt = false; let langs = null; let wacht = null; let loop = null; let eigen = false;

const kleinst = () => Math.min(raam.clientWidth / k.w, raam.clientHeight / k.h); const GROOTST = 3.2;
function zet(n, vlot = true) {
  const b = raam.clientWidth; const h = raam.clientHeight; const s = Math.max(kleinst(), Math.min(GROOTST, n.s));
  const klem = (v, maat, r) => (maat * s <= r ? maat / 2 : Math.max(r / 2 / s, Math.min(maat - r / 2 / s, v)));
  beeld = { s, x: klem(n.x, k.w, b), y: klem(n.y, k.h, h) };
  vel.classList.toggle('is-vlot', vlot); raam.classList.toggle('is-dicht', s > 0.75);
  vel.style.setProperty('--s', s); vel.style.transform = `translate(${b / 2 - beeld.x * s}px, ${h / 2 - beeld.y * s}px) scale(${s})`;
}
function pas(p, ruimte = 60, max = 1.7) {
  const xs = p.map((q) => q[0]); const ys = p.map((q) => q[1]); const x0 = Math.min(...xs); const x1 = Math.max(...xs); const y0 = Math.min(...ys); const y1 = Math.max(...ys);
  zet({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: Math.min(max, raam.clientWidth / (x1 - x0 + ruimte * 2), raam.clientHeight / (y1 - y0 + ruimte * 2)) });
}
const deel = (n) => k.route.slice(k.stappen[n], (k.stappen[n + 1] ?? k.route.length - 1) + 1);
const heel = () => pas(k.route, 70);

function kies(n, kaart = true) {
  if (n !== stap) {
    stap = n;
    stappen.forEach((s, i) => (i === n ? s.setAttribute('aria-current', 'step') : s.removeAttribute('aria-current')));
    punten.forEach((p) => p.classList.toggle('is-nu', Number(p.dataset.punt) === n));
    pijlen.forEach((p) => p.classList.toggle('is-nu', n >= 0 && Number(p.dataset.na) >= starts[n] && Number(p.dataset.na) < (starts[n + 1] ?? Infinity)));
    nuLijn.setAttribute('d', n < 0 ? '' : `M${deel(n).map((p) => p.join(' ')).join('L')}`);
  }
  if (kaart && n >= 0) pas(deel(n));
}
const zeg = (t) => { stand.hidden = !t; if (stand.textContent !== t) stand.textContent = t; };

// De stap die je leest: de laatste waarvan de bovenkant voorbij de leeslijn is
function leesStap() {
  if (volgt || eigen) return;
  const telefoon = getComputedStyle(el).getPropertyValue('--telefoon').trim() === '1';
  // Naast de kaart schuift de leeslijn mee van boven naar onder, zodat ook de eerste en de laatste stap aan de beurt komen
  const kaart = el.getBoundingClientRect(); const lijst = stappen[0].parentElement.getBoundingClientRect();
  const deelweg = Math.max(0, Math.min(1, (kaart.top - lijst.top) / Math.max(1, lijst.height - kaart.height)));
  const lijn = telefoon ? kaart.bottom + 90 : kaart.top + 60 + deelweg * (kaart.height - 120);
  // Nog niet bij de stappen: dan staat de hele route in beeld
  if (telefoon ? kaart.top > 8 : lijst.top > innerHeight * 0.4) { if (stap !== -1) { kies(-1); heel(); } return; }
  let n = 0; stappen.forEach((s, i) => { if (s.getBoundingClientRect().top <= lijn) n = i; });
  if (n !== stap) kies(n);
}
let bezig = false;
addEventListener('scroll', () => { eigen = false; if (!bezig) { bezig = true; requestAnimationFrame(() => { bezig = false; leesStap(); }); } }, { passive: true });

function hier([x, y]) {
  ik.hidden = false; ik.style.left = `${x / k.w * 100}%`; ik.style.top = `${y / k.h * 100}%`;
  const p = plekOpRoute(k.route, meters, [x, y], langs);
  if (p.afstand > 45) { zeg(p.afstand > 3000 ? 'Je bent nog niet in de buurt van de route.' : `Je bent ongeveer ${Math.round(p.afstand / 10) * 10} meter van de route.`); if (p.afstand < 600) pas([[x, y], puntNa(k.route, meters, p.langs)], 60, 2); else heel(); return; }
  langs = p.langs; const n = stapBij(starts, langs); const nieuw = n !== stap;
  kies(n, false); zet({ x, y, s: Math.max(1.5, beeld.s) }); zeg(`Je bent bij stap ${n + 1} van ${stappen.length}.`);
  if (nieuw) toonStap(n);
}
// Schuif de lijst naar de stap waar je loopt, tot net onder de kaart
function toonStap(n) {
  const telefoon = getComputedStyle(el).getPropertyValue('--telefoon').trim() === '1';
  const top = stappen[n].getBoundingClientRect().top + scrollY - (telefoon ? el.offsetHeight + 12 : innerHeight * 0.3);
  scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function stop() {
  volgt = false; langs = null; ik.hidden = true; zeg(''); volgKnop.setAttribute('aria-pressed', 'false'); volgKnop.textContent = 'Waar ben ik?';
  if (wacht !== null) navigator.geolocation.clearWatch(wacht); wacht = null; clearInterval(loop); loop = null; if (loopKnop) loopKnop.textContent = 'Proefwandeling';
}
volgKnop.addEventListener('click', () => {
  if (volgt) { stop(); return; }
  if (!navigator.geolocation) { zeg('Deze browser kan je locatie niet laten zien. Volg de stappen hieronder.'); return; }
  volgt = true; volgKnop.setAttribute('aria-pressed', 'true'); volgKnop.textContent = 'Stop met volgen'; zeg('We zoeken waar je bent…');
  wacht = navigator.geolocation.watchPosition((p) => hier(opKaart(k, p.coords.latitude, p.coords.longitude)), (f) => {
    if (f.code === 1) { stop(); zeg('Je browser mag je locatie niet zien. Zet locatie aan, of volg de stappen.'); return; }
    zeg('Je locatie is even niet te vinden. We blijven zoeken.');
  }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
});
// Alleen in een proefbouw: laat zien hoe het eruitziet als je de route loopt
loopKnop?.addEventListener('click', () => {
  if (loop) { stop(); return; }
  stop(); volgt = true; loopKnop.textContent = 'Stop de proef'; let m = 0;
  loop = setInterval(() => { m += 12; if (m >= meters.at(-1)) { stop(); return; } const [x, y] = puntNa(k.route, meters, m); hier([x + Math.sin(m / 30) * 4, y + Math.cos(m / 40) * 4]); }, 350);
});
el.querySelector('[data-heel]').addEventListener('click', () => { if (volgt) stop(); eigen = true; kies(-1, false); heel(); });
for (const b of el.querySelectorAll('[data-zoom]')) b.addEventListener('click', () => { eigen = true; zet({ ...beeld, s: beeld.s * (b.dataset.zoom > 0 ? 1.6 : 1 / 1.6) }); });
for (const [i, s] of stappen.entries()) s.addEventListener('click', (e) => { if (!volgt && !e.target.closest('details, a')) { eigen = true; kies(i); } });

// Slepen en knijpen. Met één vinger blijft de pagina op de telefoon gewoon scrollen; met twee vingers beweegt de kaart.
const vingers = new Map(); let begin = null;
const midden = () => { const v = [...vingers.values()]; return { x: v.reduce((a, p) => a + p.x, 0) / v.length, y: v.reduce((a, p) => a + p.y, 0) / v.length, d: v.length > 1 ? Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) : 0 }; };
raam.addEventListener('pointerdown', (e) => { vingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin = { ...midden(), beeld }; if (e.pointerType === 'mouse') raam.setPointerCapture(e.pointerId); });
raam.addEventListener('pointermove', (e) => {
  if (!vingers.has(e.pointerId)) return; vingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (e.pointerType !== 'mouse' && vingers.size < 2) return;
  const m = midden(); const s = begin.d ? begin.beeld.s * m.d / begin.d : begin.beeld.s; eigen = true;
  zet({ s, x: begin.beeld.x - (m.x - begin.x) / s, y: begin.beeld.y - (m.y - begin.y) / s }, false);
});
for (const soort of ['pointerup', 'pointercancel', 'pointerleave']) raam.addEventListener(soort, (e) => { vingers.delete(e.pointerId); if (vingers.size) begin = { ...midden(), beeld }; });

let breed = 0;
new ResizeObserver(() => { if (raam.clientWidth === breed) return; breed = raam.clientWidth; if (stap < 0) heel(); else pas(deel(stap)); }).observe(raam);
heel(); leesStap();
