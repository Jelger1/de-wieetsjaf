// Foto's groter bekijken: tik op een foto en hij groeit vanaf zijn plek tot het hele scherm (js/modules/fotos.js).
// Zo gebruik je het: fotoLink('sleutel', …) in plaats van picture('sleutel', …). De paginaschil (layout.mjs) ziet dat en
// zet de kijker erbij; alle foto's van een pagina vormen samen één reeks. Zonder JavaScript opent de link gewoon de foto.
// 'link' is een klasse voor de link om de foto, voor als die zelf een plek in het raster heeft.
import { esc, icoon, picture, beeldPad, beeldAlt } from '../lib/html.mjs';

export const fotoLink = (key, { link = '', ...opties } = {}) => `<a class="fotolink${link ? ` ${link}` : ''}" href="${beeldPad(key)}" data-foto aria-label="${esc(`Bekijk groter: ${opties.alt ?? beeldAlt(key)}`)}">${picture(key, opties)}</a>`;

export const fotosKijker = () => `<template id="fotos-sjabloon">
    <dialog class="fotos donker" aria-label="Foto’s">
      <div class="fotos__strook" data-deel="strook" tabindex="0" role="group" aria-label="Foto’s, blader met de pijltjestoetsen"></div>
      <button type="button" class="schermknop fotos__sluit" data-actie="sluiten" aria-label="Sluiten">${icoon('sluiten')}</button>
      <div class="fotos__balk">
        <button type="button" class="schermknop" data-actie="vorige" aria-label="Vorige foto">${icoon('vorige')}</button>
        <p class="fotos__teller" data-deel="teller" aria-live="polite"></p>
        <button type="button" class="schermknop" data-actie="volgende" aria-label="Volgende foto">${icoon('volgende')}</button>
      </div>
    </dialog>
  </template>`;
