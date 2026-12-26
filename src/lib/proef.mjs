// Onderdelen die nog niet live mogen. Staat er "live": false in het databestand (data/stippen.json, data/kerkraads.json,
// data/prinsen.json), dan is het onderdeel er alleen in een proefbouw: op deze computer, of op het aparte proefadres van
// scripts/cloudflare-test.mjs. Niet op de echte site en ook niet op de openbare testadressen (ctx.proef, scripts/build.mjs).
// Live zetten: "live": true. Wat dan nog een open vraag heeft, blijft op de site weg (zie docs/16-muurverhalen.md).
import { esc, leesJson } from './html.mjs';

export const zichtbaar = (onderdeel, ctx) => onderdeel.live === true || ctx.proef === true;

/** Bestaat /prinsen/ in deze bouw? Alleen dan mag er ergens een link naartoe. */
export const metPrinsen = (ctx) => zichtbaar(leesJson('data/prinsen.json'), ctx);

/** Een vraag die nog openstaat, zichtbaar op de plek zelf. Alleen in een proefbouw. */
export const proefnotitie = (ctx, vraag) => (ctx.proef === true && vraag ? `<p class="proefnotitie"><strong>Vraag voor Micha:</strong> ${esc(vraag)}</p>` : '');
