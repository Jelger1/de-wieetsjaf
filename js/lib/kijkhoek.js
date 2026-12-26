// Rekenen met kijkrichtingen in een 360°-foto (js/modules/rondkijken.js). Alle hoeken in radialen.
// draai: 0 = het midden van de foto, positief = naar rechts. hoogte: positief = omhoog.
// Een plek op het scherm is in css-pixels vanaf het midden: x naar rechts, y omhoog. f = de brandpuntsafstand.

export const RAD = Math.PI / 180;

/** De stand van de camera als drie kolommen: rechts, omhoog en vooruit. */
export function camera(draai, hoogte) {
  const [sd, cd, sh, ch] = [Math.sin(draai), Math.cos(draai), Math.sin(hoogte), Math.cos(hoogte)];
  return [cd, 0, -sd, -sd * sh, ch, -cd * sh, sd * ch, sh, cd * ch];
}

/** Een richting als pijl van lengte 1. */
export const pijl = (draai, hoogte) => [Math.cos(hoogte) * Math.sin(draai), Math.sin(hoogte), Math.cos(hoogte) * Math.cos(draai)];

/** Waar staat een richting (pijl) op het scherm? null als hij achter je ligt. */
export function opScherm(m, [a, b, c], f) {
  const ver = m[6] * a + m[7] * b + m[8] * c;
  if (ver < 0.05) return null;
  return [f * (m[0] * a + m[1] * b + m[2] * c) / ver, f * (m[3] * a + m[4] * b + m[5] * c) / ver];
}

/** De kortste weg van de ene draai naar de andere, ook over de naad van de foto heen. */
export const kortsteDraai = (van, naar) => van + Math.atan2(Math.sin(naar - van), Math.cos(naar - van));

/**
 * De kijkrichting waarbij de plek (draai, hoogte) op (x, y) op het scherm komt, bijvoorbeeld boven een kaartje dat
 * de onderkant bedekt. begrens: hoe ver je omhoog en omlaag kunt kijken.
 */
export function mik(draai, hoogte, x, y, f, begrens = (h) => h) {
  const doel = pijl(draai, hoogte);
  let a = draai, b = begrens(hoogte);
  for (let i = 0; i < 16; i++) {
    const p = opScherm(camera(a, b), doel, f);
    if (!p) break;
    a += (p[0] - x) / f / Math.max(Math.cos(b), 0.3);
    b = begrens(b + (p[1] - y) / f);
  }
  return [a, b];
}
