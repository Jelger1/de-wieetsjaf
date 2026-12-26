// Kerkraadse zinnen, letter voor letter uit het woordenboek (data/kerkraads.json): op viltjes bij Over ons en op de pagina
// 'niet gevonden'. Zolang daar "live": false staat, zijn ze er alleen in een proefbouw.
import { esc, html, leesJson } from '../lib/html.mjs';
import { zichtbaar } from '../lib/proef.mjs';

/** Wat je doorstuurt: de zin met een punt erachter (als er nog niets staat), en dan wat hij betekent. */
const doorgestuurd = ({ li, nl }) => `${li}${/[.!?]$/.test(li) ? '' : '.'} Dat is Kerkraads voor: ${nl.charAt(0).toLowerCase()}${nl.slice(1)}`;

/** 'Los ’t diech' hoort op één regel. */
const zin = (li) => esc(li).replace(/ ’t /g, '&nbsp;’t&nbsp;');

let data;
const lees = () => (data ??= leesJson('data/kerkraads.json'));

export function viltjes(ctx) {
  const { bron, zinnen } = lees();
  if (!zichtbaar(lees(), ctx)) return '';
  return html`<section class="sectie donker kerkraads" id="kerkraads" aria-labelledby="kerkraads-titel">
  <div class="container">
    <h2 id="kerkraads-titel">Wieëtsjaf is Kerkraads voor café</h2>
    <p class="lead">Kerkraads is het dialect van Kerkrade. Probeer deze zinnen ook eens:</p>
  </div>
  <div class="kerkraads__bar">
    <ul class="viltjes" role="list">
      ${zinnen.map((z) => html`<li class="viltje">
        <p class="viltje__zin" lang="li">${zin(z.li)}</p>
        <p class="viltje__betekenis">${esc(z.nl)}</p>
        <button class="viltje__stuur alleen-js" type="button" data-stuur="${esc(doorgestuurd(z))}" data-stuur-pad="/over-ons/#kerkraads" data-stuur-wat="kerkraads"><span data-stuur-naam>Stuur door</span><span class="sr-only">: ${esc(z.nl)}</span></button>
      </li>`)}
    </ul>
  </div>
  <div class="container">
    <p class="klein">De zinnen komen uit <a href="${esc(bron.url)}" rel="noopener">${esc(bron.naam)}</a>.</p>
  </div>
</section>`;
}

/** Op de pagina 'niet gevonden': ook wie verdwaald is, komt er wel. */
export function verdwaald(ctx) {
  const { li, nl } = lees().verdwaald;
  return zichtbaar(lees(), ctx) ? html`<p class="verdwaald"><q lang="li">${zin(li)}</q> <span>Dat is Kerkraads voor: ${esc(nl.charAt(0).toLowerCase() + nl.slice(1))}.</span></p>` : '';
}
