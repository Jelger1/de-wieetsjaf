// Menukaart en drankenkaart in het beheer: de hele kaart op één scherm, een formulier per gerecht of drankje (met voorbeeld)
// en een formulier per groep (volgorde, titel en tekst). Eten en drinken werken precies hetzelfde; alleen de woorden
// verschillen. Elke groep is één rij in de database; twee mensen die in dezelfde groep een ander gerecht aanpassen, zitten
// elkaar niet in de weg (zie wijzigGroep).
import { config, itemsLijst, itemOpslaan, naarDeSite, onderweg, foutTekst } from './api.js';
import { esc, $, $$, hulp, melding, bevestig, evenChecken, venster, wanneer, vandaagIso, bezig, toonFouten, naarRood, zetTekst } from './ui.js';
import { LIMIET_MENU, leesPrijs, prijsVeld, fmtPrijs, prijsTekst, introPlankje, gerechtNaarOpslag, groepNaarOpslag, controleerGerecht, controleerGroep, zelfdeGerecht, zelfdePrijs } from '../lib/menu-regels.js';
import { normaliseer } from '../lib/menu-zoek.js';
import { menuPlek, soortInfo } from './soorten.js';
import { CHEFSMENU_ID, periodeTekst } from '../lib/arrangement-regels.js';
import { staat, terugNaar } from './staat.js';

/** Een gerecht staat op de menukaart, een drankje op de drankenkaart. */
const ETEN = { drank: false, thuis: '#/menukaart', titel: 'Menukaart', kaart: 'menukaart', een: 'gerecht', meer: 'gerechten', Een: 'Gerecht', zoek: 'zuurvlees', naam: 'Limburgs zuurvlees', prijzen: 'Bijvoorbeeld klein en normaal, of hele en halve.', labels: ['normaal', 'klein'] };
const DRINKEN = { drank: true, thuis: '#/drankenkaart', titel: 'Drankenkaart', kaart: 'drankenkaart', een: 'drankje', meer: 'drankjes', Een: 'Drankje', zoek: 'mojito', naam: 'Mojito', prijzen: 'Bijvoorbeeld per glas en per fles.', labels: ['glas', 'fles'] };
const woorden = (plek) => (plek?.kaart.drank ? DRINKEN : ETEN);

const eigenFout = (tekst) => Object.assign(new Error(tekst), { eigen: true });
const vast = (g) => JSON.stringify(gerechtNaarOpslag(g));
const fout = (naam) => `<p class="veld__fout" data-fout-voor="${naam}" hidden></p>`;
const teller = (naam, max) => `<span class="veld__teller" data-teller="${naam}" data-max="${max}" aria-live="off"></span>`;
const meldFout = (f) => { console.error(f); melding(f.eigen ? f.message : foutTekst(f), { soort: 'fout' }); };

/**
 * Een groep wijzigen. maak(data) krijgt de nieuwste gegevens en geeft de nieuwe terug, of null als de wijziging daar
 * niet meer op past. Heeft een collega intussen iets anders in de groep aangepast, dan komt de wijziging er bovenop.
 */
async function wijzigGroep(rij, maak) {
  let nu = rij;
  for (let i = 0; i < 4; i++) {
    const data = maak(nu.data);
    if (!data) return { pastNiet: nu };
    const res = await itemOpslaan('menukaart', rij.id, groepNaarOpslag(data), true, nu.notitie ?? null, nu.bijgewerkt_op);
    if (res.rij) return { rij: res.rij };
    if (!res.conflict) throw eigenFout('Deze groep staat niet meer in het beheer. Vraag de beheerder van de website om hulp.');
    nu = res.conflict;
  }
  throw eigenFout('Iemand anders past deze groep net aan. Probeer het zo opnieuw.');
}

const tekens = (g) => [
  g.veg ? `<span class="veg-teken" title="${g.veg === 'V' ? 'Vegetarisch' : 'Vegetarisch mogelijk'}">${esc(g.veg)}<span class="sr-only"> (${g.veg === 'V' ? 'vegetarisch' : 'vegetarisch mogelijk'})</span></span>` : '',
  g.favoriet ? '<span class="label">Favoriet</span>' : '',
  g.streek ? '<span class="label">Lokaal recept</span>' : '',
  g.verborgen ? '<span class="label label--concept">Tijdelijk van de kaart</span>' : '',
].join(' ');

/** Het Chefsmenu boven de menukaart: één menu, dat elke maand wisselt (js/beheer/arrangementen.js heeft het formulier) */
function chefKaart(r, bezigNaarSite, vandaag) {
  if (!r) return '';
  const { titel, tot, menus } = r.data;
  const voorbij = Boolean(tot && tot < vandaag);
  const label = bezigNaarSite ? '<span class="label label--bezig">Onderweg naar de site</span>' : voorbij ? '<span class="label label--concept">Voorbij, staat niet op de site</span>' : r.op_site ? '<span class="label label--site">Op de site</span>' : '<span class="label label--concept">Concept</span>';
  return `<section class="kaart menugroep" aria-labelledby="chef-titel">
    <div class="groepkop"><h2 class="sectiekop" id="chef-titel">${esc(titel)}</h2>${label}
      <div class="knoppen groepkop__acties"><a class="knop knop--klein" href="#/menukaart/${CHEFSMENU_ID}">Aanpassen<span class="sr-only">: ${esc(titel)}</span></a></div></div>
    <p class="klein">${esc(['Menu van de maand', periodeTekst(tot).toLowerCase()].filter(Boolean).join(', '))}. ${esc((menus?.[0]?.gangen || []).map((g) => g[1]).join(', '))}</p>
  </section>`;
}

