// Aanmelden voor de nieuwsbrief (onder de agenda en in de popup). Verstuurt naar data-endpoint: de Supabase-functie
// nieuwsbrief-aanmelden op de echte site, /api/nieuwsbrief-aanmelden lokaal (verstuurt niets).
// De server stuurt een mail met een bevestigingslink; pas na die bevestiging staat iemand op de lijst.
import { bewaakVelden } from '../lib/velden.js';
import { meet } from './meten.js';

function toon(el) {
  el.hidden = false;
  el.classList.remove('is-binnen');
  void el.offsetWidth; // animatie opnieuw starten
  el.classList.add('is-binnen');
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

export function initAanmelden(form) {
  const blok = form.closest('[data-nb-blok]');
  const fout = form.querySelector('[data-nb-fout]');
  const knop = form.querySelector('button[type="submit"]');
  const klaar = blok.querySelector('[data-nb-klaar]');
  const gestart = Date.now();

  const velden = bewaakVelden(form);
  // Een melding die niet bij één veld hoort
  const meld = (melding) => { fout.textContent = melding; fout.hidden = false; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (knop.getAttribute('aria-busy') === 'true') return;
    fout.hidden = true;
    if (!velden.controleer()) return;
    const v = Object.fromEntries(new FormData(form));
    v.email = String(v.email || '').trim();

    const tekstNormaal = knop.textContent;
    knop.setAttribute('aria-busy', 'true');
    knop.textContent = knop.dataset.tekstBezig || 'Even geduld…';
    let data = null;
    let status = 0;
    try {
      const r = await fetch(form.dataset.endpoint || '/api/nieuwsbrief-aanmelden', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...v, duur: Date.now() - gestart }), // invulduur, geen tijdstip (klok van de bezoeker kan afwijken)
        signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined,
      });
      status = r.status;
      if ((r.headers.get('Content-Type') || '').includes('json')) data = await r.json();
    } catch { /* netwerkfout of time-out: melding hieronder */ }
    knop.removeAttribute('aria-busy');
    knop.textContent = tekstNormaal;

    if (data?.ok) {
      meet('nieuwsbrief_aanmelding');
      klaar.querySelector('[data-veld="email"]').textContent = v.email;
      form.hidden = true;
      toon(klaar);
      return;
    }
    if (status === 422 && data?.fouten) {
      if (!velden.toon(data.fouten)) meld(Object.values(data.fouten).join(' '));
      return;
    }
    if (status === 429) return meld('Je hebt het al een paar keer geprobeerd. Wacht even een kwartier en probeer het dan opnieuw.');
    meet('nieuwsbrief_aanmelding_mislukt', { status });
    meld('Aanmelden lukt nu even niet. Probeer het later nog eens.');
  });
}

document.querySelectorAll('form[data-nb-aanmelden]').forEach(initAanmelden);
