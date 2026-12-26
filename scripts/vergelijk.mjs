// Moet de site opnieuw gebouwd worden? Hoort bij scripts/inhoud-ophalen.mjs --vergelijk.

/**
 * online: per adres de vingerafdruk die daar staat ('' = die is er nog niet, null = het adres was even niet te bereiken).
 * Eén adres dat achterloopt is genoeg. Een adres dat niet te bereiken is, telt niet mee; is geen enkel adres te bereiken, dan bouwen.
 */
export const moetBouwen = (online, afdruk) => online.some((o) => o !== null && o !== afdruk) || online.every((o) => o === null);