// --------------------------------------------------------------------------------------------- de hele kaart
export async function menuScherm(vak, { drank = false } = {}) {
  const w = drank ? DRINKEN : ETEN;
  const [groepen, arr] = await Promise.all([itemsLijst('menukaart'), drank ? [] : itemsLijst('arrangement')]);
  const rijen = Object.fromEntries(groepen.map((r) => [r.id, r]));
  const chef = arr.find((r) => r.id === CHEFSMENU_ID);
  const kaarten = (config.menukaart || []).filter((k) => Boolean(k.drank) === drank);
  const teken = () => {
    const bezigNaarSite = new Set(onderweg().map((o) => o.sleutel));
    const groep = (g) => {
      if (g.ref) {
        const bron = menuPlek(g.ref);
        return `<section class="kaart menugroep" aria-label="${esc(g.titel)}"><div class="groepkop"><h3>${esc(g.titel)}</h3></div>
          <p class="klein">Dezelfde als bij ${esc(bron?.kaart.titel || '')}. Pas je ze daar aan, dan veranderen ze hier mee. <button class="knop knop--tekst knop--klein" type="button" data-naar="groep-${esc(g.ref)}">Ga erheen</button></p></section>`;
      }
      const r = rijen[g.id];
      if (!r) return '';
      const id = encodeURIComponent(g.id);
      return `<section class="kaart menugroep" id="groep-${esc(g.id)}" aria-labelledby="gt-${esc(g.id)}" data-groep>
        <div class="groepkop">
          <h3 id="gt-${esc(g.id)}">${esc(r.data.titel)} <span class="teller">${r.data.items.length}</span></h3>
          ${bezigNaarSite.has(`menukaart/${g.id}`) ? '<span class="label label--bezig">Onderweg naar de site</span>' : ''}
          <div class="knoppen groepkop__acties">
            <a class="knop knop--klein" href="#/menukaart/${id}/nieuw"><span aria-hidden="true">+</span> ${w.Een}<span class="sr-only"> toevoegen bij ${esc(r.data.titel)}</span></a>
            <a class="knop knop--klein knop--licht" href="#/menukaart/${id}">Volgorde en tekst<span class="sr-only"> van ${esc(r.data.titel)}</span></a>
          </div>
        </div>
        ${r.data.intro ? `<p class="klein">${esc(r.data.intro)}</p>` : ''}
        ${r.data.items.length ? `<ul class="gerechtlijst">${r.data.items.map((i, n) => `<li data-zoek="${esc(normaliseer(`${i.naam} ${i.omschrijving || ''} ${i.tip || ''}`))}">
          <a class="gerechtrij${i.verborgen ? ' gerechtrij--weg' : ''}" href="#/menukaart/${id}/${n}">
            <span class="gerechtrij__naam">${esc(i.naam)} ${tekens(i)}</span>
            <span class="gerechtrij__prijs">${esc(prijsTekst(i)) || (g.plankje ? '' : '<span class="klein">geen prijs</span>')}</span>
            ${i.omschrijving ? `<span class="gerechtrij__oms">${esc(i.omschrijving)}</span>` : ''}
            ${drank && i.tip ? `<span class="gerechtrij__oms gerechtrij__extra">${esc(i.tip)}</span>` : ''}
          </a></li>`).join('')}</ul>` : `<p class="klein">Nog geen ${w.meer}. Deze groep staat nu niet op de site.</p>`}
      </section>`;
    };
    vak.innerHTML = `<div class="paginatitel">
        <h1>${w.titel}</h1>
        <p>Klik op een ${w.een} om de naam, tekst of prijs aan te passen. Je wijziging staat meestal binnen 10 minuten op de site.</p>
      </div>
      <nav class="wissel" aria-label="Eten of drinken">${[ETEN, DRINKEN].map((x) => `<a href="${x.thuis}"${x === w ? ' aria-current="page"' : ''}>${x.drank ? 'Drinken' : 'Eten'}</a>`).join('')}</nav>
      ${chefKaart(chef, bezigNaarSite.has(`arrangement/${CHEFSMENU_ID}`), vandaagIso())}
      <div class="menubalk">
        <div class="veld menubalk__zoek"><label for="menu-zoek">Zoek een ${w.een}</label><input class="invoer" type="search" id="menu-zoek" placeholder="Bijvoorbeeld ${w.zoek}" autocomplete="off"></div>
        <div class="knoppen" role="group" aria-label="Ga naar een kaart">${kaarten.map((k) => `<button class="knop knop--klein knop--licht" type="button" data-naar="kaart-${esc(k.id)}">${esc(k.titel)}</button>`).join('')}</div>
        <p class="klein" role="status" data-zoek-teller></p>
      </div>
      ${drank ? '<p class="info"><span aria-hidden="true">ℹ</span><span>De <strong>bieren van de tap en uit de fridge</strong> pas je aan in Untappd; op de bierkaart veranderen ze vanzelf mee. Onze huisbieren (Sanctus) staan ook hieronder. Wordt daar de prijs anders? Pas hem dan hier ook aan.</span></p>' : ''}
      ${drank && !kaarten.some((k) => k.groepen.some((g) => rijen[g.id])) ? '<p>De drankjes worden nog klaargezet. Kijk over een paar minuten opnieuw.</p>' : ''}
      ${config.menuPdf && !drank ? `<p class="info"><span aria-hidden="true">ℹ</span><span>Pas je iets aan, dan verdwijnt de link naar de <strong>pdf van de papieren kaart</strong> van de site. Zo zien bezoekers nooit oude prijzen. ${hulp('De pdf is een kopie van de papieren kaart en verandert niet mee. Bezoekers kunnen de kaart op de site nog wel gewoon printen. Is er een nieuwe papieren kaart? Stuur de pdf dan naar de beheerder van de website.', 'Hoe zit het met de pdf?')}</span></p>` : ''}
      ${kaarten.map((k) => `<section class="stapel" id="kaart-${esc(k.id)}" aria-labelledby="kt-${esc(k.id)}" data-kaart><h2 class="sectiekop" id="kt-${esc(k.id)}">${esc(k.titel)}</h2>${k.groepen.map(groep).join('')}</section>`).join('')}`;
    $('#menu-zoek', vak).addEventListener('input', zoek);
  };
  const zoek = () => {
    const q = normaliseer($('#menu-zoek', vak).value.trim());
    let n = 0;
    for (const li of $$('[data-zoek]', vak)) { li.hidden = Boolean(q) && !li.dataset.zoek.includes(q); if (!li.hidden) n++; }
    for (const s of $$('.menugroep', vak)) s.hidden = Boolean(q) && !$$('[data-zoek]', s).some((li) => !li.hidden);
    for (const s of $$('[data-kaart]', vak)) s.hidden = Boolean(q) && !$$('.menugroep', s).some((x) => !x.hidden);
    $('[data-zoek-teller]', vak).textContent = !q ? '' : n ? `${n} ${n === 1 ? w.een : w.meer} gevonden` : `Geen ${w.een} gevonden. Probeer een ander woord.`;
  };
  teken();
  const opnieuw = () => {
    if (vak.isConnected) { const q = $('#menu-zoek', vak)?.value; const focus = document.activeElement?.id === 'menu-zoek'; teken(); if (q) { $('#menu-zoek', vak).value = q; zoek(); } if (focus) $('#menu-zoek', vak).focus(); return; }
    removeEventListener('publicatie', opnieuw);
    removeEventListener('online-bijgewerkt', opnieuw);
  };
  addEventListener('publicatie', opnieuw);
  addEventListener('online-bijgewerkt', opnieuw);
  const naar = (id, zacht = true) => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: zacht ? 'smooth' : 'instant' });
  vak.onclick = (e) => { const k = e.target.closest('[data-naar]'); if (k) naar(k.dataset.naar); };
  // Terug uit een formulier: weer bij dezelfde groep uitkomen
  if (staat.menuGroep) { const id = `groep-${staat.menuGroep}`; staat.menuGroep = null; setTimeout(() => naar(id, false), 0); }
}

