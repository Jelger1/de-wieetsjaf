// Openingstijden in het beheer: feestdagen en andere afwijkende dagen, de vaste week (zaak en keuken) en de tijden die
// op de menukaart bij Lunch, Diner … staan. Eén formulier, één rij in de database, met rechts het voorbeeld.
import { item, itemOpslaan, agendaLijst, naarDeSite, foutTekst } from './api.js';
import { esc, $, $$, hulp, melding, bevestig, datumKort, wanneer, vandaagIso, bezig, toonFouten, venster, zetTekst } from './ui.js';
import { TIJDEN_ID, KAARTEN_MET_TIJD, ICONEN, LIMIET_TIJDEN, feestdagVoorstellen, tijdenNaarOpslag, controleerTijden, dagenLos, plusDagen } from '../lib/tijden-regels.js';
import { WEEKVOLGORDE, DAGNAMEN, fmtBereik, komendeAfwijkingen, kopAfwijkend } from '../modules/tijden.js';
import { isDatum } from '../lib/agenda-regels.js';
import { staat } from './staat.js';

const fout = (naam) => `<p class="veld__fout" data-fout-voor="${naam}" hidden></p>`;
const VOORUIT = 30; // zoveel dagen vooraf staat een afwijkende dag op de site (zie komendeAfwijkingen)
const kort = (iso) => { const k = datumKort(iso); return `${k.weekdag} ${k.dag} ${k.maand}`; };

