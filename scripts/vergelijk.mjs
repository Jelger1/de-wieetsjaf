// Moet de site opnieuw gebouwd worden? Hoort bij scripts/inhoud-ophalen.mjs --vergelijk.

/**
 * online: per adres de vingerafdruk die daar staat ('' = die is er nog niet, null = het adres was even niet te bereiken).
 * Eén adres dat achterloopt is genoeg. Een adres dat niet te bereiken is, telt niet mee; is geen enkel adres te bereiken, dan bouwen.
 */
export const moetBouwen = (online, afdruk) => online.some((o) => o !== null && o !== afdruk) || online.every((o) => o === null);

/**
 * Hetzelfde voor de bieren uit Untappd. Weten we de lijst van nu niet (bier = ''), dan is er niets te vergelijken en hoeft er niets:
 * anders zou de site bij een storing van Untappd elke tien minuten opnieuw gebouwd worden.
 */
export const andereBieren = (online, bier) => Boolean(bier) && online.some((o) => o !== null && o !== bier);