function nietGevonden(vak, tekst, w = ETEN) {
  vak.innerHTML = `<div class="paginatitel"><h1>Niet gevonden</h1><p>${tekst}</p></div><p><a class="knop knop--rand" href="${w.thuis}">Terug naar de ${w.kaart}</a></p>`;
}

// ------------------------------------------------------------------------------------------------- gerecht
export async function gerechtFormulier(vak, groepId, sub) {
  const alle = await itemsLijst('menukaart');
  const plek = menuPlek(groepId);
  const w = woorden(plek);
  const rij = alle.find((r) => r.id === groepId);
  const nieuw = sub === 'nieuw';
  const origineel = nieuw ? null : rij?.data.items[Number(sub)];
  if (!rij || !plek || (!nieuw && !origineel)) return nietGevonden(vak, `Dit ${w.een} staat niet (meer) op deze plek. Misschien heeft iemand het net verplaatst of verwijderd.`, w);
  staat.menuGroep = groepId;
  const plankje = Boolean(plek.groep.plankje);
  const g = origineel || { naam: '' };
  const wasVerborgen = Boolean(g.verborgen);
  const info = soortInfo('menukaart', groepId, rij.data);

  vak.innerHTML = `<form class="formulier" novalidate data-formulier>
      <div class="formulier__velden">
        <div class="paginatitel">
          <p class="terug"><a href="${w.thuis}">← ${w.titel}</a></p>
          <h1>${nieuw ? `Nieuw ${w.een}` : esc(g.naam)}</h1>
          <p>Bij <strong>${esc(info.naam)}</strong></p>
        </div>
        <fieldset class="blok">
          <legend><span class="blok__nummer" aria-hidden="true">1</span> Wat is het?</legend>
          <div class="veld"><label for="naam">Naam</label>
            <input type="text" class="invoer" id="naam" name="naam" maxlength="${LIMIET_MENU.naam + 20}" required placeholder="Bijvoorbeeld: ${w.naam}" value="${esc(g.naam)}">
            ${teller('naam', LIMIET_MENU.naam)}${fout('naam')}</div>
          <div class="veld"><label for="omschrijving">Omschrijving <span class="veld__optie">(mag leeg)</span> ${hulp('Wat zit erin of hoe wordt het geserveerd? Zet de belangrijkste dingen vooraan, gescheiden door komma’s.', 'Wat schrijf ik hier?')}</label>
            <textarea class="invoer invoer--kort" id="omschrijving" name="omschrijving" rows="3">${esc(g.omschrijving || '')}</textarea>
            ${teller('omschrijving', LIMIET_MENU.omschrijving)}${fout('omschrijving')}</div>
        </fieldset>
        <fieldset class="blok">
          <legend><span class="blok__nummer" aria-hidden="true">2</span> ${plankje ? 'Toeslag' : 'Prijs'}</legend>
          ${plankje ? `<div class="veld"><label for="toeslag">Toeslag in euro <span class="veld__optie">(mag leeg)</span> ${hulp('De prijs van het lunchplankje zelf pas je aan bij <strong>Volgorde en tekst</strong>. Hier vul je alleen iets in als gasten voor dit gerechtje moeten bijbetalen.', 'Waar staat de prijs van het plankje?')}</label>
            <input type="text" class="invoer invoer--prijs" inputmode="decimal" id="toeslag" name="toeslag" placeholder="0,50" value="${esc(prijsVeld(g.toeslag))}">${fout('toeslag')}</div>`
    : `<div class="keuzes" role="radiogroup" aria-label="Eén of meer prijzen">
            <label class="keuze"><input type="radio" name="hoeveel" value="een" ${g.prijzen?.length ? '' : 'checked'}><span><strong>Eén prijs</strong></span></label>
            <label class="keuze"><input type="radio" name="hoeveel" value="meer" ${g.prijzen?.length ? 'checked' : ''}><span><strong>Meer prijzen</strong>${w.prijzen}</span></label>
          </div>
          <div class="veld" data-een><label for="prijs">Prijs in euro</label>
            <input type="text" class="invoer invoer--prijs" inputmode="decimal" id="prijs" name="prijs" placeholder="16,50" value="${esc(prijsVeld(g.prijs))}">${fout('prijs')}</div>
          <div class="veld" data-meer hidden><div class="stapel stapel--klein" data-prijzen></div>${fout('prijzen')}
            <p><button class="knop knop--tekst knop--klein" type="button" data-prijs-erbij>+ Prijs toevoegen</button></p></div>`}
        </fieldset>
        <fieldset class="blok">
          <legend><span class="blok__nummer" aria-hidden="true">3</span> ${w.drank ? 'Hartje en extra' : 'Tekens en tip'}</legend>
          ${w.drank ? '' : `<div class="veld"><span class="veld__label" id="veg-label">Vegetarisch</span>
            <div class="keuzes keuzes--naast" role="radiogroup" aria-labelledby="veg-label">
              ${[['', 'Nee', ''], ['V', 'Ja', 'V'], ['V*', 'Kan ook vegetarisch', 'V*']].map(([w, t, l]) => `<label class="keuze"><input type="radio" name="veg" value="${w}" ${(g.veg || '') === w ? 'checked' : ''}><span><strong>${t}</strong>${l ? `Teken ${l}` : 'Geen teken'}</span></label>`).join('')}
            </div></div>`}
          <label class="schakel"><input type="checkbox" name="favoriet" ${g.favoriet ? 'checked' : ''}> Favoriet van het huis ${hulp(`Zet een hartje bij het ${w.een}.`, 'Wat doet favoriet?')}</label>
          ${w.drank ? '' : `<label class="schakel"><input type="checkbox" name="streek" ${g.streek ? 'checked' : ''}> Lokaal recept ${hulp('Zet een locatiepin bij het gerecht.', 'Wat doet lokaal recept?')}</label>`}
          <div class="veld"><label for="tip">${w.drank ? 'Extra keuze' : 'Wijn- of biertip'} <span class="veld__optie">(mag leeg)</span></label>
            <input type="text" class="invoer" id="tip" name="tip" maxlength="${LIMIET_MENU.tip + 20}" placeholder="${w.drank ? 'Met slagroom: +0,50' : 'Onze biertip: Wieëtsjaf Sanctus Fusion (huisbier)'}" value="${esc(g.tip || '')}">${fout('tip')}</div>
        </fieldset>
        <p class="info"><span aria-hidden="true">ℹ</span><span><strong>Allergenen</strong> vul je hier niet in. Op de site staat dat gasten met een allergie het bij het team moeten melden.</span></p>
        ${nieuw ? '' : `<p><button class="knop knop--tekst" type="button" data-verwijder>${w.Een} verwijderen</button></p>`}
      </div>
      <aside class="voorbeeld" aria-label="Voorbeeld">
        <p class="voorbeeld__kop">Zo staat het op de kaart</p>
        <div data-voorbeeld></div>
      </aside>
      <div class="opslaanbalk">
        <label class="schakel"><input type="checkbox" name="opKaart" ${wasVerborgen ? '' : 'checked'}> <span data-opkaart-tekst></span> ${hulp(`Uit: het ${w.een} staat tijdelijk niet op de site, bijvoorbeeld omdat iets op is. Alles blijft hier bewaard en je zet het zo weer aan.`, 'Wat doet Op de kaart?')}</label>
        <button class="knop knop--licht alleen-smal" type="button" data-voorbeeld-knop>Voorbeeld</button>
        <a class="knop knop--rand" href="${w.thuis}">Annuleren</a>
        <button class="knop" type="submit" data-opslaan>Opslaan</button>
      </div>
    </form>`;

  const form = $('[data-formulier]', vak);
  const bak = $('[data-prijzen]', vak);
  const prijsRegel = (p = {}) => `<div class="regel regel--prijs" data-prijs>
      <input type="text" class="invoer" aria-label="Waarvoor, bijvoorbeeld ${w.labels[1]}" placeholder="${w.labels[1]}" maxlength="${LIMIET_MENU.label}" data-p="label" value="${esc(p.label || '')}">
      <input type="text" class="invoer invoer--prijs" inputmode="decimal" aria-label="Prijs in euro" placeholder="16,50" data-p="prijs" value="${esc(prijsVeld(p.prijs))}">
      <button class="knop knop--tekst knop--klein" type="button" data-weg aria-label="Weg: deze prijs">Weg</button>
    </div>`;
  if (bak) {
    bak.innerHTML = (g.prijzen?.length ? g.prijzen : [{ label: w.labels[0], prijs: g.prijs }, { label: w.labels[1] }]).map(prijsRegel).join('');
    $('[data-prijs-erbij]', vak).addEventListener('click', () => { bak.insertAdjacentHTML('beforeend', prijsRegel()); $$('[data-prijs]', bak).at(-1).querySelector('input').focus(); bijwerken(); });
    bak.addEventListener('click', (e) => { const w = e.target.closest('[data-weg]'); if (w) { w.closest('[data-prijs]').remove(); bijwerken(); $('[data-prijs-erbij]', vak).focus({ preventScroll: true }); } });
  }

  const lees = () => {
    const v = (n) => form.elements[n]?.value ?? '';
    const meer = form.querySelector('[name="hoeveel"]:checked')?.value === 'meer';
    const uit = {
      naam: v('naam'), omschrijving: v('omschrijving'), tip: v('tip'),
      veg: form.querySelector('[name="veg"]:checked')?.value || '',
      favoriet: form.elements.favoriet.checked, streek: Boolean(form.elements.streek?.checked), verborgen: !form.elements.opKaart.checked,
      ...(plankje ? { toeslag: leesPrijs(v('toeslag')) } : meer
        ? { prijzen: $$('[data-prijs]', bak).map((r) => ({ label: $('[data-p="label"]', r).value, prijs: leesPrijs($('[data-p="prijs"]', r).value) })) }
        : { prijs: leesPrijs(v('prijs')) }),
    };
    const o = gerechtNaarOpslag(uit);
    // Ingevulde allergenen gelden alleen voor het gerecht zoals het was: bij een andere naam of omschrijving vervallen ze
    if (g.allergenen && o.naam === g.naam && (o.omschrijving || '') === (g.omschrijving || '')) o.allergenen = g.allergenen;
    return o;
  };
  const kaartje = (o) => `<div class="vb vb--gerecht${o.verborgen ? ' vb--concept' : ''}">
      <p class="vbg__kop"><span>${esc(o.naam) || '<span class="vb__leeg">Naam</span>'} ${tekens({ ...o, verborgen: false })}</span><span class="vbg__prijs">${o.prijzen ? esc(o.prijzen.map((p) => `${p.label} ${fmtPrijs(p.prijs)}`).join(' · ')) : o.toeslag ? `toeslag +${esc(fmtPrijs(o.toeslag))}` : esc(fmtPrijs(o.prijs))}</span></p>
      ${o.omschrijving ? `<p class="vb__tekst">${esc(o.omschrijving)}</p>` : ''}${o.tip ? `<p class="vbg__tip">${esc(o.tip)}</p>` : ''}
    </div>${o.verborgen ? '<p class="klein">Staat tijdelijk niet op de site.</p>' : ''}`;
  const bijwerken = () => {
    const o = lees();
    const meer = form.querySelector('[name="hoeveel"]:checked')?.value === 'meer';
    if (bak) { $('[data-een]', vak).hidden = meer; $('[data-meer]', vak).hidden = !meer; }
    for (const t of $$('[data-teller]', vak)) {
      const n = (form.elements[t.dataset.teller]?.value || '').trim().length;
      t.textContent = n ? `${n} / ${t.dataset.max}` : '';
      t.classList.toggle('is-te-lang', n > Number(t.dataset.max));
    }
    zetTekst($('[data-opkaart-tekst]', vak), o.verborgen ? 'Op de kaart (uit: tijdelijk weg)' : 'Op de kaart');
    $('[data-voorbeeld]', vak).innerHTML = kaartje(o);
  };
  form.addEventListener('input', bijwerken);
  form.addEventListener('change', bijwerken);
  bijwerken();
  $('[data-voorbeeld-knop]', vak).addEventListener('click', () => {
    const d = venster(`<div class="venster__binnen"><h2 class="venster__titel">Voorbeeld</h2><p class="klein">Zo staat het op de kaart.</p>${$('[data-voorbeeld]', vak).innerHTML}
      <div class="knoppen knoppen--eind"><button class="knop" type="button" data-sluit>Verder bewerken</button></div></div>`);
    $('[data-sluit]', d).addEventListener('click', () => d.close());
  });

  const momentopname = () => JSON.stringify([...new FormData(form)].concat(bak ? $$('[data-p]', bak).map((x) => x.value) : []));
  const schoon = momentopname();
  staat.bewaker = () => vak.isConnected && momentopname() !== schoon;
  if (nieuw) form.elements.naam.focus({ preventScroll: true });
  const klaar = (tekst, opties) => { staat.bewaker = null; staat.menuGroep = groepId; melding(tekst, opties); terugNaar(w.thuis); };

  // ---------- verwijderen
  $('[data-verwijder]', vak)?.addEventListener('click', async (e) => {
    if (!(await bevestig({ titel: `${w.Een} verwijderen?`, tekst: `‘${esc(g.naam)}’ verdwijnt van de ${w.kaart}. Is het alleen even op? Zet dan onderaan <strong>Op de kaart</strong> uit; dan blijft alles bewaard.`, ja: 'Verwijderen', gevaar: true }))) return;
    await bezig(e.target, 'Verwijderen…', async () => {
      try {
        let plaats = 0;
        const res = await wijzigGroep(rij, (d) => {
          plaats = d.items.findIndex((x) => vast(x) === vast(g));
          return plaats < 0 ? null : { ...d, items: d.items.filter((_, i) => i !== plaats) };
        });
        if (!res.rij) throw eigenFout(`Iemand anders heeft dit ${w.een} net aangepast of verwijderd. Kijk op de ${w.kaart} hoe het er nu staat.`);
        naarDeSite(`menukaart/${groepId}`, res.rij.bijgewerkt_op, info.naam);
        klaar(`‘${g.naam}’ is verwijderd.`, { actie: { tekst: 'Ongedaan maken', doe: async () => {
          try {
            const terug = await wijzigGroep(res.rij, (d) => ({ ...d, items: [...d.items.slice(0, plaats), g, ...d.items.slice(plaats)] }));
            naarDeSite(`menukaart/${groepId}`, terug.rij.bijgewerkt_op, info.naam);
            melding(`‘${g.naam}’ staat er weer.`);
            if (location.hash === w.thuis) { staat.menuGroep = groepId; dispatchEvent(new CustomEvent('opnieuw-laden')); }
          } catch (f) { meldFout(f); }
        } } });
      } catch (f) { meldFout(f); }
    });
  });

  // ---------- opslaan
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const o = lees();
    const { fouten, waarschuwingen } = controleerGerecht(o, { plankje, een: w.een, labels: w.labels });
    toonFouten(form, fouten);
    const aantal = Object.keys(fouten).length;
    if (aantal) {
      naarRood(form);
      melding(aantal === 1 ? 'Nog niet opgeslagen: er klopt nog één ding niet (zie rood).' : `Nog niet opgeslagen: er kloppen nog ${aantal} dingen niet (zie rood).`, { soort: 'fout', mist: true });
      return;
    }
    if (nieuw && rij.data.items.length >= LIMIET_MENU.items) { melding(`Er passen maximaal ${LIMIET_MENU.items} ${w.meer} in een groep.`, { soort: 'fout' }); return; }
    if (rij.data.items.some((x) => x !== origineel && zelfdeGerecht(x.naam, o.naam))) waarschuwingen.push(`‘${o.naam}’ staat al in deze groep.`);
    if (!(await evenChecken(waarschuwingen))) return;
    await bezig($('[data-opslaan]', vak), 'Opslaan…', async () => {
      try {
        const zet = (zoekVast) => (d) => {
          if (nieuw) return { ...d, items: [...d.items, o] };
          const i = d.items.findIndex((x) => (zoekVast ? vast(x) === vast(g) : zelfdeGerecht(x.naam, g.naam)));
          if (i >= 0) return { ...d, items: d.items.map((x, n) => (n === i ? o : x)) };
          return zoekVast ? null : { ...d, items: [...d.items, o] };
        };
        let res = await wijzigGroep(rij, zet(true));
        if (res.pastNiet) {
          const h = res.pastNiet;
          if (!(await bevestig({ titel: 'Iemand anders was ook bezig', tekst: `${esc(h.bijgewerkt_naam || 'Iemand anders')} heeft dit ${w.een} ${esc(wanneer(h.bijgewerkt_op))} ook aangepast of verwijderd. Bewaar je jouw versie, dan geldt die.`, ja: 'Mijn versie bewaren' }))) return;
          res = await wijzigGroep(h, zet(false));
        }
        naarDeSite(`menukaart/${groepId}`, res.rij.bijgewerkt_op, info.naam);
        const ookWeg = !nieuw && !plankje ? await ookElders(alle, groepId, g, o) : [];
        klaar(o.verborgen ? `Opgeslagen. ‘${o.naam}’ staat bij ${[info.naam, ...ookWeg].join(' en ')} niet op de site tot je het weer aanzet.` : `Opgeslagen. ‘${o.naam}’ staat binnen ongeveer 10 minuten ${nieuw ? '' : 'bijgewerkt '}op de site.`);
      } catch (f) { meldFout(f); }
    });
  });
}

