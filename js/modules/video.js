// Video's die pas laden na een klik. Het voorplaatje is een gewone link naar het mp4-bestand: zonder
// JavaScript opent die de video in de browser. Met JavaScript wordt de link bij een klik vervangen door een
// eigen speler (sjabloon #speler-sjabloon in de pagina) die meteen start. Tot die klik wordt er niets van de
// video gedownload, dus de pagina blijft snel.
//
// De speler: afspelen/pauzeren, een tijdlijn die ook laat zien hoeveel er al geladen is, tijd, geluid aan/uit
// en volledig scherm. Klik op het beeld = afspelen/pauzeren, dubbelklik = volledig scherm. Toetsen in de
// speler: spatie of K afspelen/pauzeren, M geluid, F volledig scherm, pijltjes 5 seconden terug/vooruit.
// De balk verdwijnt na een paar seconden afspelen en komt terug bij bewegen, tikken of toetsen.
import { meet } from './meten.js';

const VERBERG_NA = 2500; // ms zonder beweging voordat de balk verdwijnt tijdens het afspelen
const SPRONG = 5;        // seconden per pijltjestoets

const tijd = (s) => {
  const t = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

const sjabloon = document.getElementById('speler-sjabloon');

for (const link of document.querySelectorAll('a[data-video]')) {
  link.addEventListener('click', (e) => {
    // Ctrl/Cmd-klik of middelste knop: gewoon in een nieuw tabblad openen
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (sjabloon) maakSpeler(link); else standaardSpeler(link);
    meet('video_start', { video: link.dataset.video });
  });
}

/** Bron, voorplaatje en naam uit de link. link.href en currentSrc zijn al volledige adressen, ook in een submap. */
function gegevens(link) {
  return {
    src: link.href,
    poster: link.querySelector('img')?.currentSrc || '',
    naam: link.querySelector('[data-video-naam]')?.textContent.trim() || 'Video',
  };
}

/** Maar één video tegelijk: start er een, dan pauzeren de andere. */
function pauzeerAndere(video) {
  for (const ander of document.querySelectorAll('video')) if (ander !== video) ander.pause();
}

/** Terugval als het sjabloon ontbreekt: de speler van de browser. */
function standaardSpeler(link) {
  const { src, poster, naam } = gegevens(link);
  const video = document.createElement('video');
  Object.assign(video, { className: 'video__speler', controls: true, playsInline: true, preload: 'auto', src, poster });
  video.setAttribute('aria-label', naam);
  video.addEventListener('play', () => pauzeerAndere(video));
  link.replaceWith(video);
  video.focus();
  video.play().catch(() => {});
}

function maakSpeler(link) {
  const { src, poster, naam } = gegevens(link);
  const speler = sjabloon.content.firstElementChild.cloneNode(true);
  const video = speler.querySelector('video');
  const knopAfspelen = speler.querySelector('[data-actie="afspelen"]');
  const knopGeluid = speler.querySelector('[data-actie="geluid"]');
  const knopScherm = speler.querySelector('[data-actie="scherm"]');
  const schuif = speler.querySelector('.speler__schuif');
  const nu = speler.querySelector('[data-tijd="nu"]');
  const totaal = speler.querySelector('[data-tijd="totaal"]');

  speler.setAttribute('aria-label', `Video: ${naam}`);
  if (poster) video.poster = poster;
  video.src = src;

  const zet = (naamAttr, waarde) => { if (waarde == null) delete speler.dataset[naamAttr]; else speler.dataset[naamAttr] = waarde; };

  // --- Balk tonen en verbergen ---------------------------------------------------------------
  let verbergTimer = 0;
  const toonBalk = () => {
    zet('balk', null);
    clearTimeout(verbergTimer);
    if (!video.paused && !video.ended) verbergTimer = setTimeout(verbergBalk, VERBERG_NA);
  };
  const verbergBalk = () => {
    // Niet verbergen zolang de muis op de balk staat of iemand er met het toetsenbord in zit
    // (:focus-visible, want na een muisklik houdt de knop ook de focus)
    const balk = speler.querySelector('.speler__balk');
    if (video.paused || balk.matches(':hover') || balk.querySelector(':focus-visible')) return;
    zet('balk', 'verborgen');
  };

  // --- Tijdlijn: gespeeld (goud) en geladen (licht) -------------------------------------------
  let schuiven = false;
  const geladenTot = () => {
    const b = video.buffered;
    for (let i = 0; i < b.length; i++) {
      if (b.start(i) <= video.currentTime + 0.5 && b.end(i) >= video.currentTime) return b.end(i);
    }
    return b.length ? b.end(b.length - 1) : 0;
  };
  const tekenTijdlijn = () => {
    const duur = video.duration;
    if (!Number.isFinite(duur) || duur <= 0) return;
    const positie = schuiven ? Number(schuif.value) : video.currentTime;
    if (!schuiven) schuif.value = String(video.currentTime);
    schuif.style.setProperty('--gespeeld', `${(positie / duur) * 100}%`);
    schuif.style.setProperty('--geladen', `${(Math.min(geladenTot(), duur) / duur) * 100}%`);
    nu.textContent = tijd(positie);
    schuif.setAttribute('aria-valuetext', `${tijd(positie)} van ${tijd(duur)}`);
  };
  let frame = 0;
  const lus = () => { tekenTijdlijn(); frame = requestAnimationFrame(lus); };

  // --- Toestand ---------------------------------------------------------------------------------
  const zetStaat = (staat) => {
    zet('staat', staat);
    knopAfspelen.setAttribute('aria-label', staat === 'speelt' ? 'Pauzeren' : staat === 'einde' ? 'Opnieuw afspelen' : 'Afspelen');
  };
  const wissel = () => { if (video.paused || video.ended) video.play().catch(() => {}); else video.pause(); };
  const spring = (s) => { video.currentTime = Math.min(Math.max(0, video.currentTime + s), video.duration || 0); tekenTijdlijn(); };

  const volledigScherm = () => document.fullscreenElement || document.webkitFullscreenElement;
  const wisselScherm = () => {
    if (volledigScherm()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    else if (speler.requestFullscreen) speler.requestFullscreen().catch(() => {});
    else if (speler.webkitRequestFullscreen) speler.webkitRequestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen(); // iPhone: alleen de video zelf
  };

  video.addEventListener('loadedmetadata', () => {
    schuif.max = String(video.duration);
    totaal.textContent = tijd(video.duration);
    tekenTijdlijn();
  });
  video.addEventListener('play', () => {
    pauzeerAndere(video);
    zetStaat('speelt');
    cancelAnimationFrame(frame);
    lus();
    toonBalk();
  });
  video.addEventListener('pause', () => {
    cancelAnimationFrame(frame);
    if (!video.ended) zetStaat('pauze');
    tekenTijdlijn();
    toonBalk();
  });
  video.addEventListener('ended', () => { zetStaat('einde'); toonBalk(); });
  video.addEventListener('waiting', () => zet('wachten', 'ja'));
  for (const type of ['playing', 'canplay', 'seeked']) video.addEventListener(type, () => zet('wachten', null));
  video.addEventListener('progress', tekenTijdlijn);
  video.addEventListener('timeupdate', () => { if (video.paused) tekenTijdlijn(); });
  video.addEventListener('volumechange', () => {
    const uit = video.muted || video.volume === 0;
    zet('geluid', uit ? 'uit' : null);
    knopGeluid.setAttribute('aria-label', uit ? 'Geluid aanzetten' : 'Geluid uitzetten');
  });

  // Klik op het beeld: afspelen/pauzeren. Op een touchscherm met verborgen balk eerst alleen de balk tonen.
  let laatsteAanwijzer = 'mouse';
  speler.addEventListener('pointerdown', (e) => { laatsteAanwijzer = e.pointerType; });
  video.addEventListener('click', () => {
    if (laatsteAanwijzer === 'touch' && speler.dataset.balk === 'verborgen') { toonBalk(); return; }
    wissel();
  });
  // Dubbelklik = volledig scherm, alleen met de muis (op een telefoon zijn twee snelle tikken geen verzoek daartoe)
  video.addEventListener('dblclick', () => { if (laatsteAanwijzer === 'mouse') wisselScherm(); });

  knopAfspelen.addEventListener('click', wissel);
  knopGeluid.addEventListener('click', () => { video.muted = !video.muted; });
  knopScherm.addEventListener('click', wisselScherm);

  const schermGewisseld = () => {
    const vol = volledigScherm() === speler;
    zet('scherm', vol ? 'vol' : null);
    knopScherm.setAttribute('aria-label', vol ? 'Volledig scherm sluiten' : 'Volledig scherm');
  };
  document.addEventListener('fullscreenchange', schermGewisseld);
  document.addEventListener('webkitfullscreenchange', schermGewisseld);

  // Tijdlijn verslepen of aanklikken
  schuif.addEventListener('input', () => {
    schuiven = true;
    video.currentTime = Number(schuif.value);
    tekenTijdlijn();
  });
  schuif.addEventListener('change', () => { schuiven = false; tekenTijdlijn(); });
  schuif.addEventListener('keydown', (e) => {
    const stappen = { ArrowLeft: -SPRONG, ArrowDown: -SPRONG, ArrowRight: SPRONG, ArrowUp: SPRONG, PageDown: -10, PageUp: 10 };
    if (e.key in stappen) { e.preventDefault(); spring(stappen[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); spring(-Infinity); }
    else if (e.key === 'End') { e.preventDefault(); spring(Infinity); }
  });

  // Toetsen overal in de speler (behalve waar een knop of de tijdlijn ze zelf al gebruikt)
  speler.addEventListener('keydown', (e) => {
    toonBalk();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const opKnop = e.target.closest('button');
    const opSchuif = e.target === schuif;
    const k = e.key.toLowerCase();
    if (k === 'k' || (k === ' ' && !opKnop)) { e.preventDefault(); wissel(); }
    else if (k === 'm') { e.preventDefault(); video.muted = !video.muted; }
    else if (k === 'f') { e.preventDefault(); wisselScherm(); }
    else if (!opSchuif && (k === 'arrowleft' || k === 'arrowright')) { e.preventDefault(); spring(k === 'arrowleft' ? -SPRONG : SPRONG); }
  });
  speler.addEventListener('pointermove', toonBalk);
  speler.addEventListener('focusin', toonBalk);
  speler.addEventListener('pointerleave', (e) => {
    // Alleen voor de muis: bij touch volgt er na elke tik een pointerleave
    if (e.pointerType === 'mouse' && !video.paused) { clearTimeout(verbergTimer); verbergTimer = setTimeout(verbergBalk, 600); }
  });

  link.replaceWith(speler);
  knopAfspelen.focus({ preventScroll: true });
  zet('wachten', 'ja');
  video.play().catch(() => { zet('wachten', null); zetStaat('pauze'); }); // geblokkeerd: de speler staat klaar
}
