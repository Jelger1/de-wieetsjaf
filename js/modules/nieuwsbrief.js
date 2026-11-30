// Afmeldpagina's: zet het persoonlijke token uit de link (?t=...&c=...) in het formulier en toont het pas dan.
// Het formulier post rechtstreeks naar de Supabase-functie, die terugstuurt naar de uitslagpagina.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const params = new URLSearchParams(location.search);
const t = params.get('t') || '';
const c = /^[a-z0-9-]{1,60}$/.test(params.get('c') || '') ? params.get('c') : '';

for (const form of document.querySelectorAll('form[data-nieuwsbrief]')) {
  if (!UUID.test(t) || !form.dataset.endpoint) {
    document.querySelector('[data-nieuwsbrief-fout]')?.removeAttribute('hidden');
    continue;
  }
  form.action = `${form.dataset.endpoint}?t=${encodeURIComponent(t)}${c ? `&c=${encodeURIComponent(c)}` : ''}`;
  form.hidden = false;
  form.addEventListener('submit', () => form.querySelector('button')?.setAttribute('aria-busy', 'true'));
}
