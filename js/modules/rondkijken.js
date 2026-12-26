// Rondkijken in een 360°-foto. Op de pagina staat een gewone foto; pas na een klik opent dit de kijker over het
// hele scherm en worden er 360°-beelden geladen. Zonder JavaScript of WebGL 2 opent de link de gewone foto.
//
// Hoe het snel blijft: elke 360°-foto is een kubus met zes kanten (scripts/rondkijken.py). Eerst komt één klein
// bestand met alle kanten, dan de scherpe kanten die in beeld zijn, en daarna pas de rest (niet bij databesparing).
// Er wordt alleen getekend als er iets verandert.
//
// Openen: de foto op de pagina groeit tot het hele scherm en gaat daar ongemerkt over in het 360°-beeld (zelfde
// richting en zelfde beeldhoek). Bij het sluiten krimpt hij terug naar zijn plek.
//
// Bediening: slepen, tikken op een plek (draait ernaartoe), knijpen, scrollen of de knoppen om te zoomen,
// pijltjestoetsen en +/-. Escape of het kruisje sluit de kijker. Gouden stippen met een verhaal: js/modules/stippen.js.
import { meet } from './meten.js';
import { maakStippen } from './stippen.js';
import { groei, terugSluit } from '../lib/groei.js';
import { RAD, camera, kortsteDraai, mik } from '../lib/kijkhoek.js';

const KANTEN = ['rechts', 'links', 'boven', 'onder', 'voor', 'achter']; // volgorde van WebGL: +X -X +Y -Y +Z -Z
const ONDERGRENS = -72 * RAD; // daaronder staat in elke foto het statief met het logo van de maker
const BOVENGRENS = 88 * RAD;
const ZOOM_MIN = 0.8;
const ZOOM_MAX = 3;

const sjabloon = document.getElementById('rondkijker-sjabloon');
const rustig = matchMedia('(prefers-reduced-motion: reduce)');
const klem = (x, a, b) => Math.min(b, Math.max(a, x));
const zacht = (t) => 1 - (1 - t) ** 3;

/** Zonder kijker opent de link de gewone foto; daar valt niets op te tikken. */
const zonderStippen = () => { for (const weg of document.querySelectorAll('.rondkijken__stippen, [data-stiptekst]')) weg.remove(); };

for (const link of document.querySelectorAll('a[data-rondkijken]')) {
  if (!sjabloon || !('WebGL2RenderingContext' in window) || !window.HTMLDialogElement?.prototype.showModal) { zonderStippen(); break; }
  link.setAttribute('role', 'button');
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); link.click(); } });
  link.addEventListener('click', (e) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    // link.href is al een volledig adres, ook als de site in een submap staat
    const map = new URL('../360', link.href).href;
    link.focus({ preventScroll: true }); // Safari doet dit niet bij een klik; zo komt de focus na het sluiten weer hier terug
    const { stip } = e.target.closest('[data-stip]')?.dataset ?? {};
    if (openKijker({ ...JSON.parse(link.dataset.rondkijken), map, stip, foto: link.querySelector('img') })) e.preventDefault();
    else zonderStippen(); // WebGL staat uit of is vastgelopen
  });
}

const VERTEX = `#version 300 es
in vec2 p; out vec2 plek;
void main() { plek = p; gl_Position = vec4(p, 0.0, 1.0); }`;

