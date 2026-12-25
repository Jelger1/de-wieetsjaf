// Aanvraagformulier (De Kluis, de zaal en groepen): controleert de velden en verstuurt naar data-endpoint (de Supabase-functie
// op de echte site, /api/aanvraag lokaal). De server stuurt een mail naar de zaak en een bevestiging naar de gast
// (Resend; sleutel alleen op de server).
// Lukt versturen niet, dan staat de aanvraag klaar om te kopiëren of in het mailprogramma te openen.
import { bewaakVelden } from '../lib/velden.js';
import { meet } from './meten.js';

const rustig = matchMedia('(prefers-reduced-motion: reduce)');

const vandaag = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function datumTekst(iso) {
  const [j, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(j, m - 1, d)));
}

/** Tekstvak groeit mee met wat je typt (tot ongeveer 12 regels, daarna scrolt het). */
function meegroeien(veld) {
  const pas = () => {
    veld.style.height = 'auto';
    veld.style.height = `${Math.min(veld.scrollHeight + 4, 320)}px`;
  };
  veld.addEventListener('input', pas);
}

/** Opgestelde mail voor de terugval (zelfde inhoud als de mail die de server zou sturen). */
const WAARVOOR = { kluis: 'De Kluis', zaal: 'de zaal', groep: 'een groep' };
function mailTekst(v) {
  return [
    'Hallo,',
    '',
    `Ik wil graag een aanvraag doen voor ${WAARVOOR[v.soort]} (${v.doel}).`,
    '',
    `Naam: ${v.naam}`,
    `E-mail: ${v.email}`,
    v.telefoon ? `Telefoon: ${v.telefoon}` : null,
    v.datum ? `Datum: ${datumTekst(v.datum)}` : null,
    v.tijd ? `Hoe laat: ongeveer ${v.tijd.replace(':', '.')} uur` : null,
    `Aantal personen: ${v.aantal}`,
    v.wensen ? `\nWensen:\n${v.wensen}` : null,
    '',
    'Met vriendelijke groet,',
    v.naam,
  ].filter((r) => r !== null).join('\n');
}

function toon(el) {
  el.hidden = false;
  el.classList.remove('is-binnen');
  void el.offsetWidth; // animatie opnieuw starten
  el.classList.add('is-binnen');
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'start', behavior: rustig.matches ? 'auto' : 'smooth' });
}

function init(form) {
  const blok = form.closest('[data-aanvraag-blok]');
  const fout = form.querySelector('[data-aanvraag-fout]');
  const knop = form.querySelector('button[type="submit"]');
  const klaar = blok.querySelector('[data-aanvraag-klaar]');
  const mislukt = blok.querySelector('[data-aanvraag-mislukt]');
  const gestart = Date.now();
  form.elements.datum.min = vandaag();

  form.querySelectorAll('[data-meegroeien]').forEach(meegroeien);

  const velden = bewaakVelden(form, knop);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (knop.getAttribute('aria-busy') === 'true') return;
    fout.hidden = true;
    if (!velden.controleer()) return;

    const v = Object.fromEntries(new FormData(form));
    const tekstNormaal = knop.textContent;
    knop.setAttribute('aria-busy', 'true');
    knop.textContent = knop.dataset.tekstBezig || 'Versturen…';
    let data = null;
    let status = 0;
    try {
      const r = await fetch(form.dataset.endpoint || '/api/aanvraag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...v, duur: Date.now() - gestart }), // invulduur, geen tijdstip (klok van de gast kan afwijken)
        signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined,
      });
      status = r.status;
      if ((r.headers.get('Content-Type') || '').includes('json')) data = await r.json();
    } catch { /* netwerkfout of time-out: terugval hieronder */ }
    knop.removeAttribute('aria-busy');
    knop.textContent = tekstNormaal;

    if (data?.ok) {
      meet('aanvraag_verstuurd', { soort: v.soort, doel: v.doel, aantal: Number(v.aantal) });
      const voornaam = v.naam.trim().split(/\s+/)[0];
      klaar.querySelector('[data-veld="voornaam"]').textContent = voornaam ? `, ${voornaam}` : '';
      klaar.querySelectorAll('[data-veld="email"]').forEach((el) => { el.textContent = v.email; });
      klaar.querySelector('[data-bevestiging-ok]').hidden = data.bevestiging === false;
      klaar.querySelector('[data-bevestiging-mislukt]').hidden = data.bevestiging !== false;
      form.hidden = true;
      toon(klaar);
      return;
    }
    if (status === 422 && data?.fouten && velden.toon(data.fouten)) return;
    if (status === 429) {
      fout.textContent = 'Je hebt al een paar aanvragen gestuurd. Probeer het over een kwartier nog eens, of bel ons even.';
      fout.hidden = false;
      return;
    }

    // Terugval: versturen lukte niet. De aanvraag staat klaar om te kopiëren of te mailen.
    meet('aanvraag_terugval', { soort: v.soort, status });
    const tekst = mailTekst(v);
    const onderwerp = `${form.dataset.onderwerp}: ${datumTekst(v.datum)}, ${v.aantal} personen`;
    mislukt.querySelector('[data-aanvraag-tekst]').value = tekst;
    mislukt.querySelector('[data-aanvraag-mailto]').href = `mailto:${form.dataset.email}?subject=${encodeURIComponent(onderwerp)}&body=${encodeURIComponent(tekst)}`;
    mislukt.querySelector('[data-aanvraag-gekopieerd]').hidden = true;
    form.hidden = true;
    toon(mislukt);
  });

  mislukt.querySelector('[data-aanvraag-kopieer]').addEventListener('click', async (e) => {
    const veld = mislukt.querySelector('[data-aanvraag-tekst]');
    try { await navigator.clipboard.writeText(veld.value); } catch { veld.select(); document.execCommand?.('copy'); }
    const melding = mislukt.querySelector('[data-aanvraag-gekopieerd]');
    melding.hidden = false;
    e.currentTarget.textContent = 'Gekopieerd ✓';
  });

  mislukt.querySelector('[data-aanvraag-opnieuw]').addEventListener('click', () => {
    mislukt.hidden = true;
    form.hidden = false;
    mislukt.querySelector('[data-aanvraag-kopieer]').textContent = 'Kopieer je aanvraag';
    form.elements.datum.focus();
  });
}

document.querySelectorAll('[data-aanvraag]').forEach(init);

// Links die naar het formulier springen en meteen de juiste keuze maken (bijv. 'Bedrijfsfeest of borrel')
document.querySelectorAll('[data-kies-doel]').forEach((link) => {
  link.addEventListener('click', () => {
    const form = document.querySelector(link.getAttribute('href'))?.querySelector('[data-aanvraag]');
    if (!form) return;
    form.elements.doel.value = link.dataset.kiesDoel; // zet de juiste keuzeknop aan
    form.querySelector('[name="doel"]:checked')?.dispatchEvent(new Event('input', { bubbles: true })); // een melding daarover vervalt
    setTimeout(() => form.elements.datum.focus({ preventScroll: true }), 50);
  });
});
