// Toont 'Nu open tot …' en markeert vandaag in tijdtabellen. Zonder JavaScript staat de volledige tabel er gewoon.
import { status, nuInKerkrade, tijdenVoor, fmtBereik } from './tijden.js';
import { vulMetPunten } from '../lib/punt.js';

export function initOpeningsstatus(config) {
  const data = config?.tijden;
  if (!data) return;
  const zaak = status(data, 'zaak');
  const keuken = status(data, 'keuken');
  const nu = nuInKerkrade();

  document.querySelectorAll('[data-status]').forEach((el) => {
    const s = el.dataset.status === 'keuken' ? keuken : zaak;
    if (el.dataset.status === 'zaak' && zaak.open && keuken.vandaag) {
      vulMetPunten(el, [zaak.tekst, keuken.open ? `keuken tot ${keuken.vandaag[1].replace(':', '.')} uur` : 'keuken gesloten']);
    } else el.textContent = s.tekst;
    el.dataset.open = String(s.open);
    el.hidden = false;
  });
  document.querySelectorAll('[data-vandaag]').forEach((el) => {
    const soort = el.dataset.vandaag;
    const { tijden, label, toelichting, afwijkend } = tijdenVoor(data, soort, nu.iso, nu.dag);
    // Feestdag: onder de tijd van de zaak staat dan waarvoor we open zijn, of welke dag het is
    if (afwijkend && soort === 'keuken' && !tijden) {
      const uitleg = toelichting || label || '';
      el.textContent = uitleg.charAt(0).toUpperCase() + uitleg.slice(1);
      return;
    }
    el.textContent = soort === 'zaak' ? (tijden ? fmtBereik(tijden) : 'Vandaag gesloten') : (tijden ? `Keuken ${fmtBereik(tijden)}` : 'Keuken vandaag gesloten');
  });
  // Op een feestdag geldt de gewone tijd niet: dan ook geen '(vandaag)' in de weektabel
  document.querySelectorAll('table[data-tijden] tr[data-dag]').forEach((tr) => {
    if (tr.dataset.dag === nu.dag && !tijdenVoor(data, 'zaak', nu.iso, nu.dag).afwijkend) tr.dataset.vandaag = 'true';
  });
}
