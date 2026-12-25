// Toont 'Nu open tot …' en markeert vandaag in tijdtabellen. Zonder JavaScript staat de volledige tabel er gewoon.
import { status, nuInKerkrade, tijdenVoor, fmtBereik, fmtTijd, naarMinuten } from './tijden.js';
import { vulMetPunten } from '../lib/punt.js';

const hoofdletter = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export function initOpeningsstatus(config) {
  const data = config?.tijden;
  if (!data) return;
  const zaak = status(data, 'zaak');
  const keuken = status(data, 'keuken');
  const nu = nuInKerkrade();
  const nogDicht = Boolean(zaak.vandaag) && zaak.open === false && !zaak.straks; // vandaag wel open, maar nu nog niet

  // De keuken gaat later open en eerder dicht dan de zaak: 'vanaf 11.00 uur', 'tot 20.00 uur' of 'gesloten'
  const keukenTekst = () => {
    const [van, tot] = keuken.vandaag;
    if (keuken.open) return `keuken tot ${fmtTijd(tot)} uur`;
    if (keuken.open === null) return ''; // afwijkende dag zonder vaste tijden: niets zeggen wat we niet weten
    return nu.minuten < naarMinuten(van) ? `keuken vanaf ${fmtTijd(van)} uur` : 'keuken gesloten';
  };
  document.querySelectorAll('[data-status]').forEach((el) => {
    const s = el.dataset.status === 'keuken' ? keuken : zaak;
    // In een eigen span: dan loopt de regel als gewone tekst door, en breekt hij hooguit bij het puntje
    const regel = document.createElement('span');
    // Nog niet open: op de homepage (telefoon) staat dit nergens anders, dus daar ook de keuken van vandaag erbij
    const erbij = nogDicht && el.classList.contains('held__status') && keuken.vandaag?.every(Boolean) ? `keuken ${fmtBereik(keuken.vandaag)}` : el.dataset.status === 'zaak' && zaak.open && keuken.vandaag ? keukenTekst() : '';
    vulMetPunten(regel, [s.tekst, erbij.replaceAll(' ', '\u00a0')].filter(Boolean));
    el.replaceChildren(regel);
    el.dataset.open = s === zaak && nogDicht ? 'straks' : String(s.open);
    el.hidden = false;
  });
  document.querySelectorAll('[data-vandaag]').forEach((el) => {
    const soort = el.dataset.vandaag;
    const { tijden, label, toelichting, afwijkend } = tijdenVoor(data, soort, nu.iso, nu.dag);
    // Dicht voor vandaag? Dan telt alleen nog wanneer de deur weer opengaat (op een feestdag met de naam van die dag ervoor).
    if (soort === 'keuken' && zaak.straks) {
      el.textContent = zaak.vandaag ? `Nu gesloten, ${zaak.straks}` : [label, zaak.straks].filter(Boolean).map(hoofdletter).join('. ');
      return;
    }
    // Feestdag: onder de tijd van de zaak staat dan waarvoor we open zijn, of welke dag het is
    if (afwijkend && soort === 'keuken' && !tijden) {
      el.textContent = hoofdletter(toelichting || label || '');
      return;
    }
    // 'Vandaag' staat er al boven
    el.textContent = soort === 'zaak' ? fmtBereik(tijden) : tijden ? `Keuken ${fmtBereik(tijden)}` : 'Keuken gesloten';
  });
  // Op een feestdag geldt de gewone tijd niet: dan ook geen '(vandaag)' in de weektabel
  document.querySelectorAll('table[data-tijden] tr[data-dag]').forEach((tr) => {
    if (tr.dataset.dag === nu.dag && !tijdenVoor(data, 'zaak', nu.iso, nu.dag).afwijkend) tr.dataset.vandaag = 'true';
  });
}
