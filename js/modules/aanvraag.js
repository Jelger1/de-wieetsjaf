// Aanvraagformulier (De Kluis en groepen): controleert de velden en verstuurt naar data-endpoint (de Supabase-functie
// op de echte site, /api/aanvraag lokaal). De server stuurt een mail naar de zaak en een bevestiging naar de gast
// (Resend; sleutel alleen op de server).
// Lukt versturen niet, dan staat de aanvraag klaar om te kopiëren of in het mailprogramma te openen.
import { meet } from './meten.js';

const vandaag = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function datumTekst(iso) {
  const [j, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(j, m - 1, d)));
}

function labelVan(form, veld) {
  return veld.closest('[data-label]')?.dataset.label
    || form.querySelector(`label[for="${veld.id}"]`)?.firstChild?.textContent.trim().toLowerCase() || veld.name;
}

/** Het element dat rood wordt: bij keuzeknoppen de hele groep, anders het veld zelf. */
const markeerbaar = (veld) => (veld.type === 'radio' ? veld.closest('fieldset') : veld);

/**
 * Controle vóór het versturen. Lege verplichte velden komen samen in één zin ("Vul nog in: …");
 * een veld met een eigen melding (te veel personen, onjuist e-mailadres) krijgt die melding.
 */
function controleer(form) {
  const leeg = [];
  const meldingen = [];
  const gezien = new Set();
  for (const veld of form.querySelectorAll('[required], input[max]')) {
    if (gezien.has(veld.name)) continue;
    gezien.add(veld.name);
    if (veld.type === 'radio') {
      if (!form.querySelector(`input[name="${veld.name}"]:checked`)) leeg.push(veld);
    } else if (veld.required && !veld.value.trim()) leeg.push(veld);
    else if (!veld.checkValidity()) {
      const eigen = veld.validity.rangeOverflow ? veld.dataset.teVeel : veld.dataset.ongeldig;
      if (eigen) meldingen.push([veld, eigen]); else leeg.push(veld);
    }
  }
  const zinnen = [];
  if (leeg.length) zinnen.push(`Vul nog in: ${leeg.map((veld) => labelVan(form, veld)).join(', ')}.`);
  zinnen.push(...meldingen.map(([, m]) => m));
  return { velden: [...leeg, ...meldingen.map(([veld]) => veld)], melding: zinnen.join(' ') };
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
function mailTekst(v) {
  return [
    'Hallo,',
    '',
    `Ik wil graag het volgende aanvragen (${v.doel}).`,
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
  el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function schud(el) {
  el.classList.remove('is-fout');
  void el.offsetWidth;
  el.classList.add('is-fout');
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

  const markeer = (velden, melding) => {
    velden.forEach((veld) => markeerbaar(veld).setAttribute('aria-invalid', 'true'));
    fout.textContent = melding;
    fout.hidden = false;
    schud(fout);
    velden[0]?.focus();
  };
  // Rood weg zodra je het veld aanpast
  const herstel = (e) => markeerbaar(e.target)?.removeAttribute?.('aria-invalid');
  form.addEventListener('input', herstel);
  form.addEventListener('change', herstel);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (knop.getAttribute('aria-busy') === 'true') return;
    form.querySelectorAll('[aria-invalid]').forEach((veld) => veld.removeAttribute('aria-invalid'));
    const controle = controleer(form);
    if (controle.velden.length) return markeer(controle.velden, controle.melding);
    fout.hidden = true;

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
    if (status === 422 && data?.fouten) {
      const velden = Object.keys(data.fouten)
        .map((naam) => form.elements[naam])
        .map((el) => (el instanceof RadioNodeList ? el[0] : el))
        .filter((el) => el && el.name);
      return markeer(velden, Object.values(data.fouten).join(' '));
    }
    if (status === 429) return markeer([], 'Je hebt al een paar aanvragen gestuurd. Probeer het over een kwartier nog eens, of bel ons even.');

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

// Links die naar het formulier springen en meteen de juiste keuze maken (bijv. 'Bedrijfsfeest of kerstborrel')
document.querySelectorAll('[data-kies-doel]').forEach((link) => {
  link.addEventListener('click', () => {
    const form = document.querySelector(link.getAttribute('href'))?.querySelector('[data-aanvraag]');
    if (!form) return;
    form.elements.doel.value = link.dataset.kiesDoel; // zet de juiste keuzeknop aan
    setTimeout(() => form.elements.datum.focus({ preventScroll: true }), 50);
  });
});

// 'Vraag de zaal aan': zet de wens vast klaar, zodat in de aanvraag staat dat het om de zaal gaat. Eigen tekst blijft staan.
document.querySelectorAll('[data-kies-wens]').forEach((link) => {
  link.addEventListener('click', () => {
    const veld = document.querySelector(link.getAttribute('href'))?.querySelector('[data-aanvraag]')?.elements.wensen;
    if (!veld || veld.value.trim()) return;
    veld.value = link.dataset.kiesWens;
    veld.dispatchEvent(new Event('input', { bubbles: true }));
  });
});
