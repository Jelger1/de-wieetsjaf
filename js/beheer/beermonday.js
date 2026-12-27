// Beermonday in het beheer: per editie de brouwerij, en of hij doorgaat, vervalt of naar een andere dag gaat. Plus de
// begintijd en de tekst. De datums rekent de site zelf uit (elke eerste maandag van de maand).
import { item, itemOpslaan, naarDeSite, foutTekst } from './api.js';
import { esc, $, $$, hulp, melding, bevestig, datumKort, wanneer, vandaagIso, bezig, toonFouten, venster } from './ui.js';
import { BEERMONDAY_ID, LIMIET_BM, komendeEdities, beermondayNaarOpslag, controleerBeermonday, siteVorm } from '../lib/beermonday-regels.js';
import { feestdagenIn, dagenLos } from '../lib/tijden-regels.js';
import { terugkerendeData } from '../modules/tijden.js';
import { datumVoluit, isDatum } from '../lib/agenda-regels.js';
import { staat, terugNaar } from './staat.js';

const fout = (naam) => `<p class="veld__fout" data-fout-voor="${naam}" hidden></p>`;
const teller = (naam, max) => `<span class="veld__teller" data-teller="${naam}" data-max="${max}" aria-live="off"></span>`;
const hoofdletter = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export async function beermondayScherm(vak) {
  const [rij, tijden] = await Promise.all([item('beermonday', BEERMONDAY_ID), item('openingstijden', 'openingstijden').catch(() => null)]);
  if (!rij) {
    vak.innerHTML = '<div class="paginatitel"><h1>Beermonday</h1><p>Beermonday staat nog niet in het beheer. Vraag de beheerder van de website om hulp.</p></div>';
    return;
  }
  const vandaag = vandaagIso();
  const d = rij.data;
  const edities = komendeEdities(d.edities, vandaag);
  const buitenBeeld = (d.edities || []).filter((e) => !edities.some((x) => x.datum === e.datum));
  const dicht = new Set(dagenLos(tijden?.data.afwijkend || []).filter((a) => !a.zaak).map((a) => a.datum));
  const bijzonder = (iso) => feestdagenIn(Number(iso.slice(0, 4))).find((f) => f.datum === iso)?.label;
  const opmerking = (iso) => (dicht.has(iso) ? 'Volgens de openingstijden zijn jullie dan gesloten.' : bijzonder(iso) ? `Let op: dit is ${bijzonder(iso)}.` : '');

  vak.innerHTML = `<form class="formulier" novalidate data-formulier>
      <div class="formulier__velden">
        <div class="paginatitel">
          <p class="terug"><a href="#/agenda">← Agenda</a></p>
          <h1>Beermonday</h1>
          <p>Elke eerste maandag van de maand, dat gaat vanzelf. Hier vul je in welke brouwerij er komt. Aangepast ${esc(wanneer(rij.bijgewerkt_op))}${rij.bijgewerkt_naam && rij.bijgewerkt_naam !== 'systeem' ? ` door ${esc(rij.bijgewerkt_naam)}` : ''}.</p>
        </div>
        <fieldset class="blok">
          <legend>Komende edities ${hulp('Nog geen brouwerij? Laat het vak leeg: op de site staat dan ‘Brouwerij volgt’. Valt een editie op een feestdag, kies dan <strong>Vervalt</strong> of <strong>Andere datum</strong>.', 'Hoe werkt dit?')}</legend>
          <div class="edities">${edities.map((e) => `<div class="editie" data-editie="${e.datum}" role="group" aria-label="${esc(datumVoluit(e.datum))}">
            <p class="editie__datum">${esc(hoofdletter(datumVoluit(e.datum)))}${opmerking(e.datum) ? `<span class="editie__let-op">${esc(opmerking(e.datum))}</span>` : ''}</p>
            <div class="veld" data-brouwerij><label for="brouwerij-${e.datum}">Brouwerij</label><input type="text" class="invoer" id="brouwerij-${e.datum}" name="brouwerij-${e.datum}" maxlength="${LIMIET_BM.brouwerij + 10}" placeholder="Nog niet bekend" autocomplete="off" value="${esc(e.brouwerij || '')}">${fout(`brouwerij-${e.datum}`)}</div>
            <div class="veld"><label for="status-${e.datum}">Gaat hij door?</label><select class="invoer" id="status-${e.datum}" name="status-${e.datum}">
              <option value="ja">Gaat door</option><option value="naar" ${e.naar ? 'selected' : ''}>Andere datum</option><option value="vervalt" ${e.vervalt ? 'selected' : ''}>Vervalt</option></select></div>
            <div class="veld editie__naar" data-naar ${e.naar ? '' : 'hidden'}><label for="naar-${e.datum}">Nieuwe datum</label><input type="date" class="invoer" id="naar-${e.datum}" name="naar-${e.datum}" value="${esc(e.naar || '')}">${fout(`naar-${e.datum}`)}</div>
          </div>`).join('')}</div>
        </fieldset>
        <fieldset class="blok">
          <legend>Tijd en tekst</legend>
          <div class="veld"><label for="tijd">Begintijd</label><input type="time" class="invoer invoer--tijd" id="tijd" name="tijd" value="${esc(d.tijd || '')}">${fout('tijd')}</div>
          <div class="veld"><label for="kort">Korte tekst ${hulp('Staat in het overzicht van de agenda en op de homepage, onder ‘Meer info’.', 'Waar staat de korte tekst?')}</label>
            <textarea class="invoer invoer--kort" id="kort" name="kort" rows="3">${esc(d.kort || '')}</textarea>${teller('kort', LIMIET_BM.kort)}${fout('kort')}</div>
          <div class="veld"><label for="omschrijving">Uitgebreide tekst ${hulp('Staat in het groene Beermonday-blok op de agendapagina, en Google gebruikt hem.', 'Waar staat de uitgebreide tekst?')}</label>
            <textarea class="invoer" id="omschrijving" name="omschrijving" rows="5">${esc(d.omschrijving || '')}</textarea>${teller('omschrijving', LIMIET_BM.omschrijving)}${fout('omschrijving')}</div>
        </fieldset>
      </div>
      <aside class="voorbeeld" aria-label="Voorbeeld" tabindex="0">
        <p class="voorbeeld__kop">Zo staat het op de site</p>
        <div data-voorbeeld></div>
      </aside>
      <div class="opslaanbalk">
        <label class="schakel"><input type="checkbox" name="actief" ${d.actief === false ? '' : 'checked'}> Op de site ${hulp('Zet dit uit als jullie een tijd stoppen met Beermonday. Dan verdwijnt het overal van de site: uit de agenda, het menu en de eigen pagina. Alles blijft hier bewaard. Vervalt er maar één editie? Kies dan hierboven <strong>Vervalt</strong>.', 'Wat doet Op de site?')}</label>
        <button class="knop knop--licht alleen-smal" type="button" data-voorbeeld-knop>Voorbeeld</button>
        <a class="knop knop--rand" href="#/agenda">Annuleren</a>
        <button class="knop" type="submit" data-opslaan>Opslaan</button>
      </div>
    </form>`;
  const form = $('[data-formulier]', vak);

  const lees = () => ({
    actief: form.elements.actief.checked,
    tijd: form.elements.tijd.value,
    kort: form.elements.kort.value,
    omschrijving: form.elements.omschrijving.value,
    edities: [...edities.map((e) => {
      const status = form.elements[`status-${e.datum}`].value;
      return { datum: e.datum, brouwerij: form.elements[`brouwerij-${e.datum}`].value, vervalt: status === 'vervalt', verplaatst: status === 'naar', naar: status === 'naar' ? form.elements[`naar-${e.datum}`].value : '' };
    }), ...buitenBeeld],
  });

  const bijwerken = () => {
    const nu = lees();
    for (const e of nu.edities) {
      const el = $(`[data-editie="${e.datum}"]`, form);
      if (!el) continue;
      $('[data-naar]', el).hidden = !e.verplaatst;
      $('[data-brouwerij]', el).classList.toggle('is-uit', e.vervalt);
      form.elements[`brouwerij-${e.datum}`].disabled = e.vervalt;
      el.classList.toggle('editie--vervalt', e.vervalt);
    }
    for (const t of $$('[data-teller]', form)) {
      const n = form.elements[t.dataset.teller].value.trim().length;
      t.textContent = n ? `${n} / ${t.dataset.max}` : '';
      t.classList.toggle('is-te-lang', n > Number(t.dataset.max));
    }
    const s = siteVorm(nu);
    const [eerste, ...rest] = terugkerendeData(s, vandaag, 5);
    const k = eerste && datumKort(eerste);
    const tijd = s.tijd ? `vanaf ${s.tijd.replace(':', '.')} uur` : '';
    $('[data-voorbeeld]', vak).innerHTML = !nu.actief ? '<div class="vb vb--concept vb--tijden"><p>Beermonday staat dan nergens op de site.</p></div>' : `<div class="vb"><div class="vb__rij">
        <div class="datum" aria-hidden="true"><span class="datum__wd">${k.weekdag}</span><span class="datum__dag">${k.dag}</span><span class="datum__maand">${k.maand}</span></div>
        <div><p class="vb__titel">Beermonday${s.brouwerijPerDatum[eerste] ? `: ${esc(s.brouwerijPerDatum[eerste])}` : ''}</p>
          <p class="vb__meta">${esc(hoofdletter(datumVoluit(eerste)))}${tijd ? `, ${tijd}` : ''}</p>
          <p class="vb__tekst">${esc(s.kort)}</p></div>
      </div></div>
      <div class="vb vb--tijden"><p class="vb__titel">Daarna</p><dl class="vbt">${rest.map((x) => `<div><dt>${esc(hoofdletter(datumVoluit(x)))}</dt><dd>${esc(s.brouwerijPerDatum[x] || '')}</dd></div>`).join('')}</dl></div>`;
  };
  form.addEventListener('input', bijwerken);
  form.addEventListener('change', (e) => {
    bijwerken();
    if (/^status-/.test(e.target.name) && e.target.value === 'naar') form.elements[e.target.name.replace('status-', 'naar-')].focus();
  });
  bijwerken();
  $('[data-voorbeeld-knop]', vak).addEventListener('click', () => {
    const v = venster(`<div class="venster__binnen"><h2 class="venster__titel">Voorbeeld</h2>${$('[data-voorbeeld]', vak).innerHTML}
      <div class="knoppen knoppen--eind"><button class="knop" type="button" data-sluit>Verder bewerken</button></div></div>`);
    $('[data-sluit]', v).addEventListener('click', () => v.close());
  });
  const balk = $('.opslaanbalk', vak);
  new ResizeObserver(() => form.style.setProperty('--balk-h', `${balk.offsetHeight}px`)).observe(balk);
  const momentopname = () => JSON.stringify(lees());
  const schoon = momentopname();
  staat.bewaker = () => vak.isConnected && momentopname() !== schoon;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nu = lees();
    const { fouten, waarschuwingen } = controleerBeermonday(nu, { vandaag });
    const eerste = toonFouten(form, fouten);
    if (Object.keys(fouten).length) {
      (eerste || $('[data-fout-voor]:not([hidden])', form)).scrollIntoView({ block: 'center', behavior: 'smooth' });
      eerste?.focus({ preventScroll: true });
      melding('Nog niet opgeslagen: er klopt nog iets niet (zie rood).', { soort: 'fout', mist: true });
      return;
    }
    for (const x of nu.edities) {
      const op = x.vervalt ? '' : x.naar || x.datum;
      if (isDatum(op) && dicht.has(op)) waarschuwingen.push(`Op ${datumVoluit(op)} zijn jullie volgens de openingstijden gesloten.`);
    }
    if (!nu.actief && d.actief !== false) waarschuwingen.unshift('Beermonday verdwijnt overal van de site, tot je het weer aanzet.');
    if (waarschuwingen.length && !(await bevestig({ titel: 'Even checken', tekst: waarschuwingen.map((w) => esc(w)).join('<br><br>'), ja: 'Toch opslaan', nee: 'Nog aanpassen' }))) return;
    const data = beermondayNaarOpslag(nu, { vandaag });
    await bezig($('[data-opslaan]', vak), 'Opslaan…', async () => {
      try {
        let res = await itemOpslaan('beermonday', BEERMONDAY_ID, data, true, rij.notitie ?? null, rij.bijgewerkt_op);
        if (!res.rij && res.conflict) {
          const h = res.conflict;
          if (!(await bevestig({ titel: 'Iemand anders was ook bezig', tekst: `${esc(h.bijgewerkt_naam || 'Iemand anders')} heeft Beermonday ${esc(wanneer(h.bijgewerkt_op))} ook aangepast. Bewaar je jouw versie, dan verdwijnen die wijzigingen.`, ja: 'Mijn versie bewaren' }))) return;
          res = await itemOpslaan('beermonday', BEERMONDAY_ID, data, true, h.notitie ?? null, null, { forceer: true });
        }
        naarDeSite(`beermonday/${BEERMONDAY_ID}`, res.rij.bijgewerkt_op, 'Beermonday');
        staat.bewaker = null;
        melding(data.actief ? 'Opgeslagen. Beermonday staat binnen ongeveer 10 minuten bijgewerkt op de site.' : 'Opgeslagen. Beermonday verdwijnt binnen ongeveer 10 minuten van de site.');
        terugNaar('#/agenda');
      } catch (f) { console.error(f); melding(foutTekst(f), { soort: 'fout' }); }
    });
  });
}