export async function tijdenScherm(vak) {
  const [rij, agenda] = await Promise.all([item('openingstijden', TIJDEN_ID), agendaLijst().catch(() => [])]);
  if (!rij) {
    vak.innerHTML = '<div class="paginatitel"><h1>Openingstijden</h1><p>De openingstijden staan nog niet in het beheer. Vraag de beheerder van de website om hulp.</p></div>';
    return;
  }
  const vandaag = vandaagIso();
  const d = rij.data;
  const knoppen = [['', 'Geen'], ['/cadeaukaart/', 'Cadeaukaart', 'Over de cadeaukaart'],
    ...agenda.filter((r) => r.op_site && String(r.data.eind || r.data.start).slice(0, 10) >= vandaag).map((r) => [`/agenda/${r.id}/`, `Evenement: ${r.data.titel}`, `Bekijk ${r.data.titel}`])];

  const tijd = (naam, waarde, label, extra = '') => `<input class="invoer invoer--tijd" type="time" name="${naam}" value="${esc(waarde || '')}" aria-label="${esc(label)}" ${extra}>`;
  const weekRij = (dag) => {
    const deel = (soort, naam) => {
      const t = d[soort]?.[dag];
      return `<div class="week__deel" data-deel="${soort}-${dag}">
          <label class="schakel schakel--klein"><input type="checkbox" name="${soort}-${dag}-aan" ${t ? 'checked' : ''}> ${naam}<span class="sr-only"> open op ${DAGNAMEN[dag].toLowerCase()}</span></label>
          <span class="week__tijden">${tijd(`${soort}-${dag}-van`, t?.[0], `${naam} op ${DAGNAMEN[dag].toLowerCase()} open vanaf`)}<span aria-hidden="true">–</span>${tijd(`${soort}-${dag}-tot`, t?.[1], `${naam} op ${DAGNAMEN[dag].toLowerCase()} open tot`)}</span>
          <span class="week__dicht klein" hidden>Gesloten</span>${fout(`${soort}-${dag}-tot`)}
        </div>`;
    };
    return `<div class="week__rij"><p class="week__dag">${DAGNAMEN[dag]}</p>${deel('zaak', 'Zaak')}${deel('keuken', 'Keuken')}</div>`;
  };

  vak.innerHTML = `<form class="formulier" novalidate data-formulier>
      <div class="formulier__velden">
        <div class="paginatitel">
          <h1>Openingstijden</h1>
          <p>Aangepast ${esc(wanneer(rij.bijgewerkt_op))}${rij.bijgewerkt_naam && rij.bijgewerkt_naam !== 'systeem' ? ` door ${esc(rij.bijgewerkt_naam)}` : ''}</p>
        </div>
        <p class="info"><span aria-hidden="true">ℹ</span><span>Dit verandert alleen de tijden op de <strong>website</strong>. Reserveringen (Guestplan) en Google pas je daar apart aan. ${hulp('Ben je een dag dicht? Zet die dag dan ook in <strong>Guestplan</strong> dicht, anders kunnen gasten nog reserveren. Zet hem ook in het <strong>Google Bedrijfsprofiel</strong>, want veel mensen kijken alleen daar.', 'Wat moet ik nog meer aanpassen?')}</span></p>
        <fieldset class="blok">
          <legend>Feestdagen en andere dagen</legend>
          <p class="klein">Voor dagen met andere tijden, zoals een feestdag, vakantie of besloten feest. Ze staan vanaf ${VOORUIT} dagen vooraf op de homepage en bij Contact, en verdwijnen daarna vanzelf.</p>
          <div class="stapel stapel--klein" data-dagen></div>
          ${fout('afwijkend')}
          <div class="stapel stapel--klein">
            <p class="veld__label" id="snel-label">Snel toevoegen</p>
            <div class="knoppen knoppen--krap" role="group" aria-labelledby="snel-label" data-voorstellen></div>
          </div>
        </fieldset>
        <fieldset class="blok">
          <legend>Vaste week ${hulp('Middernacht schrijf je als 00:00. Zet een dag uit als jullie dan gesloten zijn.', 'Hoe vul ik de tijden in?')}</legend>
          <div class="week">${WEEKVOLGORDE.map(weekRij).join('')}</div>
        </fieldset>
        <details class="blok">
          <summary>Tijden op de menukaart <span>(lunch, diner …)</span></summary>
          <p class="klein">Deze tijden staan op de menukaart, de homepage en bij Contact. Leeg = geen tijd erbij.</p>
          <div class="week week--kaarten">${KAARTEN_MET_TIJD.map(([id, naam]) => `<div class="week__rij"><p class="week__dag">${naam}</p><div class="week__deel"><span class="week__tijden">${tijd(`kaarten-${id}-van`, d.kaarten?.[id]?.[0], `${naam} vanaf`)}<span aria-hidden="true">–</span>${tijd(`kaarten-${id}-tot`, d.kaarten?.[id]?.[1], `${naam} tot`)}</span>${fout(`kaarten-${id}-tot`)}</div></div>`).join('')}</div>
        </details>
      </div>
      <aside class="voorbeeld" aria-label="Voorbeeld" tabindex="0">
        <p class="voorbeeld__kop">Zo staat het op de site</p>
        <div data-voorbeeld></div>
      </aside>
      <div class="opslaanbalk">
        <button class="knop knop--licht alleen-smal" type="button" data-voorbeeld-knop>Voorbeeld</button>
        <span class="knoppen opslaanbalk__rechts"><a class="knop knop--rand" href="#/">Annuleren</a>
        <button class="knop" type="submit" data-opslaan>Opslaan</button></span>
      </div>
    </form>`;
  const form = $('[data-formulier]', vak);
  const dagen = $('[data-dagen]', vak);

  // ---------- afwijkende dagen
  let nummer = 0;
  const dagBlok = (a, open) => {
    const k = `dag${++nummer}`;
    const opties = a.link && !knoppen.some(([h]) => h === a.link.href) ? [...knoppen, [a.link.href, a.link.tekst, a.link.tekst]] : knoppen;
    return `<details class="afw" data-dag="${k}" data-link="${esc(JSON.stringify(a.link || null))}" ${open ? 'open' : ''}>
      <summary><span class="afw__datum" data-s-datum></span><span class="afw__naam" data-s-naam></span><span class="afw__tijd" data-s-tijd></span></summary>
      <div class="stapel">
        <div class="veld"><label for="${k}-label">Naam</label><input type="text" class="invoer" id="${k}-label" name="${k}-label" maxlength="${LIMIET_TIJDEN.label + 10}" placeholder="Bijvoorbeeld: Koningsdag" value="${esc(a.label || '')}">${fout(`${k}-label`)}</div>
        <div class="rij rij--2">
          <div class="veld"><label for="${k}-datum">Datum</label><input class="invoer" type="date" id="${k}-datum" name="${k}-datum" value="${esc(a.datum || '')}">${fout(`${k}-datum`)}</div>
          <div class="veld"><label for="${k}-eind">Tot en met <span class="veld__optie">(mag leeg)</span></label><input class="invoer" type="date" id="${k}-eind" name="${k}-eind" value="${esc(a.eind || '')}">${fout(`${k}-eind`)}</div>
        </div>
        <div class="keuzes keuzes--naast" role="radiogroup" aria-label="Open of gesloten">
          <label class="keuze"><input type="radio" name="${k}-open" value="nee" ${a.zaak ? '' : 'checked'}><span><strong>Gesloten</strong></span></label>
          <label class="keuze"><input type="radio" name="${k}-open" value="ja" ${a.zaak ? 'checked' : ''}><span><strong>Open</strong></span></label>
        </div>
        <div data-als-open class="stapel">
          <div class="rij rij--2">
            <div class="veld"><label for="${k}-van">Open vanaf <span class="veld__optie">(mag leeg)</span></label><input class="invoer" type="time" id="${k}-van" name="${k}-van" value="${esc(a.zaak?.[0] || '')}"></div>
            <div class="veld"><label for="${k}-tot">Open tot <span class="veld__optie">(mag leeg)</span></label><input class="invoer" type="time" id="${k}-tot" name="${k}-tot" value="${esc(a.zaak?.[1] || '')}">${fout(`${k}-tot`)}</div>
          </div>
          <p class="veld__uitleg">Weet je de eindtijd nog niet? Laat hem leeg. Op de site staat dan bijvoorbeeld ‘Vanaf 17.00 uur’.</p>
        </div>
        <div class="veld"><label for="${k}-toelichting">Toelichting <span class="veld__optie">(mag leeg)</span></label><input type="text" class="invoer" id="${k}-toelichting" name="${k}-toelichting" maxlength="${LIMIET_TIJDEN.toelichting + 10}" placeholder="Bijvoorbeeld: met live muziek" value="${esc(a.toelichting || '')}">${fout(`${k}-toelichting`)}</div>
        <details class="meer" ${a.keuken ? 'open' : ''}><summary>Keuken, plaatje en link</summary><div class="stapel">
          <div class="rij rij--2" data-als-open>
            <div class="veld"><label for="${k}-kvan">Keuken vanaf <span class="veld__optie">(mag leeg)</span></label><input class="invoer" type="time" id="${k}-kvan" name="${k}-kvan" value="${esc(a.keuken?.[0] || '')}"></div>
            <div class="veld"><label for="${k}-keuken">Keuken tot <span class="veld__optie">(mag leeg)</span></label><input class="invoer" type="time" id="${k}-keuken" name="${k}-keuken" value="${esc(a.keuken?.[1] || '')}">${fout(`${k}-keuken`)}</div>
          </div>
          <div class="rij rij--2">
            <div class="veld"><label for="${k}-icoon">Plaatje</label><select class="invoer" id="${k}-icoon" name="${k}-icoon">${ICONEN.map(([w, t]) => `<option value="${w}" ${(a.icoon || '') === w ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
            <div class="veld"><label for="${k}-link">Link naar</label><select class="invoer" id="${k}-link" name="${k}-link">${opties.map(([h, t]) => `<option value="${esc(h)}" ${(a.link?.href || '') === h ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
          </div>
        </div></details>
        <p><button class="knop knop--tekst knop--klein" type="button" data-dag-weg>Deze dag weghalen</button></p>
      </div>
    </details>`;
  };
  dagen.innerHTML = (d.afwijkend || []).filter((a) => (a.eind || a.datum) >= vandaag).map((a) => dagBlok(a, false)).join('');

  const leesDag = (el) => {
    const k = el.dataset.dag;
    const v = (n) => form.elements[`${k}-${n}`]?.value ?? '';
    const open = form.querySelector(`[name="${k}-open"]:checked`)?.value === 'ja';
    const oud = JSON.parse(el.dataset.link);
    const href = v('link');
    return {
      datum: v('datum'), eind: v('eind'), label: v('label'), toelichting: v('toelichting'), icoon: v('icoon'),
      zaak: open ? [v('van'), v('tot')] : null,
      ...(open && (v('kvan') || v('keuken')) ? { keuken: [v('kvan'), v('keuken')] } : {}),
      ...(href ? { link: oud?.href === href ? oud : { href, tekst: knoppen.find(([h]) => h === href)?.[2] || 'Meer informatie' } } : {}),
    };
  };
  // Dagen in de volgorde van het scherm (voor foutmeldingen bij het goede blok); pas bij het opslaan op datum
  const lees = () => {
    const week = (soort) => Object.fromEntries(WEEKVOLGORDE.map((dag) => {
      const aan = form.elements[`${soort}-${dag}-aan`].checked && (soort === 'zaak' || form.elements[`zaak-${dag}-aan`].checked);
      return [dag, aan ? [form.elements[`${soort}-${dag}-van`].value, form.elements[`${soort}-${dag}-tot`].value] : null];
    }));
    return {
      zaak: week('zaak'), keuken: week('keuken'),
      kaarten: Object.fromEntries(KAARTEN_MET_TIJD.map(([id]) => {
        const t = [form.elements[`kaarten-${id}-van`].value, form.elements[`kaarten-${id}-tot`].value];
        return [id, t.some(Boolean) ? t : null];
      })),
      afwijkend: $$('[data-dag]', dagen).map(leesDag),
    };
  };

  // ---------- voorbeeld en samenvattingen
  let laatsteVoorstellen = null;
  const bijwerken = () => {
    for (const dag of WEEKVOLGORDE) {
      const zaak = form.elements[`zaak-${dag}-aan`].checked;
      for (const soort of ['zaak', 'keuken']) {
        const el = $(`[data-deel="${soort}-${dag}"]`, form);
        const aan = zaak && form.elements[`${soort}-${dag}-aan`].checked;
        $('.week__tijden', el).hidden = !aan;
        $('.week__dicht', el).hidden = aan;
        if (soort === 'keuken') form.elements[`keuken-${dag}-aan`].disabled = !zaak;
      }
    }
    for (const el of $$('[data-dag]', dagen)) {
      const a = tijdenNaarOpslag({ afwijkend: [leesDag(el)] }).afwijkend[0];
      zetTekst($('[data-s-datum]', el), isDatum(a.datum) ? `${kort(a.datum)}${a.eind ? ` t/m ${kort(a.eind)}` : ''}` : 'Kies een datum');
      zetTekst($('[data-s-naam]', el), a.label || 'Nieuwe dag');
      zetTekst($('[data-s-tijd]', el), `${fmtBereik(a.zaak)}${a.toelichting ? `, ${a.toelichting}` : ''}`);
      const open = form.querySelector(`[name="${el.dataset.dag}-open"]:checked`)?.value === 'ja';
      for (const x of $$('[data-als-open]', el)) x.hidden = !open;
    }
    const o = tijdenNaarOpslag(lees());
    const geldig = o.afwijkend.filter((a) => isDatum(a.datum));
    const voorstellen = `<button class="knop knop--klein" type="button" data-nieuw="">+ Andere dag</button>${feestdagVoorstellen(vandaag, geldig).map((f) => `<button class="knop knop--klein knop--licht" type="button" data-nieuw="${esc(JSON.stringify(f))}">+ ${esc(f.label)} <span class="klein">${esc(kort(f.datum))}</span></button>`).join('')}`;
    // Alleen vervangen als er iets verandert: anders verdwijnt de knop onder je vinger als een veld net 'change' meldt
    const bakje = $('[data-voorstellen]', vak);
    if (laatsteVoorstellen !== voorstellen) { laatsteVoorstellen = voorstellen; bakje.innerHTML = voorstellen; }
    const los = dagenLos(geldig);
    const straks = komendeAfwijkingen({ afwijkend: los }, vandaag, VOORUIT);
    const later = geldig.filter((a) => a.datum > plusDagen(vandaag, VOORUIT));
    $('[data-voorbeeld]', vak).innerHTML = `<div class="vb vb--tijden">
        ${straks.length ? `<p class="vb__titel">${esc(kopAfwijkend(straks))}</p><dl class="vbt">${straks.map((a) => `<div><dt>${esc(kort(a.start))}${a.eind !== a.start ? ` t/m ${esc(kort(a.eind))}` : ''}<span>${esc(a.label)}</span></dt><dd>${esc(fmtBereik(a.tijden))}${a.toelichting ? `<span>${esc(a.toelichting)}</span>` : ''}</dd></div>`).join('')}</dl>` : ''}
        <p class="vb__titel">Openingstijden</p>
        <dl class="vbt vbt--week">${WEEKVOLGORDE.map((dag) => `<div><dt>${DAGNAMEN[dag]}</dt><dd>${esc(fmtBereik(o.zaak[dag]))}</dd></div>`).join('')}</dl>
      </div>${later.length ? `<p class="klein">Komt later op de site: ${later.map((a) => `${esc(a.label || 'dag zonder naam')} (vanaf ${esc(kort(plusDagen(a.datum, -VOORUIT)))})`).join(', ')}.</p>` : ''}`;
  };
  form.addEventListener('input', bijwerken);
  form.addEventListener('change', bijwerken);
  form.addEventListener('click', async (e) => {
    const erbij = e.target.closest('[data-nieuw]');
    if (erbij) {
      const f = erbij.dataset.nieuw ? JSON.parse(erbij.dataset.nieuw) : {};
      dagen.insertAdjacentHTML('beforeend', dagBlok({ ...f, zaak: null }, true));
      bijwerken();
      const nieuw = $$('[data-dag]', dagen).at(-1);
      (f.datum ? $('[type="radio"]:checked', nieuw) : $('input', nieuw)).focus({ preventScroll: true });
      nieuw.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const weg = e.target.closest('[data-dag-weg]');
    if (weg) { weg.closest('[data-dag]').remove(); bijwerken(); $('[data-nieuw]', vak).focus({ preventScroll: true }); }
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

  // ---------- opslaan
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ruw = lees();
    // Controle in schermvolgorde: zo hoort fout 'afwijkend-2-datum' bij het derde blok
    const blokken = $$('[data-dag]', dagen);
    const opVolgorde = { ...tijdenNaarOpslag(ruw), afwijkend: ruw.afwijkend.map((a) => tijdenNaarOpslag({ afwijkend: [a] }).afwijkend[0]) };
    const { fouten, waarschuwingen } = controleerTijden(opVolgorde, { vandaag });
    ruw.afwijkend.forEach((a, i) => { if (isDatum(a.datum) && a.eind && a.eind < a.datum) fouten[`afwijkend-${i}-eind`] = 'Deze datum ligt vóór de eerste dag.'; });
    const opScherm = Object.fromEntries(Object.entries(fouten).map(([k, t]) => [k.replace(/^afwijkend-(\d+)-/, (_, i) => `${blokken[Number(i)].dataset.dag}-`), t]));
    const eerste = toonFouten(form, opScherm);
    if (Object.keys(opScherm).length) {
      for (const p of $$('[data-fout-voor]:not([hidden])', form)) for (let el = p.closest('details'); el; el = el.parentElement.closest('details')) el.open = true;
      (eerste || $('[data-fout-voor]:not([hidden])', form)).scrollIntoView({ block: 'center', behavior: 'smooth' });
      eerste?.focus({ preventScroll: true });
      melding('Nog niet opgeslagen: er klopt nog iets niet (zie rood).', { soort: 'fout' });
      return;
    }
    if (waarschuwingen.length && !(await bevestig({ titel: 'Even checken', tekst: waarschuwingen.map((w) => esc(w)).join('<br><br>'), ja: 'Toch opslaan', nee: 'Nog aanpassen' }))) return;
    const data = tijdenNaarOpslag(ruw, { vandaag });
    await bezig($('[data-opslaan]', vak), 'Opslaan…', async () => {
      try {
        let res = await itemOpslaan('openingstijden', TIJDEN_ID, data, true, rij.notitie ?? null, rij.bijgewerkt_op);
        if (!res.rij && res.conflict) {
          const h = res.conflict;
          if (!(await bevestig({ titel: 'Iemand anders was ook bezig', tekst: `${esc(h.bijgewerkt_naam || 'Iemand anders')} heeft de openingstijden ${esc(wanneer(h.bijgewerkt_op))} ook aangepast. Bewaar je jouw versie, dan verdwijnen die wijzigingen.`, ja: 'Mijn versie bewaren' }))) return;
          res = await itemOpslaan('openingstijden', TIJDEN_ID, data, true, h.notitie ?? null, null, { forceer: true });
        }
        naarDeSite(`openingstijden/${TIJDEN_ID}`, res.rij.bijgewerkt_op, 'Openingstijden');
        staat.bewaker = null;
        melding('Opgeslagen. De nieuwe tijden staan binnen ongeveer 10 minuten op de site.');
        location.hash = '#/';
      } catch (f) { console.error(f); melding(foutTekst(f), { soort: 'fout' }); }
    });
  });
}