/**
 * Zuurvlees, saté, spareribs en de burger staan bij Lunch én Diner. Gaat zo'n gerecht even van de kaart (of er weer op),
 * of verandert de prijs, naam of tekst? Dan vragen of dat daar ook moet; alleen als het daar nog op de oude stand staat.
 * De naam komt als laatste: daaraan herkennen we het gerecht op de andere kaart. Geeft de groepen waar het ook van de kaart ging.
 * Alleen eten met eten en drinken met drinken: 'De Wieëtsjaf' is een tosti én een cocktail.
 */
async function ookElders(alle, groepId, oud, nieuw) {
  const naam = `‘${esc(oud.naam)}’`;
  const weg = Boolean(nieuw.verborgen);
  const ookWeg = [];
  const andereNaam = oud.naam !== nieuw.naam;
  const zelfdeTekst = (a, b) => (a.omschrijving || '') === (b.omschrijving || '');
  const andereTekst = (x) => !zelfdeTekst(oud, nieuw) && zelfdeTekst(x, oud); // daar al een eigen tekst? Die blijft staan
  const vragen = [
    Boolean(oud.verborgen) !== weg && {
      weg,
      geldt: (x) => Boolean(x.verborgen) !== weg,
      titel: weg ? 'Daar ook van de kaart?' : 'Daar ook weer op de kaart?',
      tekst: (waar) => (weg ? `${naam} staat ook bij <strong>${waar}</strong>. Daar ook tijdelijk van de kaart halen?` : `${naam} is ook bij <strong>${waar}</strong> tijdelijk van de kaart. Daar ook weer aanzetten?`),
      maak: ({ verborgen, ...rest }) => (weg ? { ...rest, verborgen: true } : rest),
    },
    !zelfdePrijs(oud, nieuw) && {
      geldt: (x) => zelfdePrijs(x, oud),
      titel: 'Daar ook aanpassen?',
      tekst: (waar) => `${naam} staat ook bij <strong>${waar}</strong>, nog met de oude prijs (${esc(prijsTekst(oud)) || 'geen prijs'}). Daar ook ${esc(prijsTekst(nieuw)) || 'geen prijs'} van maken?`,
      maak: ({ prijs, prijzen, ...rest }) => ({ ...rest, ...(nieuw.prijzen ? { prijzen: nieuw.prijzen } : { prijs: nieuw.prijs ?? null }) }),
    },
    (andereNaam || !zelfdeTekst(oud, nieuw)) && {
      geldt: (x) => (andereNaam && x.naam !== nieuw.naam) || andereTekst(x),
      titel: 'Daar ook aanpassen?',
      tekst: (waar, elders) => {
        const wat = [andereNaam && 'naam', elders.some(({ x }) => andereTekst(x)) && 'tekst'].filter(Boolean).join(' en ');
        return `${naam} staat ook bij <strong>${waar}</strong>, nog met de oude ${wat}. ${wat === 'naam' ? `Daar ook ‘${esc(nieuw.naam)}’ van maken?` : `Daar ook de nieuwe ${wat} zetten?`}`;
      },
      // Ingevulde allergenen gelden alleen voor het gerecht zoals het was (zie lees() hierboven)
      maak: ({ allergenen, ...x }) => ({ ...x, ...(andereNaam ? { naam: nieuw.naam } : {}), ...(andereTekst(x) ? { omschrijving: nieuw.omschrijving } : {}) }),
    },
  ].filter(Boolean);
  for (const v of vragen) {
    const elders = alle.filter((r) => r.id !== groepId && !menuPlek(r.id)?.groep.plankje && woorden(menuPlek(r.id)) === woorden(menuPlek(groepId)))
      .flatMap((r) => r.data.items.filter((x) => zelfdeGerecht(x.naam, oud.naam) && v.geldt(x)).map((x) => ({ r, x })));
    if (!elders.length) continue;
    const waar = elders.map(({ r }) => esc(soortInfo('menukaart', r.id, r.data).naam)).join(' en ');
    if (!(await bevestig({ titel: v.titel, tekst: v.tekst(waar, elders), ja: 'Ja, daar ook', nee: 'Nee, alleen hier' }))) continue;
    for (const { r, x } of elders) {
      const groepnaam = soortInfo('menukaart', r.id, r.data).naam;
      const res = await wijzigGroep(r, (d) => {
        const i = d.items.findIndex((y) => vast(y) === vast(x));
        return i < 0 ? null : { ...d, items: d.items.map((y, n) => (n === i ? v.maak(y) : y)) };
      });
      if (!res.rij) { melding(`Bij ${groepnaam} is niets aangepast: iemand anders was daar net bezig.`, { soort: 'fout' }); continue; }
      naarDeSite(`menukaart/${r.id}`, res.rij.bijgewerkt_op, groepnaam);
      Object.assign(r, res.rij); // een tweede vraag gaat verder met de nieuwste stand
      if (v.weg) ookWeg.push(groepnaam);
    }
  }
  return ookWeg;
}

