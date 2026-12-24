// Waar een item bij hoort: scherm in het beheer, plek op de site en hoe het heet in meldingen en het logboek.
import { config } from './api.js';
import { verschilMenu } from '../lib/menu-regels.js';
import { verschilTijden } from '../lib/tijden-regels.js';

/** Plek van een menugroep: { groep, kaart }. De salades staan bij Diner en worden bij Lunch herhaald (ref). */
export function menuPlek(id) {
  for (const kaart of config.menukaart || []) for (const groep of kaart.groepen) if (groep.id === id) return { groep, kaart };
  return null;
}

export function soortInfo(soort, id, data) {
  const titel = data?.titel || id;
  if (soort === 'menukaart') {
    const kaart = menuPlek(id)?.kaart.titel;
    const naam = kaart && kaart !== titel ? `${titel} (${kaart})` : titel;
    return { naam, wat: 'deze groep', route: `#/menukaart/${encodeURIComponent(id)}`, site: `${config.basis}/menukaart/#g-${id}`, verschil: verschilMenu };
  }
  if (soort === 'openingstijden') return { naam: 'Openingstijden', wat: 'de openingstijden', route: '#/openingstijden', site: `${config.basis}/contact/#openingstijden`, verschil: verschilTijden };
  return { naam: titel, wat: 'dit evenement', route: `#/agenda/${encodeURIComponent(id)}`, site: `${config.basis}/agenda/${encodeURIComponent(id)}/`, verschil: () => '' };
}
