// Aanmelden voor de nieuwsbrief (Over ons, agenda). Verstuurt naar data-endpoint: de Supabase-functie
// nieuwsbrief-aanmelden op de echte site, /api/nieuwsbrief-aanmelden lokaal (verstuurt niets).
// De server stuurt een mail met een bevestigingslink; pas na die bevestiging staat iemand op de lijst.
import { meet } from './meten.js';

const EMAIL = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[a-z]{2,}$/i;

function toon(el) {
  el.hidden = false;
  el.classList.remove('is-binnen');
  void el.offsetWidth; // animatie opnieuw starten
  el.classList.add('is-binnen');
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function init(form) {
  const blok = form.closest('[data-nb-blok]');
  const fout = form.querySelector('[data-nb-fout]');
  const knop = form.querySelector('button[type="submit"]');
  const klaar = blok.querySelector('[data-nb-klaar]');
  const email = form.elements.email;
  const gestart = Date.now();

  const markeer = (veld, melding) => {
    if (veld) veld.setAttribute('aria-invalid', 'true');
    fout.textContent = melding;
    fout.hidden = false;
    fout.classList.remove('is-fout');
    void fout.offsetWidth;
    fout.classList.add('is-fout');
    veld?.focus();
  };
  form.addEventListener('input', (e) => e.target.removeAttribute?.('aria-invalid'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (knop.getAttribute('aria-busy') === 'true') return;
    form.querySelectorAll('[aria-invalid]').forEach((veld) => veld.removeAttribute('aria-invalid'));
    const v = Object.fromEntries(new FormData(form));
    v.email = String(v.email || '').trim();
    if (!v.email) return markeer(email, 'Vul je e-mailadres in.');
    if (!EMAIL.test(v.email)) return markeer(email, 'Dit e-mailadres klopt niet. Kijk het even na.');
    fout.hidden = true;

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
      const [naam] = Object.keys(data.fouten);
      return markeer(form.elements[naam] || null, Object.values(data.fouten).join(' '));
    }
    if (status === 429) return markeer(null, 'Je hebt het al een paar keer geprobeerd. Wacht even een kwartier en probeer het dan opnieuw.');
    meet('nieuwsbrief_aanmelding_mislukt', { status });
    return markeer(null, 'Aanmelden lukt nu even niet. Probeer het later nog eens.');
  });
}

document.querySelectorAll('form[data-nb-aanmelden]').forEach(init);
