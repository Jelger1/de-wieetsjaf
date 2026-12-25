// Bouwstenen voor formuliervelden. Klopt er iets niet, dan staat dat in één zin onder het veld (js/lib/velden.js).
// De teksten staan op het veld: data-leeg (niets ingevuld), data-ongeldig en data-te-veel (hoger dan max).

export const optioneel = '<span class="optioneel">(optioneel)</span>';

/** De regel voor de melding. Laat aria-describedby van het veld naar `${id}-fout` wijzen. */
export const foutregel = (id) => `<p class="veld__fout" id="${id}-fout" hidden></p>`;

/** Eén invoerveld met label. rest = de overige attributen, zoals type, required en de teksten voor de melding. */
export const veld = (id, naam, label, rest) => `<div class="veld"><label for="${id}">${label}</label><input class="invoer" id="${id}" name="${naam}" ${rest} aria-describedby="${id}-fout">${foutregel(id)}</div>`;
