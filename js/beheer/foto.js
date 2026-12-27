// Foto's in het beheer: kiezen uit onze eigen foto's of zelf uploaden. Gebruikt door de agenda en de arrangementen.
import { config, fotoUploaden, uploadUrl, foutTekst } from './api.js';
import { esc, $, $$, hulp, venster, bezig } from './ui.js';
import { LIMIET, maakId } from '../lib/agenda-regels.js';

export const fotoVan = (sleutel) => config.fotos.find((f) => f.sleutel === sleutel);
export function fotoSrc(afbeelding, info) {
  if (!afbeelding) return '';
  if (afbeelding.startsWith('upload:')) return info ? uploadUrl(afbeelding.slice(7), info) : '';
  return fotoVan(afbeelding)?.src || '';
}

// ------------------------------------------------------------------------------------------- foto kiezen
export function kiesFoto(huidig, titel) {
  return new Promise((klaar) => {
    let gekozen = null;
    let bestand = null;
    const d = venster(`<div class="venster__binnen">
      <h2 class="venster__titel">Kies een foto</h2>
      <div class="tabs" role="tablist">
        <button type="button" role="tab" id="tab-bieb" aria-controls="paneel-bieb" aria-selected="true">Onze foto’s</button>
        <button type="button" role="tab" id="tab-upload" aria-controls="paneel-upload" aria-selected="false" tabindex="-1">Eigen foto uploaden</button>
      </div>
      <div id="paneel-bieb" role="tabpanel" aria-labelledby="tab-bieb" class="stapel stapel--klein">
        <label class="sr-only" for="foto-zoek">Zoek een foto</label>
        <input class="invoer" type="search" id="foto-zoek" placeholder="Zoek, bijvoorbeeld wijn, gondel of bier" autocomplete="off">
        <div class="fotos" data-fotos>${config.fotos.map((f) => `<button type="button" data-foto="${esc(f.sleutel)}" data-zoek="${esc(`${f.sleutel} ${f.alt}`.toLowerCase())}" aria-pressed="${f.sleutel === huidig.afbeelding}" aria-label="${esc(f.alt)}"><img src="${esc(f.src)}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>
      </div>
      <div id="paneel-upload" role="tabpanel" aria-labelledby="tab-upload" class="stapel" hidden>
        <label class="upload" data-sleep>
          <span data-upload-voorbeeld class="upload__voorbeeld" hidden></span>
          <strong data-upload-kop>Sleep een foto hierheen</strong>
          <span class="knop knop--rand knop--klein">Of kies een bestand</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" class="sr-only" data-bestand>
          <span class="veld__uitleg">Liefst liggend, scherp en minstens 1600 pixels breed. Geen tekst of logo’s in beeld. Alleen foto’s die je zelf hebt gemaakt of mag gebruiken.</span>
        </label>
        <div class="veld">
          <label for="foto-alt">Wat staat er op de foto? ${hulp('Een telefoon leest dit voor aan bezoekers die slecht zien, en Google gebruikt het. Bijvoorbeeld: ‘Drie glazen rode wijn met kleine gerechtjes op een houten tafel’.', 'Waarom beschrijven?')}</label>
          <input type="text" class="invoer" id="foto-alt" maxlength="${LIMIET.alt}" value="${esc(huidig.afbeelding.startsWith('upload:') ? huidig.info?.alt || '' : '')}">
          <p class="veld__fout" data-fout-upload role="alert" hidden></p>
        </div>
        <div class="knoppen knoppen--eind"><button class="knop" type="button" data-upload>Foto gebruiken</button></div>
      </div>
      <div class="knoppen knoppen--eind"><button class="knop knop--rand" type="button" data-sluit>Annuleren</button></div>
    </div>`, { klasse: 'venster--breed' });
    d.addEventListener('close', () => klaar(gekozen));
    $('[data-sluit]', d).addEventListener('click', () => d.close());

    // tabs
    const tabs = $$('[role="tab"]', d);
    const kies = (tab) => {
      for (const t of tabs) {
        const actief = t === tab;
        t.setAttribute('aria-selected', String(actief));
        t.tabIndex = actief ? 0 : -1;
        $(`#${t.getAttribute('aria-controls')}`, d).hidden = !actief;
      }
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => kies(t));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const volgende = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        kies(volgende); volgende.focus();
      });
    });
    if (huidig.afbeelding.startsWith('upload:')) kies(tabs[1]);

    // bibliotheek
    $('#foto-zoek', d).addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      for (const b of $$('[data-foto]', d)) b.hidden = q && !b.dataset.zoek.includes(q);
    });
    $('[data-fotos]', d).addEventListener('click', (e) => {
      const b = e.target.closest('[data-foto]');
      if (!b) return;
      gekozen = { afbeelding: b.dataset.foto, info: null };
      d.close();
    });

    // uploaden
    const sleep = $('[data-sleep]', d);
    const invoer = $('[data-bestand]', d);
    const foutEl = $('[data-fout-upload]', d);
    const zetFout = (t) => { foutEl.textContent = t; foutEl.hidden = !t; };
    const neem = (b) => {
      zetFout('');
      if (!b) return;
      if (!/^image\//.test(b.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(b.name)) return zetFout('Dit is geen foto. Kies een JPG- of PNG-bestand.');
      if (b.size > 30 * 1024 * 1024) return zetFout('Deze foto is te groot (meer dan 30 MB). Kies een kleinere.');
      bestand = b;
      const vb = $('[data-upload-voorbeeld]', d);
      vb.hidden = false;
      vb.style.backgroundImage = `url("${URL.createObjectURL(b)}")`;
      $('[data-upload-kop]', d).textContent = b.name;
      $('#foto-alt', d).focus();
    };
    invoer.addEventListener('change', () => neem(invoer.files[0]));
    sleep.addEventListener('dragover', (e) => { e.preventDefault(); sleep.classList.add('is-sleep'); });
    sleep.addEventListener('dragleave', () => sleep.classList.remove('is-sleep'));
    sleep.addEventListener('drop', (e) => { e.preventDefault(); sleep.classList.remove('is-sleep'); neem(e.dataTransfer.files[0]); });
    $('[data-upload]', d).addEventListener('click', async (e) => {
      const alt = $('#foto-alt', d).value.replace(/\s+/g, ' ').trim();
      if (!bestand && huidig.afbeelding.startsWith('upload:')) {
        // alleen de beschrijving aangepast
        if (!alt) return zetFout('Beschrijf kort wat er op de foto staat.');
        gekozen = { afbeelding: huidig.afbeelding, info: { ...huidig.info, alt } };
        return d.close();
      }
      if (!bestand) return zetFout('Kies eerst een foto.');
      if (!alt) { $('#foto-alt', d).focus(); return zetFout('Beschrijf kort wat er op de foto staat.'); }
      await bezig(e.currentTarget, 'Uploaden…', async () => {
        try {
          const naam = maakId(titel || 'foto', '', []).slice(0, 40).replace(/-+$/, '') || 'foto';
          const r = await fotoUploaden(bestand, naam);
          gekozen = { afbeelding: `upload:${r.pad}`, info: { ...r.info, alt } };
          d.close();
        } catch (fout) {
          console.error(fout);
          zetFout(/decode|InvalidState|source image|EncodingError/i.test(`${fout?.name} ${fout?.message}`)
            ? 'Deze foto kan je browser niet openen. Kies een JPG- of PNG-bestand (op een iPhone: deel de foto eerst als JPG).'
            : foutTekst(fout));
        }
      });
    });
  });
}
