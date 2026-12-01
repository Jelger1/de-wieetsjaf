// Aanvraag De Kluis: controleert de velden en stelt een e-mail op in het mailprogramma van de bezoeker.
// Er wordt niets opgeslagen of naar een server gestuurd. Zonder JavaScript staat er een gewone maillink.
import { meet } from './meten.js';

const form = document.querySelector('[data-kluisaanvraag]');

function datumTekst(iso) {
  const [j, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(j, m - 1, d)));
}

if (form) {
  const fout = form.querySelector('[data-kluisfout]');
  const datum = form.elements.datum;
  datum.min = new Date().toISOString().slice(0, 10);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ontbreekt = [...form.querySelectorAll('[required]')].filter((v) => !v.value.trim() || !v.checkValidity());
    form.querySelectorAll('[aria-invalid]').forEach((v) => v.removeAttribute('aria-invalid'));
    if (ontbreekt.length) {
      ontbreekt.forEach((v) => v.setAttribute('aria-invalid', 'true'));
      const namen = ontbreekt.map((v) => form.querySelector(`label[for="${v.id}"]`)?.firstChild?.textContent.trim().toLowerCase());
      fout.textContent = `Vul nog in: ${namen.join(', ')}.`;
      fout.hidden = false;
      ontbreekt[0].focus();
      return;
    }
    fout.hidden = true;
    const v = Object.fromEntries(new FormData(form));
    const regels = [
      'Hallo,',
      '',
      'Ik wil graag De Kluis aanvragen.',
      '',
      `Naam: ${v.naam}`,
      v.telefoon ? `Telefoon: ${v.telefoon}` : null,
      `Datum: ${datumTekst(v.datum)}`,
      v.tijd ? `Hoe laat: ongeveer ${v.tijd.replace(':', '.')} uur` : null,
      `Aantal personen: ${v.aantal}`,
      `Waarvoor: ${v.soort}`,
      v.wensen ? `\nWensen:\n${v.wensen}` : null,
      '',
      'Met vriendelijke groet,',
      v.naam,
    ].filter((r) => r !== null);
    const onderwerp = `Aanvraag De Kluis: ${datumTekst(v.datum)}, ${v.aantal} personen`;
    meet('kluis_aanvraag', { soort: v.soort, aantal: Number(v.aantal) });
    const url = `mailto:${form.dataset.email}?subject=${encodeURIComponent(onderwerp)}&body=${encodeURIComponent(regels.join('\n'))}`;
    form.dataset.mailto = url; // zo is ook te controleren wat er is opgesteld (tests)
    window.location.href = url;
  });
}
