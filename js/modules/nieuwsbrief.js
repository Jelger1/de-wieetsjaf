// Nieuwsbriefpagina's: zet de persoonlijke code uit de link in het formulier en toont het pas dan.
// - Afmelden (?t=<token>&c=<campagne>): het formulier post naar de functie nieuwsbrief-afmelden.
// - Bevestigen (?a=<code>): het formulier post de code naar de functie nieuwsbrief-aanmelden.
// De functie stuurt daarna door naar de uitslagpagina.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE = /^[A-Za-z0-9_-]{43}$/;
const params = new URLSearchParams(location.search);
const t = params.get('t') || '';
const c = /^[a-z0-9-]{1,60}$/.test(params.get('c') || '') ? params.get('c') : '';
const a = params.get('a') || '';

const fout = () => document.querySelector('[data-nieuwsbrief-fout]')?.removeAttribute('hidden');

for (const form of document.querySelectorAll('form[data-nieuwsbrief]')) {
  if (!form.dataset.endpoint) { fout(); continue; }
  if (form.dataset.nieuwsbrief === 'bevestigen') {
    if (!CODE.test(a)) { fout(); continue; }
    form.action = form.dataset.endpoint;
    form.elements.a.value = a;
  } else {
    if (!UUID.test(t)) { fout(); continue; }
    form.action = `${form.dataset.endpoint}?t=${encodeURIComponent(t)}${c ? `&c=${encodeURIComponent(c)}` : ''}`;
  }
  form.hidden = false;
  form.addEventListener('submit', () => form.querySelector('button')?.setAttribute('aria-busy', 'true'));
}
