// Rekenwerk voor een wandelroute op de kaart. Zonder browser te testen (tests/unit/route-volgen.test.mjs).
// Punten zijn [x, y] in meters vanaf de linkerbovenhoek van de kaart.

/** Per punt: hoeveel meter er dan gelopen is. */
export function gelopen(route) {
  const uit = [0];
  for (let i = 1; i < route.length; i++) uit.push(uit[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
  return uit;
}

/** Breedte- en lengtegraad naar de kaart */
export const opKaart = (k, lat, lon) => [lon * k.kx - k.x0, k.y0 - lat * k.ky];

/**
 * Waar op de route ben je? Geeft { langs, afstand } in meters. De route komt soms twee keer langs dezelfde plek: weten we
 * waar je net was (vorige), dan telt een stuk dat daar ver vandaan ligt minder mee. Dat scheelt hooguit 35 meter: na een
 * tijd met je telefoon in je zak vindt hij je nieuwe plek dus meteen terug.
 */
export function plekOpRoute(route, meters, [x, y], vorige = null) {
  let beste = null;
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, ay] = route[i]; const dx = route[i + 1][0] - ax; const dy = route[i + 1][1] - ay; const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    const afstand = Math.hypot(x - ax - t * dx, y - ay - t * dy); const langs = meters[i] + t * Math.sqrt(l2);
    const telt = afstand + (vorige === null ? langs * 0.001 : Math.min(35, Math.max(0, Math.abs(langs - vorige) - 60) * 0.08));
    if (!beste || telt < beste.telt) beste = { telt, langs, afstand };
  }
  return { langs: beste.langs, afstand: beste.afstand };
}

/** Bij welke stap hoort dit punt? starts = per stap het aantal meters waar hij begint. */
export function stapBij(starts, langs) {
  let n = 0;
  for (let i = 0; i < starts.length; i++) if (starts[i] <= langs + 12) n = i;
  return n;
}

/** Punt op de route na zoveel meter */
export function puntNa(route, meters, langs) {
  const i = Math.max(0, meters.findIndex((m) => m >= langs) - 1); const l = meters[i + 1] - meters[i] || 1; const t = Math.max(0, Math.min(1, (langs - meters[i]) / l));
  return [route[i][0] + (route[i + 1][0] - route[i][0]) * t, route[i][1] + (route[i + 1][1] - route[i][1]) * t];
}

export const afstandTekst = (m) => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${(Math.round(m / 100) / 10).toFixed(1).replace('.', ',')} km`);