// Per beeldpunt: de kijkrichting uitrekenen en de kleur uit de kubus halen. Een scherpe kant komt zacht op.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 plek; out vec4 kleur;
uniform samplerCube klein, scherp;
uniform mat3 draai; uniform vec2 beeld; uniform float klaar[6];
void main() {
  vec3 r = draai * vec3(plek * beeld, 1.0), a = abs(r);
  int k = a.x >= a.y && a.x >= a.z ? (r.x > 0.0 ? 0 : 1) : a.y >= a.z ? (r.y > 0.0 ? 2 : 3) : (r.z > 0.0 ? 4 : 5);
  kleur = vec4(mix(texture(klein, r).rgb, texture(scherp, r, -0.5).rgb, klaar[k]), 1.0);
}`;

/** Het WebGL-deel: twee kubussen (klein en scherp) en één tekening over het hele doek. */
function maakDoek(canvas, maat, kleineMaat) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const programma = gl.createProgram();
  for (const [soort, bron] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(soort);
    gl.shaderSource(s, bron);
    gl.compileShader(s);
    gl.attachShader(programma, s);
  }
  gl.linkProgram(programma);
  if (!gl.getProgramParameter(programma, gl.LINK_STATUS)) return null;
  gl.useProgram(programma);
  const plek = gl.getAttribLocation(programma, 'p');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(plek);
  gl.vertexAttribPointer(plek, 2, gl.FLOAT, false, 0, 0);

  const u = Object.fromEntries(['klein', 'scherp', 'draai', 'beeld', 'klaar'].map((n) => [n, gl.getUniformLocation(programma, n)]));
  gl.uniform1i(u.klein, 0);
  gl.uniform1i(u.scherp, 1);
  const kubus = (eenheid, n, lagen) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + eenheid);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, lagen, gl.RGBA8, n, n);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, lagen > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const kleineKubus = kubus(0, kleineMaat, 1);
  const scherpeKubus = kubus(1, maat, Math.floor(Math.log2(maat)) + 1);
  const lees = gl.createFramebuffer();
  const schrijf = gl.createFramebuffer();
  const zetKant = (eenheid, k, beeld) => {
    gl.activeTexture(gl.TEXTURE0 + eenheid);
    gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + k, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, beeld);
  };

  return {
    /** Alle zes kleine kanten. Ze vullen ook de scherpe kubus, anders lopen er zwarte randen in de naden. */
    klein(beelden) {
      beelden.forEach((b, k) => zetKant(0, k, b));
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, lees);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, schrijf);
      for (let k = 0; k < 6; k++) {
        const zijde = gl.TEXTURE_CUBE_MAP_POSITIVE_X + k;
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, zijde, kleineKubus, 0);
        gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, zijde, scherpeKubus, 0);
        gl.blitFramebuffer(0, 0, kleineMaat, kleineMaat, 0, 0, maat, maat, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE1);
      gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    },
    scherp(k, beeld) {
      zetKant(1, k, beeld);
      gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    },
    teken(draai, tanX, tanY, klaar) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniformMatrix3fv(u.draai, false, draai);
      gl.uniform2f(u.beeld, tanX, tanY);
      gl.uniform1fv(u.klaar, klaar);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    weg() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

/** Opent de kijker, met stip meteen bij het verhaal van die stip. Geeft false terug als het niet kan; dan opent de link gewoon de foto. */
function openKijker({ plek, naam, map, maten, klein: kleineMaat, standen, foto, stip }) {
  const kijker = sjabloon.content.firstElementChild.cloneNode(true);
  const vak = kijker.querySelector('[data-deel="beeld"]');
  const groot = kijker.querySelector('[data-deel="foto"]'); // dezelfde foto over het hele scherm
  let gegroeid = null;
  const melding = kijker.querySelector('[data-deel="melding"]');
  const keuzes = [...kijker.querySelectorAll('[data-deel="standen"] button')];
  const klok = new AbortController(); // ruimt bij sluiten alle luisteraars en downloads op
  const bij = (wie, soort, wat, opties) => wie.addEventListener(soort, wat, { signal: klok.signal, ...opties });

  // Telefoon: kleinere kanten, want het geheugen is krap en het scherm klein
  const maat = Math.min(screen.width, screen.height) * Math.min(devicePixelRatio, 2) > 1000 ? maten.at(-1) : maten[0];
  let doek = null;
  const zetDoek = () => {
    const canvas = document.createElement('canvas');
    doek = maakDoek(canvas, maat, kleineMaat);
    if (!doek) return false;
    // De browser kan het beeld weghalen, bijvoorbeeld als de telefoon te weinig geheugen heeft: opnieuw opbouwen
    bij(canvas, 'webglcontextlost', (e) => { e.preventDefault(); if (!document.hidden) herstel(); else bij(document, 'visibilitychange', herstel, { once: true }); }, { once: true });
    vak.replaceChildren(canvas);
    return true;
  };
  const herstel = () => { if (klok.signal.aborted) return; if (zetDoek()) { meetScherm(); toonStand(stand, { zelfdeHoek: true }); } else kijker.close(); };
  if (!zetDoek()) return false;

  // --- Kijkrichting -----------------------------------------------------------------------------
  let draai = 0, hoogte = 0, zoom = 1;       // radialen; zoom 1 = beginstand
  let breed = 1, hoog = 1;                    // doek in css-pixels
  let vaartX = 0, vaartY = 0, reis = null;    // uitrollen na het slepen, of een beweging naar een doel
  let stand = 0;
  let bedekt = 0;                             // zoveel css-pixels onderaan zitten achter het kaartje van een stip

  /** Brandpuntsafstand in css-pixels: ongeveer 95 graden beeld in de breedte, op een staande telefoon 88 in de hoogte. */
  const brandpunt = (z = zoom) => z * Math.max(breed / 2 / Math.tan(47.5 * RAD), hoog / 2 / Math.tan(44 * RAD));
  const klemHoogte = (h, z = zoom, achterKaart = bedekt) => {
    const f = brandpunt(z), onder = Math.atan((hoog / 2 - achterKaart) / f), boven = Math.atan(hoog / 2 / f);
    return klem(h, Math.min(ONDERGRENS + onder, 0), Math.max(BOVENGRENS - boven, 0));
  };
  const begrens = () => {
    zoom = klem(zoom, ZOOM_MIN, ZOOM_MAX);
    hoogte = klemHoogte(hoogte);
  };
  const matrix = () => camera(draai, hoogte);
  const straal = (m, x, y) => [0, 1, 2].map((i) => m[i] * x + m[i + 3] * y + m[i + 6]);

  // --- Beelden laden ----------------------------------------------------------------------------
  const klaar = new Float32Array(6);
  let sinds = [], bezig = new Set(), ronde = null, klaarVoor = -1;
  const zuinig = navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '');
  const haal = async (bestand, signaal) => {
    const r = await fetch(`${map}/${bestand}?v=${standen[stand].versie}`, { signal: signaal });
    if (!r.ok) throw new Error(`${r.status}`);
    return r.blob();
  };

  /** Welke kanten zijn nu in beeld? Vanuit het midden naar buiten, dus de belangrijkste eerst. */
  const inBeeld = () => {
    const m = matrix(), f = brandpunt(), uit = [];
    for (const [x, y] of [[0, 0], [-.5, 0], [.5, 0], [0, -.5], [0, .5], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const [a, b, c] = straal(m, x * breed / 2 / f, y * hoog / 2 / f);
      const [A, B, C] = [a, b, c].map(Math.abs);
      const k = A >= B && A >= C ? (a > 0 ? 0 : 1) : B >= C ? (b > 0 ? 2 : 3) : (c > 0 ? 4 : 5);
      if (!uit.includes(k)) uit.push(k);
    }
    return uit;
  };

  /** Haalt steeds de belangrijkste ontbrekende kant op, hooguit twee tegelijk. */
  function laadScherp() {
    if (klaarVoor !== stand) return;
    const kan = (k) => sinds[k] === undefined && !bezig.has(k);
    while (bezig.size < 2) {
      const zicht = inBeeld();
      let k = zicht.find(kan);
      if (k === undefined && !zuinig && zicht.every((z) => sinds[z] !== undefined)) k = [4, 5, 0, 1, 3, 2].find(kan);
      if (k === undefined) return;
      const mijn = ronde;
      bezig.add(k);
      haal(`${standen[stand].id}-${maat}-${KANTEN[k]}.webp`, mijn.signal)
        .then((b) => createImageBitmap(b))
        .then((beeld) => {
          if (!mijn.signal.aborted) { doek.scherp(k, beeld); sinds[k] = performance.now(); }
          beeld.close();
        })
        .catch(() => { if (!mijn.signal.aborted) sinds[k] = Infinity; }) // geen verbinding: het kleine beeld blijft staan
        .finally(() => { if (!mijn.signal.aborted) { bezig.delete(k); laadScherp(); vraagBeeld(); } });
    }
  }

  /** Bij het openen: begin precies waar de foto stond, zoom uit tot de gewone beeldhoek en kijk even opzij en terug.
      Zo zie je meteen dat je rond kunt kijken. */
  const beginBeeld = () => {
    const doel = draai, ver = klem((Math.max(breed, hoog * 16 / 9) / 2 / Math.tan(47.5 * RAD)) / brandpunt(), ZOOM_MIN, ZOOM_MAX);
    zoom = ver;
    if (stip) return; // je tikte op een stip: van hieruit gaat het beeld meteen daarheen
    reis = { naar: [doel, hoogte, 1], duur: 2200, stap: (t) => {
      const u = klem((t - 0.12) / 0.88, 0, 1);
      return [doel + 9 * RAD * Math.sin(Math.PI * u) ** 2, standen[stand].hoogte * RAD, ver + (1 - ver) * zacht(Math.min(1, u * 1.6))];
    } };
  };

  /** naar: geeft de kijkrichting [draai, hoogte, zoom] als je op een bepaalde plek wilt uitkomen; anders de gewone beginstand. */
  let mikken = null;
  async function toonStand(i, { zelfdeHoek = false, eerste = false, naar = null } = {}) {
    ronde?.abort();
    ronde = new AbortController();
    const mijn = ronde;
    stand = i;
    mikken = naar;
    klaarVoor = -1;
    bezig = new Set();
    reis = null; vaartX = 0; vaartY = 0;
    keuzes.forEach((k, n) => k.setAttribute('aria-pressed', String(n === i)));
    vak.setAttribute('aria-label', `360 graden foto: ${naam}${standen.length > 1 ? `, ${standen[i].naam.toLowerCase()}` : ''}. Draai met de pijltjestoetsen, zoom met plus en min.`);
    kijker.dataset.staat = 'laden';
    melding.hidden = true;
    try {
      const strook = await createImageBitmap(await haal(`${standen[i].id}-klein.webp`, mijn.signal));
      const delen = await Promise.all(KANTEN.map((_, k) => createImageBitmap(strook, k * kleineMaat, 0, kleineMaat, kleineMaat)));
      if (mijn.signal.aborted) return;
      doek.klein(delen);
      klaar.fill(0);
      sinds = [];
      klaarVoor = i;
      if (!zelfdeHoek) {
        [draai, hoogte, zoom, bedekt = 0] = mikken ? mikken() : [standen[i].draai * RAD, standen[i].hoogte * RAD, 1];
        begrens();
        if (eerste) {
          if (await gegroeid && !mijn.signal.aborted) beginBeeld(); // eerst is de foto op zijn plek, dan komt het 360°-beeld eroverheen
          if (mijn.signal.aborted) return;
          vraagBeeld();
        } else if (!rustig.matches) { const doel = draai; draai -= 26 * RAD; gaNaar(doel, hoogte, zoom, 1500); } // het beeld draait naar zijn plek
      }
      delete kijker.dataset.staat;
      laadScherp();
      vraagBeeld();
    } catch {
      if (mijn.signal.aborted) return;
      kijker.dataset.staat = 'fout';
      melding.hidden = false;
    }
  }

  // --- Tekenen, alleen als er iets verandert ----------------------------------------------------
  let gevraagd = 0, vorige = 0;
  const vraagBeeld = () => { if (!gevraagd && !klok.signal.aborted) gevraagd = requestAnimationFrame(teken); };
  function teken(nu) {
    gevraagd = 0;
    if (klaarVoor !== stand) return;
    const dt = Math.min(nu - (vorige || nu), 50);
    let door = false;
    if (reis) {
      const t = klem((nu - (reis.begin ??= nu)) / reis.duur, 0, 1);
      [draai, hoogte, zoom, bedekt = 0] = reis.stap(t);
      if (t < 1) door = true; else reis = null;
    } else if (!vingers.size && Math.hypot(vaartX, vaartY) > 0.00002) {
      draai += vaartX * dt; hoogte += vaartY * dt;
      const rem = Math.exp(-dt / 260);
      vaartX *= rem; vaartY *= rem;
      door = true;
    }
    begrens();
    for (let k = 0; k < 6; k++) {
      klaar[k] = sinds[k] === undefined ? 0 : klem((nu - sinds[k]) / 300, 0, 1);
      if (sinds[k] !== undefined && sinds[k] !== Infinity && klaar[k] < 1) door = true;
    }
    const f = brandpunt(), m = matrix();
    doek.teken(m, breed / 2 / f, hoog / 2 / f, klaar);
    stippen?.teken(m, f, breed, hoog);
    kijker.dataset.kijkt = `${Math.round(((draai / RAD) % 360 + 360) % 360)},${Math.round(hoogte / RAD)}`;
    laadScherp();
    vorige = door ? nu : 0;
    if (door) vraagBeeld();
  }
  const gaNaar = (d, h, z, duur = 450, achterKaart = bedekt) => {
    vaartX = 0; vaartY = 0;
    const van = [draai, hoogte, zoom, bedekt], naar = [d, h, klem(z, ZOOM_MIN, ZOOM_MAX), achterKaart];
    reis = { naar, duur: rustig.matches ? 1 : duur, stap: (t) => van.map((v, i) => v + (naar[i] - v) * zacht(t)) };
    vraagBeeld();
  };
  const meetScherm = () => {
    [breed, hoog] = [vak.clientWidth || 1, vak.clientHeight || 1];
    const dpr = Math.min(devicePixelRatio, 2), canvas = vak.firstElementChild;
    canvas.width = Math.round(breed * dpr);
    canvas.height = Math.round(hoog * dpr);
    vraagBeeld();
  };

  // --- Bediening --------------------------------------------------------------------------------
  const vingers = new Map();
  let begin = null, spreiding = 0;
  const gebruikt = () => { kijker.dataset.gebruikt = ''; };
  const midden = () => { const v = [...vingers.values()]; return [v.reduce((s, p) => s + p.x, 0) / v.length, v.reduce((s, p) => s + p.y, 0) / v.length]; };
  const afstand = () => { const [a, b] = [...vingers.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };

  const neer = (e) => {
    if (e.button !== 0) return;
    vak.setPointerCapture(e.pointerId); // ook als je op een stip begint: dan kun je vanaf daar gewoon slepen
    vingers.set(e.pointerId, { x: e.clientX, y: e.clientY, tijd: e.timeStamp });
    begin = vingers.size === 1 ? { x: e.clientX, y: e.clientY, tijd: e.timeStamp, stip: e.target.closest('.stip') } : null;
    spreiding = afstand();
    reis = null; vaartX = 0; vaartY = 0;
    kijker.dataset.sleept = '';
  };
  bij(vak, 'pointerdown', neer);
  bij(vak, 'pointermove', (e) => {
    const p = vingers.get(e.pointerId);
    if (!p) return;
    const [x0, y0] = midden();
    vingers.set(e.pointerId, { x: e.clientX, y: e.clientY, tijd: e.timeStamp });
    const [x1, y1] = midden(), f = brandpunt();
    const dd = (x0 - x1) / f / Math.max(Math.cos(hoogte), 0.4), dh = (y1 - y0) / f;
    draai += dd; hoogte += dh;
    if (vingers.size === 2) {
      const s = afstand();
      if (spreiding && s) zoom *= s / spreiding;
      spreiding = s;
      vaartX = 0; vaartY = 0;
    } else {
      const dt = Math.max(e.timeStamp - p.tijd, 4);
      vaartX = vaartX * 0.6 + (dd / dt) * 0.4;
      vaartY = vaartY * 0.6 + (dh / dt) * 0.4;
    }
    if (begin && Math.hypot(e.clientX - begin.x, e.clientY - begin.y) > 8) { begin = null; gebruikt(); }
    begrens();
    vraagBeeld();
  });
  const los = (e) => {
    const p = vingers.get(e.pointerId);
    if (!p) return;
    vingers.delete(e.pointerId);
    spreiding = afstand();
    if (vingers.size) return;
    delete kijker.dataset.sleept;
    if (e.type === 'pointerup' && begin && (begin.stip || e.timeStamp - begin.tijd < 400)) { // een stip is een knop: die mag je ook langer indrukken
      gebruikt();
      if (begin.stip) { stippen.open(begin.stip); return; }
      if (stippen?.dicht()) return; // tik naast het kaartje: alleen het kaartje gaat dicht
      // Tik zonder slepen: draai naar die plek (ook voor wie niet kan slepen)
      const r = vak.getBoundingClientRect(), f = brandpunt();
      const [x, y, z] = straal(matrix(), (e.clientX - r.left - breed / 2) / f, (hoog / 2 - (e.clientY - r.top)) / f);
      gaNaar(kortsteDraai(draai, Math.atan2(x, z)), Math.atan2(y, Math.hypot(x, z)), zoom, 500);
      return;
    }
    if (rustig.matches || e.type !== 'pointerup' || e.timeStamp - p.tijd > 60) { vaartX = 0; vaartY = 0; }
    vraagBeeld();
  };
  bij(vak, 'pointerup', los);
  bij(vak, 'pointercancel', los);
  const wiel = (e) => {
    e.preventDefault();
    gebruikt();
    reis = null;
    zoom *= Math.exp(-klem(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * (e.ctrlKey ? 0.01 : 0.0018));
    begrens();
    vraagBeeld();
  };
  bij(vak, 'wheel', wiel, { passive: false });

  // --- Gouden stippen ---------------------------------------------------------------------------
  /** Draait en zoomt naar een stip, zo dat je hem midden in het stuk beeld ziet dat het kaartje vrijlaat. */
  const opStip = ([d, h, z], kaart) => {
    const v = vak.getBoundingClientRect(), k = kaart.getBoundingClientRect();
    const onderin = k.width > v.width * 0.6;
    const x = onderin ? 0 : (k.right - v.left) / 2;
    const y = onderin ? (hoog - (k.top - v.top) - 64) / 2 : 0; // 64 = de balk met de naam en het kruisje bovenin
    const achterKaart = onderin ? v.bottom - k.top : 0;
    const [a, b] = mik(d * RAD, h * RAD, x, y, brandpunt(z), (t) => klemHoogte(t, z, achterKaart));
    return [kortsteDraai(draai, a), b, z, achterKaart];
  };
  const stippen = maakStippen(kijker, {
    /** Brengt je naar een stip. Is hij vanaf hier niet te zien, dan ga je eerst ergens anders staan. */
    breng(plekken, kaart) {
      gebruikt();
      const hier = plekken[standen[stand].id];
      if (hier && klaarVoor !== stand) { mikken = () => opStip(hier, kaart); return; } // het beeld is nog onderweg: kijk er straks meteen heen
      if (hier) { const [d, h, z, achterKaart] = opStip(hier, kaart); gaNaar(d, h, z, Math.min(500 + 300 * Math.abs(d - draai), 1200), achterKaart); return; }
      const i = standen.findIndex((s) => plekken[s.id]);
      toonStand(i, { naar: () => opStip(plekken[standen[i].id], kaart) });
    },
    dicht() { gaNaar(draai, hoogte, Math.min(zoom, 1), 450, 0); },
    plek: () => standen[stand].id,
    meet: (id) => meet('rondkijken_stip', { plek, stip: id }),
  });
  if (stippen) {
    bij(stippen.laag, 'pointerdown', neer);
    bij(stippen.laag, 'wheel', wiel, { passive: false });
  }

  bij(kijker, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const doel = reis?.naar ?? [draai, hoogte, zoom], stap = 20 * RAD / zoom;
    const wat = {
      ArrowLeft: [-stap, 0, 1], ArrowRight: [stap, 0, 1], ArrowUp: [0, stap, 1], ArrowDown: [0, -stap, 1],
      '+': [0, 0, 1.3], '=': [0, 0, 1.3], '-': [0, 0, 1 / 1.3],
    }[e.key];
    if (!wat) return;
    e.preventDefault();
    gebruikt();
    gaNaar(doel[0] + wat[0], doel[1] + wat[1], doel[2] * wat[2]);
  });
  bij(kijker, 'click', (e) => {
    const naar = e.target.closest('a[href]');
    if (naar && e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) {
      e.preventDefault();
      location.replace(naar.href); // in plaats van de stap van de kijker: 'terug' brengt je dan weer op deze pagina
      return;
    }
    const knop = e.target.closest('button');
    if (!knop) return;
    const { actie } = knop.dataset;
    if (stippen?.klik(knop)) return;
    if (actie === 'sluiten') sluit();
    else if (actie === 'in' || actie === 'uit') { gebruikt(); gaNaar(draai, hoogte, (reis?.naar[2] ?? zoom) * (actie === 'in' ? 1.4 : 1 / 1.4)); }
    else if (actie === 'opnieuw') toonStand(stand, { naar: mikken });
    else if (knop.dataset.stand && Number(knop.dataset.stand) !== stand) {
      toonStand(Number(knop.dataset.stand));
      meet('rondkijken_stand', { plek, stand: standen[stand].id });
    }
  });

  // --- Openen en sluiten ------------------------------------------------------------------------
  const { classList } = document.documentElement;
  async function sluit() {
    if (kijker.classList.contains('is-sluiten')) return;
    kijker.classList.add('is-sluiten'); // het 360°-beeld lost op in de foto, en die krimpt terug naar zijn plek
    classList.remove('rondkijken-open');
    groot.hidden = false;
    await groei(groot, foto, { terug: true });
    kijker.close();
  }
  bij(kijker, 'cancel', (e) => { e.preventDefault(); if (!stippen?.dicht()) sluit(); }); // Escape: eerst het kaartje dicht, dan de kijker
  bij(kijker, 'close', () => {
    klok.abort();
    ronde?.abort();
    cancelAnimationFrame(gevraagd);
    doek.weg();
    classList.remove('rondkijken-open');
    kijker.remove();
  });
  document.body.append(kijker);
  groot.src = foto.currentSrc || foto.src;
  const van = foto.closest('.foto').getBoundingClientRect(); // vóórdat de schuifbalk verdwijnt
  classList.add('rondkijken-open');
  kijker.showModal();
  terugSluit(kijker, sluit);
  gegroeid = groei(groot, foto, { van });
  vak.focus({ preventScroll: true });
  meetScherm();
  const kijkt = new ResizeObserver(meetScherm);
  kijkt.observe(vak);
  klok.signal.addEventListener('abort', () => kijkt.disconnect());
  // De foto is alleen voor het openen en sluiten; daarna kijk je naar het 360°-beeld
  toonStand(0, { eerste: true }).then(() => { if (stip && klaarVoor === 0) stippen?.openId(stip); return new Promise((k) => setTimeout(k, 400)); }).then(() => { if (!kijker.classList.contains('is-sluiten')) groot.hidden = true; });
  meet('rondkijken_start', { plek });
  return true;
}
