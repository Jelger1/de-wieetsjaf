// De stadsprinsen aan de muur (/prinsen/): typ je geboortejaar of een naam en de spot gaat aan boven de goede lijst.
// Namen en volgorde: data/prinsen.json. De portretten maakt scripts/prinsen.py: in muur.webp staan alle kleine portretten bij
// elkaar, in de volgorde van 'jaren' in portretten.json; van elk jaar is er ook een grote, zoals 1983.webp.
import { esc, html, icoon, leesJson } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop } from '../templates/layout.mjs';
import { fotoLink } from '../templates/fotos.mjs';
import { zichtbaar } from '../lib/proef.mjs';
import { plekAanDeMuur } from '../../js/lib/prinsen-zoek.js';

export const PRINSEN = leesJson('data/prinsen.json');
const FOTOS = leesJson('assets/images/prinsen/portretten.json');
const TV = 3; // zoveel lijsten breed is de tv

// Een prins met zijn muts en veren, getekend: voor wie (nog) geen foto heeft
const PRINS = `<svg hidden><symbol id="prins" viewBox="0 0 54 55"><g fill="currentColor"><path d="M6 55c1-12 9-16 21-16s20 4 21 16z"/><circle cx="27" cy="31" r="8.2"/><path d="M17 26.5C15 17 18 8 28.500 2 30 10 36 17 37.500 25.500 31 28.500 23 28.800 17 26.500z"/></g><path d="M31 9c7-7 15-3 16 9M31 11c5-4 11 0 11 9" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/><path d="M18 45l9 8 9-8" fill="none" stroke="#fbf7ee" stroke-width="1.800"/></symbol></svg>`;
const TEKENING = '<svg class="portret__prins" aria-hidden="true" focusable="false"><use href="#prins"/></svg>';

