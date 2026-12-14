// Video's die pas laden na een klik. Het voorplaatje is een gewone link naar het mp4-bestand: zonder
// JavaScript opent die de video in de browser. Met JavaScript wordt de link bij een klik vervangen door een
// speler die meteen start. Tot die klik wordt er niets van de video gedownload, dus de pagina blijft snel.
import { meet } from './meten.js';

for (const link of document.querySelectorAll('a[data-video]')) {
  link.addEventListener('click', (e) => {
    // Ctrl/Cmd-klik of middelste knop: gewoon in een nieuw tabblad openen
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();

    const video = document.createElement('video');
    video.className = 'video__speler';
    video.controls = true;
    video.playsInline = true;
    video.preload = 'auto';
    // link.href en currentSrc zijn al volledige adressen, ook in een submap (GitHub Pages)
    video.src = link.href;
    const beeld = link.querySelector('img');
    if (beeld?.currentSrc) video.poster = beeld.currentSrc;
    const naam = link.querySelector('[data-video-naam]')?.textContent.trim();
    if (naam) video.setAttribute('aria-label', naam);

    // Maar één video tegelijk: start er een, dan pauzeren de andere
    video.addEventListener('play', () => {
      for (const ander of document.querySelectorAll('video.video__speler')) if (ander !== video) ander.pause();
    });

    link.replaceWith(video);
    video.focus();
    video.play().catch(() => { /* blokkeert de browser automatisch afspelen, dan staat de speler klaar */ });
    meet('video_start', { video: link.dataset.video });
  });
}
