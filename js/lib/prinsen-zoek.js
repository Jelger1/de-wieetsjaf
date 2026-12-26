// Zoeken in de prinsen aan de muur (js/modules/prinsen.js). Een prins is { jaren: [1983], naam: 'Jan Jansen' }.
// Scripts gaan altijd mee naar de echte site, ook als de prinsen nog niet live zijn. Zet hier dus geen echte namen neer.

/** Zonder accenten en hoofdletters, zodat 'andre' ook André vindt. */
export const kaal = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** De woorden van een naam zoals je ze hoort: mensen halen f en v, c en k, en ij, y en i door elkaar. Leestekens tellen niet. */
const woorden = (t) => kaal(t).replace(/f/g, 'v').replace(/c/g, 'k').replace(/ij|y/g, 'i').split(/[^a-z]+/).filter(Boolean);

/** Een naam met een umlaut vind je ook als je hem uitschrijft: ö als oe, ü als ue. */
const namen = (naam) => [...woorden(naam), ...woorden(naam.normalize('NFD').replace(/([aou])\u0308/gi, '$1e'))];

/** Het jaartal in wat iemand typt: '1983', 'prins 1983', '23-04-1983', '19 83' of kortweg '83'. */
function jaartal(vraag, prinsen) {
  const cijfers = vraag.match(/\d+/g) || [];
  const heel = cijfers.find((c) => c.length === 4) ?? (/^\d\d \d\d$/.test(vraag) ? cijfers.join('') : null);
  if (heel) return Number(heel);
  // '83' kan alleen 1983 zijn; 19 en 20 zijn nog het begin van een jaartal
  const [kort] = cijfers, laatste = prinsen.at(-1).jaren.at(-1);
  if (!/^\D?\d\d$/.test(vraag) || prinsen.some((p) => String(p.jaren[0]).startsWith(kort))) return null;
  const jaar = laatste - (laatste % 100) + Number(kort);
  return jaar > laatste ? jaar - 100 : jaar;
}

/**
 * Zoekt op naam of jaar. Geeft { soort, treffers }, met in treffers de plaatsen in de lijst.
 * soort: 'leeg' (nog niets te zoeken), 'deel' (nog geen heel jaartal: de muur licht alvast op), 'raak', of waarom er geen prins is:
 * 'oorlog', 'corona', 'eerder' (vóór de eerste prins), 'later' (nog niet uitgeroepen) of 'geen'.
 */
export function zoekPrins(prinsen, vraag) {
  const q = kaal(vraag), jaar = jaartal(q, prinsen);
  const waar = (kan) => prinsen.flatMap((p, i) => (kan(p) ? [i] : []));
  if (jaar) {
    const treffers = waar((p) => p.jaren.includes(jaar));
    if (treffers.length) return { soort: 'raak', treffers };
    if (jaar < prinsen[0].jaren[0]) return { soort: 'eerder', treffers };
    if (jaar > prinsen.at(-1).jaren.at(-1)) return { soort: 'later', treffers };
    return { soort: jaar <= 1945 ? 'oorlog' : 'corona', treffers };
  }
  const gezocht = woorden(q).filter((w) => !/^(stads)?prins$/.test(w));
  if (!/[a-z]/.test(q)) {
    const begin = q.match(/\d+/g)?.at(-1);
    if (!begin) return { soort: 'leeg', treffers: [] };
    return { soort: begin.length < 4 ? 'deel' : 'geen', treffers: waar((p) => p.jaren.some((j) => String(j).startsWith(begin))) };
  }
  if (gezocht.join('').length < 2) return { soort: 'leeg', treffers: [] };
  // Elk woord moet aan het begin van een deel van de naam staan: 'jan j' vindt Jan-Peter Jansen, 'ansen' vindt niemand
  const treffers = waar((p) => { const delen = namen(p.naam); return gezocht.every((w) => delen.some((d) => d.startsWith(w))); });
  return { soort: treffers.length ? 'raak' : 'geen', treffers };
}

/** Waar hangt nummer i? De eerste hangt rechtsboven; elke rij van drie gaat naar beneden, daarna een rij naar links. */
export function plekAanDeMuur(i, kolommenRechts) {
  const kolom = Math.floor(i / 3) + 1, rechts = kolom <= kolommenRechts;
  const vanaf = rechts ? kolommenRechts + 1 - kolom : kolom - kolommenRechts;
  return { kolom, rij: (i % 3) + 1, kant: rechts ? 'rechts' : 'links', vanaf };
}

/** Dezelfde plek in woorden: 'In de zaak: middelste rij, 3e lijst links van de tv' */
export function plekInWoorden(i, kolommenRechts) {
  const { rij, kant, vanaf } = plekAanDeMuur(i, kolommenRechts);
  return `In de zaak: ${['bovenste', 'middelste', 'onderste'][rij - 1]} rij, ${vanaf === 1 ? 'direct' : `${vanaf}e lijst`} ${kant} van de tv`;
}

/** '1983' of '1953 en 1954' */
export const jarenInWoorden = (jaren) => jaren.join(' en ');