// ----------------------------------------------------------------------------- groep: volgorde, titel en tekst
export async function groepFormulier(vak, groepId) {
  const rij = (await itemsLijst('menukaart')).find((r) => r.id === groepId);
  const plek = menuPlek(groepId);
  const w = woorden(plek);
  if (!rij || !plek) return nietGevonden(vak, `Deze groep staat niet op de ${w.kaart}.`, w);
  staat.menuGroep = groepId;
  const d = rij.data;
  const plankje = Boolean(plek.groep.plankje);
  let volgorde = d.items.map((_, i) => i);
  const info = soortInfo('menukaart', groepId, d);

  vak.innerHTML = `<form class="stapel formulier--smal" novalidate data-formulier>
      <div class="paginatitel">
        <p class="terug"><a href="${w.thuis}">← ${w.titel}</a></p>
        <h1>${esc(info.naam)}</h1>
        <p>Aangepast ${esc(wanneer(rij.bijgewerkt_op))}${rij.bijgewerkt_naam && rij.bijgewerkt_naam !== 'systeem' ? ` door ${esc(rij.bijgewerkt_naam)}` : ''}</p>
      </div>
      <fieldset class="blok">
        <legend>Volgorde</legend>
        <p class="klein">Zet met de pijltjes de ${w.meer} op volgorde.</p>
        <ol class="volgorde" data-volgorde></ol>
        <p class="sr-only" role="status" data-verplaatst></p>
      </fieldset>
      ${plankje ? `<fieldset class="blok"><legend>Prijs van het plankje</legend>
        <div class="rij rij--2">${d.prijzen.map((p, i) => `<div class="veld"><label for="prijzen-${i}">${esc(p.label.charAt(0).toUpperCase() + p.label.slice(1))}, in euro</label><input type="text" class="invoer invoer--prijs" inputmode="decimal" id="prijzen-${i}" name="prijzen-${i}" value="${esc(prijsVeld(p.prijs))}">${fout(`prijzen-${i}`)}</div>`).join('')}</div>
        <p class="klein">Op de site staat: <strong data-intro></strong></p></fieldset>` : ''}
      <fieldset class="blok">
        <legend>Titel en tekst</legend>
        <div class="veld"><label for="titel">Titel</label><input type="text" class="invoer" id="titel" name="titel" maxlength="${LIMIET_MENU.titel + 10}" required value="${esc(d.titel)}">${fout('titel')}</div>
        ${plankje ? '' : `<div class="veld"><label for="intro">Tekst boven de ${w.meer} <span class="veld__optie">(mag leeg)</span></label><textarea class="invoer invoer--kort" id="intro" name="intro" rows="2">${esc(d.intro || '')}</textarea>${fout('intro')}</div>`}
        <div class="veld"><label for="noot">Tekst onder de ${w.meer} <span class="veld__optie">(mag leeg)</span></label><textarea class="invoer invoer--kort" id="noot" name="noot" rows="2">${esc(d.noot || '')}</textarea>${fout('noot')}</div>
      </fieldset>
      <div class="opslaanbalk"><span></span><span class="knoppen"><a class="knop knop--rand" href="${w.thuis}">Annuleren</a><button class="knop" type="submit" data-opslaan>Opslaan</button></span></div>
    </form>`;
  const form = $('[data-formulier]', vak);
  const lijst = $('[data-volgorde]', vak);
  const tekenVolgorde = () => {
    lijst.innerHTML = volgorde.map((i, n) => `<li><span class="volgorde__naam">${esc(d.items[i].naam)}${d.items[i].verborgen ? ' <span class="label label--concept">Tijdelijk van de kaart</span>' : ''}</span>
      <span class="volgorde__knoppen"><button type="button" class="pijl" data-op="${n}" aria-label="${esc(d.items[i].naam)} omhoog" ${n ? '' : 'disabled'}>↑</button><button type="button" class="pijl" data-neer="${n}" aria-label="${esc(d.items[i].naam)} omlaag" ${n < volgorde.length - 1 ? '' : 'disabled'}>↓</button></span></li>`).join('') || `<li class="klein">Nog geen ${w.meer} in deze groep.</li>`;
  };
  tekenVolgorde();
  lijst.addEventListener('click', (e) => {
    const k = e.target.closest('[data-op],[data-neer]');
    if (!k) return;
    const op = k.dataset.op !== undefined;
    const van = Number(op ? k.dataset.op : k.dataset.neer);
    const naar = van + (op ? -1 : 1);
    [volgorde[van], volgorde[naar]] = [volgorde[naar], volgorde[van]];
    tekenVolgorde();
    const knop = $(`[data-${op ? 'op' : 'neer'}="${naar}"]`, lijst);
    (knop.disabled ? $(`[data-${op ? 'neer' : 'op'}="${naar}"]`, lijst) : knop).focus();
    $('[data-verplaatst]', vak).textContent = `${d.items[volgorde[naar]].naam} staat nu op plaats ${naar + 1} van ${volgorde.length}.`;
  });
  const lees = () => groepNaarOpslag({
    titel: form.elements.titel.value, noot: form.elements.noot.value,
    ...(plankje ? { prijzen: d.prijzen.map((p, i) => ({ label: p.label, prijs: leesPrijs(form.elements[`prijzen-${i}`].value) })) } : { intro: form.elements.intro.value }),
    items: volgorde.map((i) => d.items[i]),
  });
  const tekenIntro = () => {
    if (!plankje) return;
    const p = lees().prijzen;
    $('[data-intro]', vak).textContent = p.every((x) => Number.isFinite(x.prijs) && x.prijs !== null) ? introPlankje(p) : 'vul eerst beide prijzen in';
  };
  form.addEventListener('input', tekenIntro);
  tekenIntro();
  const momentopname = () => JSON.stringify([[...new FormData(form)], volgorde]);
  const schoon = momentopname();
  staat.bewaker = () => vak.isConnected && momentopname() !== schoon;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const o = lees();
    const { fouten } = controleerGroep(o);
    toonFouten(form, fouten);
    if (Object.keys(fouten).length) { naarRood(form); melding('Nog niet opgeslagen: er klopt nog iets niet (zie rood).', { soort: 'fout', mist: true }); return; }
    await bezig($('[data-opslaan]', vak), 'Opslaan…', async () => {
      try {
        // Gerechten altijd uit de nieuwste versie, in de gekozen volgorde (iets nieuws van een collega komt achteraan)
        const plaats = new Map(o.items.map((x, i) => [x.naam, i]));
        // Teksten en prijzen die je niet hebt aangeraakt, blijven zoals ze nu zijn (ook als een collega ze net wijzigde)
        const was = groepNaarOpslag(d);
        const veranderd = Object.fromEntries(['titel', 'intro', 'noot', 'prijzen'].filter((k) => JSON.stringify(o[k]) !== JSON.stringify(was[k])).map((k) => [k, o[k]]));
        const res = await wijzigGroep(rij, (nu) => ({ ...nu, ...veranderd, items: [...nu.items].sort((a, b) => (plaats.get(a.naam) ?? 999) - (plaats.get(b.naam) ?? 999)) }));
        naarDeSite(`menukaart/${groepId}`, res.rij.bijgewerkt_op, info.naam);
        staat.bewaker = null;
        staat.menuGroep = groepId;
        melding(`Opgeslagen. ‘${o.titel}’ staat binnen ongeveer 10 minuten bijgewerkt op de site.`);
        terugNaar(w.thuis);
      } catch (f) { meldFout(f); }
    });
  });
}