export default function prinsen(ctx) {
  if (!zichtbaar(PRINSEN, ctx)) return [];
  const { prinsen: lijst, kolommenRechts, bron } = PRINSEN;
  const kruimel = [{ label: 'Over ons', href: '/over-ons/' }, { label: 'De stadsprinsen aan onze muur', href: '/prinsen/' }];
  const kolommen = Math.ceil(lijst.length / 3) + TV;
  // Alle kleine portretten staan in één beeld; in elke lijst schuift dat beeld naar het goede vakje
  const beeld = `--portretten:url(/assets/images/prinsen/muur.webp?v=${FOTOS.versie});--vakken:${FOTOS.kolommen};--rijen:${FOTOS.rijen};`;

  const portret = ([jaren, naam], i) => {
    const { kolom, rij, kant } = plekAanDeMuur(i, kolommenRechts);
    const vak = kolommen + 1 - kolom - (kant === 'links' ? TV : 0);
    const rand = vak <= 2 ? ' class="aan-de-linkerrand"' : vak >= kolommen - 1 ? ' class="aan-de-rechterrand"' : '';
    const [eerste, ...later] = jaren.split('-');
    const n = naam ? FOTOS.jaren.indexOf(Number(eerste)) : -1; // een lege naam: die prins wil er liever niet bij staan, dus ook zijn foto niet
    const foto = n < 0
      ? `<span class="portret__foto">${TEKENING}</span>`
      : `<span class="portret__foto met-foto" style="--x:${n % FOTOS.kolommen};--y:${Math.floor(n / FOTOS.kolommen)}"></span>`;
    return `<li id="${eerste}"${rand} style="grid-area:${rij}/${vak};--rij:${rij}"><a class="portret" href="#${eerste}" data-jaren="${jaren}"${naam ? '' : ' data-zonder-naam'}><span class="portret__lijst">${foto}<span class="portret__jaar">${eerste}${later.length ? `<span class="sr-only"> en ${later.join(' en ')}</span>` : ''}</span></span> <span class="portret__naam">${esc(naam || 'Naam weggelaten')}</span></a></li>`;
  };

  return pagina(ctx, {
    pad: '/prinsen/',
    titel: 'De stadsprinsen van Kerkrade aan onze muur',
    omschrijving: `Wie was carnavalsprins van Kerkrade in jouw geboortejaar? Zoek op jaar of naam. De portretten hangen bij Dé Wieëtsjaf aan de muur, het oudste is van ${lijst[0][0]}.`,
    noindex: !PRINSEN.live,
    ogBeeld: '/assets/og/og-prinsen.jpg',
    modules: ['prinsen'],
    bodyKlasse: 'pagina-prinsen',
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    inhoud: html`${PRINS}
${paginakop(ctx, {
      klasse: 'paginakop--prinsen',
      titel: 'De stadsprinsen aan onze muur',
      lead: 'Stadsprinsen zijn de carnavalsprinsen van Kerkrade. Wie was prins in jouw geboortejaar?',
      kruimel,
      extra: html`<div class="veld prinszoek alleen-js">
      <label for="prinszoek">Typ je geboortejaar of een naam</label>
      <div class="zoekveld">${icoon('zoek')}<input class="invoer" id="prinszoek" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" data-prinszoek></div>
    </div>
    <div class="prinskaart alleen-js" data-prinskaart style="${beeld}">
      <div class="portret portret--groot" aria-hidden="true">
        <span class="portret__lijst"><span class="portret__foto" data-kaart="foto">${TEKENING}<img class="portret__scherp" data-kaart="scherp" alt="" hidden></span><span class="portret__jaar" data-kaart="jaar">?</span></span>
      </div>
      <div class="prinskaart__tekst">
        <div aria-live="polite">
          <p class="prinskaart__naam" data-kaart="naam">Wie hangt hier?</p>
          <p data-kaart="regel">Je kunt ook op een lijst aan de muur tikken.</p>
          <p data-kaart="plek"></p>
          <p class="sr-only" data-kaart="hoorbaar"></p>
        </div>
      </div>
      <div class="prinskaart__knoppen">
        <button class="knop knop--rand" type="button" data-kaart="zomaar">Toon zomaar een prins</button>
        <div class="prinskaart__blader" data-kaart="blader" hidden>
          <button class="schermknop" type="button" data-blader="-1" aria-label="Vorige prins">${icoon('vorige')}</button>
          <span data-kaart="teller"></span>
          <button class="schermknop" type="button" data-blader="1" aria-label="Volgende prins">${icoon('volgende')}</button>
        </div>
        <button class="knop knop--rand" type="button" data-kaart="stuur" hidden><span data-stuur-naam>Stuur door</span></button>
      </div>
    </div>`,
    })}
<section class="prinsenmuur" aria-label="De muur">
  <a class="skiplink prinsenmuur__verder" href="#na-de-muur">Sla de muur over</a>
  <div class="prinsenmuur__schuif" data-muurschuif>
    <div class="prinsenmuur__wand" data-muur data-kolommen-rechts="${kolommenRechts}" style="${beeld}--kolommen:${kolommen}">
      <ol class="prinsenmuur__lijsten">
        ${lijst.map(portret)}
      </ol>
      <div class="prinsenmuur__tv" style="grid-area:1/${kolommen + 1 - kolommenRechts - TV}/4/span ${TV}" aria-hidden="true"></div>
    </div>
  </div>
</section>
<section class="sectie" id="na-de-muur" tabindex="-1">
  <div class="container raster-7-5">
    <div class="proza stapel">
      <h2>Zo hangen ze in de zaak</h2>
      <p>Kom gerust kijken wie je herkent.</p>
      <p>${reserveerKnop(ctx, { bron: 'prinsen' })}</p>
      <p class="klein">De namen, jaren en portretten komen van carnavalsvereniging <a href="${esc(bron.url)}" rel="noopener">${esc(bron.naam)}</a>. ${esc(bron.krant)} Klopt er iets niet, of sta je er liever niet bij? Mail naar <a href="mailto:${esc(ctx.site.email)}">${esc(ctx.site.email)}</a>.</p>
    </div>
    ${fotoLink('prinsenmuur', { klasse: 'foto foto--32', sizes: '(min-width: 48rem) 30rem, 100vw' })}
  </div>
</section>`,
  });
}
