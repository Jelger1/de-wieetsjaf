// Vertrektijd en terugkomtijd bij de wandelroutes (/wandelen/). Werkt in de browser en in de bouwstap.
import { naarMinuten } from '../modules/tijden.js';

export const STANDAARD_VERTREK = '13:00';
const EERSTE = 10 * 60;
const SPELING = 30; // na de wandeling nog een half uur om te bestellen
const tweeCijfers = (n) => String(n).padStart(2, '0');

/** '13:00' + 80 minuten → '14.20' */
export function terugOm(vertrek, minuten) {
  const t = (naarMinuten(vertrek) + minuten) % 1440;
  return `${tweeCijfers(Math.floor(t / 60))}.${tweeCijfers(t % 60)}`;
}

/** Elk half uur vanaf 10.00 uur, zolang je ook na de langste route een half uur voor sluitingstijd van de keuken terug bent. */
export function vertrektijden(keuken, langste) {
  const sluit = Math.min(...Object.values(keuken).filter((t) => Array.isArray(t) && t[1]).map((t) => naarMinuten(t[1])));
  const tijden = [];
  for (let t = EERSTE; t + langste + SPELING <= sluit; t += 30) tijden.push(`${tweeCijfers(Math.floor(t / 60))}:${tweeCijfers(t % 60)}`);
  return tijden;
}
