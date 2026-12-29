// Waar een item bij hoort: scherm in het beheer, plek op de site en hoe het heet in meldingen en het logboek.
import { config } from './api.js';
import { verschilMenu } from '../lib/menu-regels.js';
import { verschilTijden } from '../lib/tijden-regels.js';
import { verschilBeermonday } from '../lib/beermonday-regels.js';
import { verschilArr, CHEFSMENU_ID, arrPad } from '../lib/arrangement-regels.js';

/** Plek van een menugroep: { groep, kaart }. De salades staan bij Diner en worden bij Lunch herhaald (ref); kaart.drank = drankenkaart. */
export function menuPlek(id) {
  for (const kaart of config.menukaart || []) for (const groep of kaart.groepen) if (groep.id === id) return { groep, kaart };
  return null;
}

export function soortInfo(soort, id, data) {
  const titel = data?.titel || id;
  if (soort === 'menukaart') {
    const { titel: op, drank } = menuPlek(id)?.kaart || {};
    const kaart = drank ? 'drankenkaart' : op;
    const naam = kaart && kaart !== titel ? `${titel} (${kaart})` : titel;
    return { naam, wat: 'deze groep', route: `#/menukaart/${encodeURIComponent(id)}`, site: `${config.basis}/${drank ? 'drankenkaart' : 'menukaart'}/#g-${id}`, verschil: verschilMenu };
  }
  if (soort === 'openingstijden') return { naam: 'Openingstijden', wat: 'de openingstijden', route: '#/openingstijden', site: `${config.basis}/contact/#openingstijden`, verschil: verschilTijden };
  if (soort === 'beermonday') return { naam: 'Beermonday', wat: 'Beermonday', route: '#/beermonday', site: `${config.basis}/agenda/beermonday/`, verschil: verschilBeermonday };
  if (soort === 'arrangement') {
    const chef = id === CHEFSMENU_ID;
    return { naam: titel, wat: chef ? 'het Chefsmenu' : 'dit arrangement', route: `#/${chef ? 'menukaart' : 'arrangementen'}/${encodeURIComponent(id)}`, site: `${config.basis}${arrPad(encodeURIComponent(id))}`, verschil: verschilArr };
  }
  return { naam: titel, wat: 'dit evenement', route: `#/agenda/${encodeURIComponent(id)}`, site: `${config.basis}/agenda/${encodeURIComponent(id)}/`, verschil: () => '' };
}
