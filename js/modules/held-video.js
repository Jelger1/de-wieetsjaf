// Stille, rondlopende video bovenaan een pagina (gondelpagina), over een foto heen. Geen bediening: alleen een loop.
// - Start pas als de pagina helemaal geladen is, zodat de foto, teksten en knoppen eerst komen.
// - Klikte je op de site op de foto van de gondel, dan reist die foto mee naar deze pagina (js/modules/overgang.js).
//   Dan staat hij hier eerst even stil. Begint de video meteen, dan springt het beeld dat je net aanklikte weg.
// - Niet bij 'minder beweging' (systeeminstelling) of databesparing: dan blijft de foto staan.
// - De video komt pas in beeld als hij echt speelt (zacht invagen), dus nooit een zwart vlak.
// - Buiten beeld pauzeert hij (scheelt batterij en data); terug in beeld speelt hij verder.

const EVEN_STIL = document.referrer.startsWith(`${location.origin}/`) ? 1800 : 0; // milliseconden
const rustig = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData === true;

for (const blok of rustig ? [] : document.querySelectorAll('[data-held-video]')) {
  const video = blok.querySelector('video');
  if (!video) continue;
  let inBeeld = true;
  let geladen = false; // pas na het load-event van de pagina iets van de video ophalen
  let bronGezet = false;

  const speel = () => {
    if (!geladen || !inBeeld) return;
    if (!bronGezet) {
      bronGezet = true;
      // De bronnen staan als data-attribuut op de video, zodat niets hem ophaalt voordat hij hier echt start.
      // AV1 (klein) eerst; browsers zonder AV1 (o.a. oudere iPhones) nemen de mp4.
      for (const [type, src] of [['video/webm; codecs="av01.0.04M.08"', video.dataset.srcWebm], ['video/mp4; codecs="avc1.640028"', video.dataset.srcMp4]]) {
        if (!src) continue;
        const bron = document.createElement('source');
        bron.type = type;
        bron.src = src;
        video.append(bron);
      }
      video.preload = 'auto';
      video.load();
    }
    // Geweigerd (bv. energiebesparingsmodus op iPhone)? Dan blijft gewoon de foto staan.
    video.play()?.catch(() => {});
  };

  video.addEventListener('playing', () => blok.classList.add('speelt'), { once: true });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      inBeeld = e.isIntersecting;
      if (inBeeld) speel(); else video.pause();
    }, { threshold: 0.1 }).observe(blok);
  }

  const start = () => setTimeout(() => { geladen = true; speel(); }, EVEN_STIL);
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
