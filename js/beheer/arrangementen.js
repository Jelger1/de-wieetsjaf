// Arrangementen in het beheer: de lijst (op de site / concepten / voorbij) en het formulier. De gondels hebben een eigen
// indeling (twee keuzes met prijs en reserveerknoppen, de Alpenplank); alle andere arrangementen hebben menu's met gangen.
import { config, item as haalItem, itemsLijst, itemToevoegen, itemOpslaan, itemVerwijderen, agendaLijst, naarDeSite, onderweg, foutTekst } from './api.js';
import { esc, $, $$, hulp, melding, bevestig, evenChecken, venster, datumKort, wanneer, vandaagIso, bezig, toonFouten, naarRood, zetTekst } from './ui.js';
import { GONDEL_ID, CHEFSMENU_ID, arrPad, LIMIET_ARR, arrNaarOpslag, controleerArr, restantenArr, periodeTekst } from '../lib/arrangement-regels.js';
import { leesPrijs, prijsVeld } from '../lib/menu-regels.js';
import { maakId } from '../lib/agenda-regels.js';
import { fotoSrc, fotoVan, kiesFoto } from './foto.js';
import { staat, terugNaar } from './staat.js';

const opSiteUrl = (id) => `${config.basis}${arrPad(encodeURIComponent(id))}`;
const fout = (naam) => `<p class="veld__fout" data-fout-voor="${naam}" hidden></p>`;
const teller = (naam, max) => `<span class="veld__teller" data-teller="${naam}" data-max="${max}" aria-live="off"></span>`;
const optie = '<span class="veld__optie">(mag leeg)</span>';
const totBlok = (tot) => {
  if (!tot) return '<div class="datum datum--leeg" aria-hidden="true"><span class="datum__maand">altijd</span></div>';
  const k = datumKort(tot);
  return `<div class="datum" aria-hidden="true"><span class="datum__wd">t/m</span><span class="datum__dag">${k.dag}</span><span class="datum__maand">${k.maand}</span></div>`;
};
const opVolgorde = (a, b) => Number(Boolean(b.data.uitgelicht)) - Number(Boolean(a.data.uitgelicht)) || (a.data.tot || '9999').localeCompare(b.data.tot || '9999');

// -------------------------------------------------------------------------------------------------- lijst
export async function arrangementenScherm(vak) {
  const rijen = (await itemsLijst('arrangement')).filter((r) => r.id !== CHEFSMENU_ID); // dat staat bij de menukaart
  const teken = () => {
    const vandaag = vandaagIso();
    const loopt = (r) => !r.data.tot || r.data.tot >= vandaag;
    const online = rijen.filter((r) => loopt(r) && r.op_site).sort(opVolgorde);
    const concepten = rijen.filter((r) => loopt(r) && !r.op_site).sort(opVolgorde);
    const voorbij = rijen.filter((r) => !loopt(r)).sort((a, b) => b.data.tot.localeCompare(a.data.tot));
    const bezigNaarSite = new Set(onderweg().map((o) => o.sleutel));
    const lijst = (x, isVoorbij = false) => `<ul class="lijst">${x.map((r) => rijItem(r, isVoorbij, bezigNaarSite.has(`arrangement/${r.id}`))).join('')}</ul>`;
    vak.innerHTML = `<div class="paginatitel">
        <h1>Arrangementen</h1>
        <a class="knop" href="#/arrangementen/nieuw"><span aria-hidden="true">+</span> Nieuw arrangement</a>
        <p>Speciale menu’s en uitjes, zoals de gondels en het kerstmenu. Na de laatste dag verdwijnen ze vanzelf van de site. Het Chefsmenu pas je aan bij de <a href="#/menukaart">Menukaart</a>.</p>
      </div>
      <section aria-labelledby="online-titel" class="stapel">
        <h2 id="online-titel" class="sectiekop">Op de site <span class="teller">${online.length}</span></h2>
        ${online.length ? lijst(online) : '<div class="leeg kaart"><p>Er staat nu geen arrangement op de site.</p><a class="knop" href="#/arrangementen/nieuw">Arrangement toevoegen</a></div>'}
      </section>
      ${concepten.length ? `<section aria-labelledby="concept-titel" class="stapel">
        <h2 id="concept-titel" class="sectiekop">Concepten <span class="teller">${concepten.length}</span> ${hulp('Alleen het team ziet deze. Open een concept en zet <strong>Op de site</strong> aan als het klaar is.', 'Wat is een concept?')}</h2>
        ${lijst(concepten)}
      </section>` : ''}
      ${voorbij.length ? `<details class="inklapbaar"><summary>Voorbij (${voorbij.length})</summary>${lijst(voorbij, true)}</details>` : ''}`;
  };
  teken();
  const opnieuw = () => {
    if (vak.isConnected) return teken();
    removeEventListener('publicatie', opnieuw);
    removeEventListener('online-bijgewerkt', opnieuw);
  };
  addEventListener('publicatie', opnieuw);
  addEventListener('online-bijgewerkt', opnieuw);

  vak.onclick = async (e) => {
    const knop = e.target.closest('[data-verwijder]');
    const r = knop && rijen.find((x) => x.id === knop.dataset.verwijder);
    if (!r) return;
    if (!(await bevestig({
      titel: 'Arrangement verwijderen?',
      tekst: `‘${esc(r.data.titel)}’ verdwijnt uit het beheer${r.op_site ? ' en binnen ongeveer 10 minuten ook van de site' : ''}. Per ongeluk? Je kunt het meteen ongedaan maken, of later terugzetten via het Overzicht.`,
      ja: 'Verwijderen', gevaar: true,
    }))) return;
    try { await itemVerwijderen('arrangement', r.id); } catch (f) { melding(foutTekst(f), { soort: 'fout' }); return; }
    if (r.op_site) naarDeSite(`arrangement/${r.id}`, null, r.data.titel);
    rijen.splice(rijen.indexOf(r), 1);
    teken();
    melding(`‘${r.data.titel}’ is verwijderd.`, {
      actie: {
        tekst: 'Ongedaan maken',
        doe: async () => {
          try {
            const terug = await itemToevoegen('arrangement', r.id, r.data, r.op_site, r.notitie);
            if (r.op_site) naarDeSite(`arrangement/${r.id}`, terug.bijgewerkt_op, r.data.titel);
            rijen.push(terug);
            if (vak.isConnected) teken();
            melding(`‘${r.data.titel}’ staat er weer.`);
          } catch (f) { melding(foutTekst(f), { soort: 'fout' }); }
        },
      },
    });
  };
}

function rijItem(r, isVoorbij, bezigNaarSite) {
  const d = r.data;
  const id = encodeURIComponent(r.id);
  const gondel = r.id === GONDEL_ID;
  const uit = (d.opties || []).filter((o) => o.verborgen).map((o) => o.titel);
  const labels = [
    r.op_site ? (bezigNaarSite ? '<span class="label label--bezig">Onderweg naar de site</span>' : isVoorbij ? '' : '<span class="label label--site">Op de site</span>') : '<span class="label label--concept">Concept</span>',
    d.uitgelicht ? '<span class="label">Groot op de homepage</span>' : '',
    d.uitverkocht ? '<span class="label label--uit">Uitverkocht</span>' : '',
    ...uit.map((t) => `<span class="label label--concept">${esc(t)} staat uit</span>`),
    ...(d.opties || []).filter((o) => o.uitverkocht && !o.verborgen).map((o) => `<span class="label label--uit">${esc(o.titel)}: uitverkocht</span>`),
  ].join('');
  return `<li class="item${r.op_site ? '' : ' item--concept'}${isVoorbij ? ' item--voorbij' : ''}">
    ${totBlok(d.tot)}
    <div class="item__tekst">
      <a class="item__titel" href="#/arrangementen/${id}">${esc(d.titel)}</a>
      <p class="item__meta">${esc([d.prijs || 'Nog geen prijs', gondel ? d.opties?.filter((o) => !o.verborgen).map((o) => o.titel).join(' en ') : ''].filter(Boolean).join(' · '))}</p>
      <div class="labels">${labels}</div>
      <p class="item__meta item__wie">Aangepast ${esc(wanneer(r.bijgewerkt_op))}${r.bijgewerkt_naam && r.bijgewerkt_naam !== 'systeem' ? ` door ${esc(r.bijgewerkt_naam)}` : ''}</p>
    </div>
    <div class="item__acties">
      <a class="knop knop--klein" href="#/arrangementen/${id}">Bewerken</a>
      ${gondel ? '' : `<a class="knop knop--klein knop--licht" href="#/arrangementen/nieuw?kopie=${id}" title="Nieuw arrangement met dezelfde teksten en menu’s">Kopiëren</a>`}
      ${r.op_site && !isVoorbij && !bezigNaarSite ? `<a class="knop knop--klein knop--licht" href="${esc(opSiteUrl(r.id))}" target="_blank" rel="noopener">Bekijk op de site <span aria-hidden="true">↗</span></a>` : ''}
      ${gondel ? '' : `<button class="knop knop--klein knop--tekst" type="button" data-verwijder="${esc(r.id)}">Verwijderen</button>`}
    </div>
  </li>`;
}

// ---------------------------------------------------------------------------------------------- formulier
const dienstRegel = (d = {}) => `<div class="regel regel--dienst" data-dienst>
    <input type="text" class="invoer" aria-label="Tekst op de knop" placeholder="Reserveer voor de avond" maxlength="40" data-d="label" value="${esc(d.label || '')}">
    <input type="text" class="invoer invoer--code" aria-label="Guestplan-code" placeholder="Code" maxlength="12" data-d="service" spellcheck="false" autocomplete="off" value="${esc(d.service || '')}">
    <button class="knop knop--tekst knop--klein" type="button" data-weg aria-label="Weg: deze reserveerknop">Weg</button>
  </div>`;
const feitRegel = ([k, v] = ['', '']) => `<div class="regel regel--feit" data-feit>
    <input type="text" class="invoer" aria-label="Onderwerp, bijvoorbeeld Aanvang" placeholder="Aanvang" maxlength="${LIMIET_ARR.label}" data-f="k" value="${esc(k)}">
    <textarea class="invoer invoer--kort" rows="${v.length > 90 ? 3 : 1}" aria-label="Uitleg, bijvoorbeeld tussen 18.00 en 19.00 uur" placeholder="Tussen 18.00 en 19.00 uur" data-f="v">${esc(v)}</textarea>
    <button class="knop knop--tekst knop--klein" type="button" data-weg aria-label="Weg: deze regel">Weg</button>
  </div>`;
const gangRegel = ([soort, naam, oms] = ['', '', '']) => `<div class="regel regel--gang" data-gang>
    <input type="text" class="invoer" aria-label="Soort gang, bijvoorbeeld Voorgerecht" placeholder="Voorgerecht" maxlength="${LIMIET_ARR.label}" data-g="0" value="${esc(soort)}">
    <input type="text" class="invoer" aria-label="Naam van het gerecht" placeholder="Naam van het gerecht" maxlength="${LIMIET_ARR.gang}" data-g="1" value="${esc(naam)}">
    <input type="text" class="invoer regel__breed" aria-label="Wat erbij zit" placeholder="Wat erbij zit (mag leeg)" maxlength="${LIMIET_ARR.waarde}" data-g="2" value="${esc(oms)}">
    <span class="regel__knoppen"><button class="pijl" type="button" data-omhoog aria-label="Deze gang omhoog">↑</button><button class="pijl" type="button" data-omlaag aria-label="Deze gang omlaag">↓</button>
    <button class="knop knop--tekst knop--klein" type="button" data-weg aria-label="Weg: deze gang">Weg</button></span>
  </div>`;
const reserveerHulp = () => hulp('Elk arrangement heeft in Guestplan een eigen ‘service’. In de reserveerlink van die service staat de code achter <code>service=</code>, bijvoorbeeld <code>4MgTmJ4</code>.', 'Waar vind ik de Guestplan-code?');

export async function arrangementFormulier(vak, id, params) {
  const [alle, agenda] = await Promise.all([itemsLijst('arrangement'), agendaLijst().catch(() => [])]);
  const rij = id ? alle.find((r) => r.id === id) : null;
  if (id && !rij) {
    vak.innerHTML = `<div class="paginatitel"><h1>Niet gevonden</h1><p>Dit arrangement bestaat niet (meer). Misschien heeft iemand het net verwijderd; op het <a href="#/">Overzicht</a> kun je het terugzetten.</p></div>
      <p><a class="knop knop--rand" href="#/arrangementen">Terug naar de arrangementen</a></p>`;
    return;
  }
  const bron = !id && params.get('kopie') ? alle.find((r) => r.id === params.get('kopie')) : null;
  const gondel = id === GONDEL_ID;
  const chef = id === CHEFSMENU_ID;
  const thuis = chef ? '#/menukaart' : '#/arrangementen';
  const vandaag = vandaagIso();
  const d = rij ? rij.data : bron ? { ...bron.data, tot: '', uitgelicht: false, uitverkocht: false } : { titel: '', kort: '', menus: [{ titel: '', gangen: [] }], reserveren: {} };
  const wasOpSite = Boolean(rij?.op_site);
  const voorbij = Boolean(rij?.data.tot && rij.data.tot < vandaag);
  let foto = { afbeelding: d.afbeelding || '', info: d.afbeeldingInfo || null };
  const bijAgenda = rij ? agenda.filter((r) => String(r.data.link || '').includes(arrPad(rij.id)) && String(r.data.eind || r.data.start).slice(0, 10) >= vandaag) : [];
  let nummer = 0;
  let blok = 0;
  const kop = (tekst, uitleg = '') => `<legend><span class="blok__nummer" aria-hidden="true">${++blok}</span> ${tekst} ${uitleg}</legend>`;

  const menuBlok = (m, open) => {
    const k = `m${++nummer}`;
    return `<details class="afw" data-menu="${k}" ${open ? 'open' : ''}>
      <summary><span class="afw__datum" data-s-prijs></span><span class="afw__naam" data-s-naam></span><span class="afw__tijd" data-s-gangen></span></summary>
      <div class="stapel">
        <div class="rij rij--menu">
          <div class="veld"><label for="${k}-titel">Naam van het menu</label><input type="text" class="invoer" id="${k}-titel" name="${k}-titel" maxlength="${LIMIET_ARR.titel + 10}" placeholder="Bijvoorbeeld: Kerstmenu" value="${esc(m.titel || '')}">${fout(`${k}-titel`)}</div>
          <div class="veld"><label for="${k}-prijs">Prijs p.p. ${optie}</label><input type="text" class="invoer invoer--prijs" inputmode="decimal" id="${k}-prijs" name="${k}-prijs" placeholder="49,50" value="${esc(prijsVeld(m.prijs))}">${fout(`${k}-prijs`)}</div>
        </div>
        <div class="veld"><label for="${k}-noot">Regel onder de naam ${optie}</label><input type="text" class="invoer" id="${k}-noot" name="${k}-noot" maxlength="${LIMIET_ARR.waarde}" placeholder="Bijvoorbeeld: inclusief amuses en koffie" value="${esc(m.noot || '')}">${fout(`${k}-noot`)}</div>
        <div class="veld"><span class="veld__label">Gangen</span><div class="stapel stapel--klein" data-gangen>${(m.gangen?.length ? m.gangen : [['', '', '']]).map(gangRegel).join('')}</div>${fout(`${k}-gangen`)}
          <p><button class="knop knop--tekst knop--klein" type="button" data-gang-erbij>+ Gang toevoegen</button></p></div>
        <p><button class="knop knop--tekst knop--klein" type="button" data-menu-weg>Dit menu weghalen</button></p>
      </div>
    </details>`;
  };
  const optieBlok = (o, i) => `<details class="afw" data-optie="${i}" ${i ? '' : 'open'}>
      <summary><span class="afw__datum" data-s-stand></span><span class="afw__naam" data-s-naam></span><span class="afw__tijd" data-s-prijs></span></summary>
      <div class="stapel">
        <label class="schakel"><input type="checkbox" name="optie-${i}-aan" ${o.verborgen ? '' : 'checked'}> Te kiezen op de site ${hulp('Zet dit uit als jullie deze keuze even niet aanbieden. De tekst blijft hier bewaard.', 'Wat doet dit?')}</label>
        <label class="schakel"><input type="checkbox" name="optie-${i}-uitverkocht" ${o.uitverkocht ? 'checked' : ''}> <span>Uitverkocht <span class="veld__optie">(alleen deze keuze)</span></span> ${hulp('Dan staat er ‘Uitverkocht’ in plaats van de reserveerknoppen. Dat geldt voor alle dagen. Is er maar één dag vol? Laat het dan uit: Guestplan laat zelf zien welke dagen nog vrij zijn. Zijn allebei de keuzes vol? Zet het dan bij allebei aan.', 'Wat doet uitverkocht?')}</label>
        <div class="rij rij--2">
          <div class="veld"><label for="optie-${i}-titel">Naam</label><input type="text" class="invoer" id="optie-${i}-titel" name="optie-${i}-titel" maxlength="${LIMIET_ARR.titel + 10}" value="${esc(o.titel)}">${fout(`optie-${i}-titel`)}</div>
          <div class="veld"><label for="optie-${i}-prijs">Prijs</label><input type="text" class="invoer" id="optie-${i}-prijs" name="optie-${i}-prijs" maxlength="${LIMIET_ARR.prijs + 10}" value="${esc(o.prijs)}">${fout(`optie-${i}-prijs`)}</div>
        </div>
        <div class="veld"><label for="optie-${i}-kort">Tekst</label><textarea class="invoer invoer--kort" id="optie-${i}-kort" name="optie-${i}-kort" rows="4">${esc(o.kort)}</textarea>${fout(`optie-${i}-kort`)}</div>
        <div class="veld"><label for="optie-${i}-punten">Lijstje met punten</label><textarea class="invoer" id="optie-${i}-punten" name="optie-${i}-punten" rows="6" aria-describedby="optie-${i}-uitleg">${esc((o.punten || []).join('\n'))}</textarea><p class="veld__uitleg" id="optie-${i}-uitleg">Elk punt op een nieuwe regel.</p>${fout(`optie-${i}-punten`)}</div>
        <div class="veld"><span class="veld__label">Reserveerknoppen ${reserveerHulp()}</span><div class="stapel stapel--klein" data-diensten>${(o.diensten || []).map(dienstRegel).join('')}</div>${fout(`optie-${i}-diensten`)}
          <p><button class="knop knop--tekst knop--klein" type="button" data-dienst-erbij>+ Reserveerknop toevoegen</button></p></div>
        <div class="veld"><label for="optie-${i}-label">Label boven de naam ${optie} ${hulp('Een kort woord, zoals ‘Nieuw’. De keuze met een label krijgt een donkere achtergrond en valt zo meer op.', 'Wat doet het label?')}</label><input type="text" class="invoer" id="optie-${i}-label" name="optie-${i}-label" maxlength="20" placeholder="Nieuw" value="${esc(o.label || '')}">${fout(`optie-${i}-label`)}</div>
      </div>
    </details>`;

  vak.innerHTML = `<form class="formulier" novalidate data-formulier>
      <div class="formulier__velden">
        <div class="paginatitel">
          <p class="terug"><a href="${thuis}">← ${chef ? 'Menukaart' : 'Arrangementen'}</a></p>
          <h1>${rij ? esc(d.titel) : bron ? 'Kopie van een arrangement' : 'Nieuw arrangement'}</h1>
          ${rij ? `<p>Aangepast ${esc(wanneer(rij.bijgewerkt_op))}${rij.bijgewerkt_naam && rij.bijgewerkt_naam !== 'systeem' ? ` door ${esc(rij.bijgewerkt_naam)}` : ''}${rij.op_site && !voorbij ? ` · <a href="${esc(opSiteUrl(rij.id))}" target="_blank" rel="noopener">Bekijk op de site ↗</a>` : ''}</p>` : ''}
          ${bron ? '<p>Alle teksten en menu’s staan er al in. Pas de titel en de laatste dag aan, en kijk of de prijzen en de Guestplan-code nog kloppen.</p>' : ''}
          ${chef ? `<p>Het menu van de maand. ${voorbij ? '' : 'Een nieuw menu? '}Zet hieronder de nieuwe gangen erin en kies een nieuwe laatste dag.</p>` : ''}
          ${voorbij ? `<p class="melding">${chef ? 'De laatste dag is voorbij, dus dit menu staat niet meer op de site.' : 'Dit arrangement is voorbij en niet meer te boeken. Loopt het toch door? Kies dan hieronder een nieuwe laatste dag.'}</p>` : ''}
        </div>
        <p class="info"><span aria-hidden="true">ℹ</span><span>Dit verandert alleen de <strong>website</strong>. Een nieuwe prijs, aanbetaling of laatste dag pas je ook aan in Guestplan.</span></p>
        ${bijAgenda.length ? `<p class="info"><span aria-hidden="true">ℹ</span><span>Dit hoort bij ${bijAgenda.map((r) => `<a href="#/agenda/${encodeURIComponent(r.id)}">${esc(r.data.titel)}</a>`).join(' en ')} in de agenda. Verandert de prijs of raakt het uitverkocht? Pas het daar dan ook aan.</span></p>` : ''}
        <fieldset class="blok">
          ${kop('Wat is het?')}
          <div class="veld"><label for="titel">Titel</label><input type="text" class="invoer" id="titel" name="titel" maxlength="${LIMIET_ARR.titel + 10}" placeholder="Bijvoorbeeld: Kerstmenu op 1e en 2e Kerstdag" value="${esc(d.titel)}">${teller('titel', LIMIET_ARR.titel)}${fout('titel')}</div>
          <div class="veld"><label for="kort">Korte tekst ${hulp('Eén of twee zinnen: wat is het, wat kost het en voor wie? Staat in het overzicht, bovenaan de pagina en in Google.', 'Waar staat de korte tekst?')}</label><textarea class="invoer invoer--kort" id="kort" name="kort" rows="3">${esc(d.kort)}</textarea>${teller('kort', LIMIET_ARR.kort)}${fout('kort')}</div>
          ${gondel ? '' : `<div class="veld"><label for="tekst">Uitgebreide tekst ${optie} ${hulp('Staat op de eigen pagina, boven het menu. Een lege regel begint een nieuwe alinea.', 'Waar staat de uitgebreide tekst?')}</label><textarea class="invoer" id="tekst" name="tekst" rows="4">${esc(d.tekst || '')}</textarea>${teller('tekst', LIMIET_ARR.tekst)}${fout('tekst')}</div>`}
          <div class="rij rij--2">
            <div class="veld"><label for="prijs">Prijs in het overzicht ${gondel ? '' : optie}</label><input type="text" class="invoer" id="prijs" name="prijs" maxlength="${LIMIET_ARR.prijs + 10}" placeholder="€ 49,50 p.p." value="${esc(d.prijs || '')}">${fout('prijs')}</div>
            <div class="veld"><label for="tot">Laatste dag ${hulp('Na deze dag verdwijnt het vanzelf van de site. Leeg = het blijft staan tot je het zelf uitzet.', 'Wat doet de laatste dag?')}</label><input type="date" class="invoer" id="tot" name="tot" value="${esc(d.tot || '')}">${fout('tot')}</div>
          </div>
        </fieldset>
        ${gondel ? `<fieldset class="blok">
          ${kop('Waar kun je uit kiezen?')}
          <div class="stapel stapel--klein">${(d.opties || []).map(optieBlok).join('')}</div>${fout('opties')}
        </fieldset>
        <fieldset class="blok">
          ${kop('De Alpenplank')}
          ${[['tekst', 'Wat ligt erop?'], ['uitleg', 'Uitleg'], ['prijs', 'Wat kost de plank?']].map(([v, n]) => `<div class="veld"><label for="plank-${v}">${n}</label><textarea class="invoer invoer--kort" id="plank-${v}" name="plank-${v}" rows="3">${esc(d.plank?.[v] || '')}</textarea>${fout(`plank-${v}`)}</div>`).join('')}
        </fieldset>` : `<fieldset class="blok">
          ${kop('Wat staat er op het menu?', hulp('Heb je ook een vegetarisch menu? Maak daar een tweede menu van. Geen vast menu? Haal het menu dan weg.', 'Hoe werkt dit?'))}
          <div class="stapel stapel--klein" data-menus></div>${fout('menus')}
          <p><button class="knop knop--klein knop--licht" type="button" data-menu-erbij>+ Menu toevoegen</button></p>
        </fieldset>
        <fieldset class="blok">
          ${kop('Reserveren')}
          <div class="veld"><label for="guestplanService">Guestplan-code ${optie} ${reserveerHulp()}</label><input type="text" class="invoer invoer--code" id="guestplanService" name="guestplanService" maxlength="12" autocomplete="off" spellcheck="false" placeholder="4MgTmJ4" value="${esc(d.reserveren?.guestplanService || '')}"><p class="veld__uitleg">Leeg gelaten? Dan opent de knop het gewone reserveerscherm.</p>${fout('guestplanService')}</div>
          <label class="schakel"><input type="checkbox" name="uitverkocht" ${d.uitverkocht ? 'checked' : ''}> Uitverkocht ${hulp('Dan staat er ‘Uitverkocht’ in plaats van de reserveerknop. Dat geldt voor alle dagen. Is er maar één dag vol? Laat het dan uit: Guestplan laat zelf zien welke dagen nog vrij zijn.', 'Wat doet uitverkocht?')}</label>
          <details class="meer" ${d.reserveren?.diensten?.length ? 'open' : ''}><summary>Meerdere reserveerknoppen</summary><div class="stapel" data-los-diensten>
            <p class="klein">Bijvoorbeeld één knop voor de middag en één voor de avond, elk met een eigen code.</p>
            <div class="stapel stapel--klein" data-diensten>${(d.reserveren?.diensten || []).map(dienstRegel).join('')}</div>${fout('diensten')}
            <p><button class="knop knop--tekst knop--klein" type="button" data-dienst-erbij>+ Reserveerknop toevoegen</button></p></div></details>
        </fieldset>
        <fieldset class="blok">
          ${kop('Foto')}
          <div class="foto-keuze"><div class="foto-keuze__beeld" data-foto-beeld></div>
            <div class="stapel stapel--klein"><p data-foto-tekst class="klein"></p>
              <div class="knoppen"><button class="knop knop--rand knop--klein" type="button" data-foto-kies>Foto kiezen</button><button class="knop knop--tekst knop--klein" type="button" data-foto-weg>Geen foto</button></div></div></div>
          ${fout('foto')}
        </fieldset>`}
        <fieldset class="blok">
          ${kop('Goed om te weten', hulp('Een lijstje op de pagina, zoals Wanneer, Aanvang en Aanbetaling. Vul links het onderwerp in en rechts de uitleg.', 'Wat is dit?'))}
          <div class="stapel stapel--klein" data-feiten>${(d.feiten || []).map(feitRegel).join('')}</div>${fout('feiten')}
          <p><button class="knop knop--tekst knop--klein" type="button" data-feit-erbij>+ Regel toevoegen</button></p>
        </fieldset>
        <details class="blok" ${rij?.notitie ? 'open' : ''}>
          <summary>Meer opties <span>(meestal niet nodig)</span></summary>
          <label class="schakel"><input type="checkbox" name="uitgelicht" ${d.uitgelicht ? 'checked' : ''}> Groot op de homepage ${hulp('Eén arrangement staat groot op de homepage, met foto en reserveerknop. Zet je dit aan, dan maakt het vorige arrangement plaats.', 'Wat doet dit?')}</label>
          ${gondel ? `<div class="veld"><label for="wisselen">Al gereserveerd? ${optie}</label><textarea class="invoer" id="wisselen" name="wisselen" rows="4" aria-describedby="wisselen-uitleg">${esc((d.wisselen || []).join('\n'))}</textarea><p class="veld__uitleg" id="wisselen-uitleg">Elke alinea op een nieuwe regel.</p>${fout('wisselen')}</div>
          <div class="veld"><label for="verhaal">Tekst boven de foto’s ${optie}</label><textarea class="invoer" id="verhaal" name="verhaal" rows="4">${esc((d.verhaal || []).join('\n'))}</textarea>${fout('verhaal')}</div>`
    : `<div class="veld"><label for="ondertitel">Ondertitel voor Google ${optie}</label><input type="text" class="invoer" id="ondertitel" name="ondertitel" maxlength="${LIMIET_ARR.ondertitel + 10}" value="${esc(d.ondertitel || '')}">${fout('ondertitel')}</div>`}
          <div class="veld"><label for="notitie">Notitie voor het team ${hulp('Alleen het team ziet dit, nooit bezoekers.', 'Wie ziet de notitie?')}</label><textarea class="invoer invoer--kort" id="notitie" name="notitie" rows="2" maxlength="${LIMIET_ARR.notitie}">${esc(rij?.notitie || '')}</textarea></div>
        </details>
      </div>
      <aside class="voorbeeld" aria-label="Voorbeeld" tabindex="0">
        <p class="voorbeeld__kop">Zo staat het op de site</p>
        <div data-voorbeeld></div>
        ${gondel ? '<p class="klein">De foto’s en de video op de gondelpagina past de beheerder van de website aan.</p>' : ''}
      </aside>
      <div class="opslaanbalk">
        <label class="schakel"><input type="checkbox" name="opSite" ${rij ? (rij.op_site ? 'checked' : '') : 'checked'}> <span data-opsite-tekst></span> ${hulp('Aan: iedereen ziet het op de site (meestal binnen 10 minuten). Uit: het is een concept dat alleen het team ziet.', 'Wat doet Op de site?')}</label>
        <button class="knop knop--licht alleen-smal" type="button" data-voorbeeld-knop>Voorbeeld</button>
        <a class="knop knop--rand" href="${thuis}">Annuleren</a>
        <button class="knop" type="submit" data-opslaan></button>
      </div>
    </form>`;
  const form = $('[data-formulier]', vak);
  const menus = $('[data-menus]', vak);
  if (menus) menus.innerHTML = (d.menus || []).map((m, i) => menuBlok(m, (!rij || chef) && i === 0)).join('');

  // ---------- lezen
  const v = (n) => form.elements[n]?.value ?? '';
  const diensten = (el) => $$('[data-dienst]', el).map((r) => ({ label: $('[data-d="label"]', r).value, service: $('[data-d="service"]', r).value }));
  const lees = () => arrNaarOpslag({
    titel: v('titel'), ondertitel: v('ondertitel'), kort: v('kort'), tekst: v('tekst'), prijs: v('prijs'), tot: v('tot'),
    uitgelicht: form.elements.uitgelicht.checked, uitverkocht: Boolean(form.elements.uitverkocht?.checked),
    afbeelding: foto.afbeelding, afbeeldingInfo: foto.info || undefined,
    menus: menus ? $$('[data-menu]', menus).map((el) => { const k = el.dataset.menu; return { titel: v(`${k}-titel`), prijs: leesPrijs(v(`${k}-prijs`)), noot: v(`${k}-noot`), gangen: $$('[data-gang]', el).map((g) => [0, 1, 2].map((n) => $(`[data-g="${n}"]`, g).value)) }; }) : [],
    feiten: $$('[data-feit]', form).map((r) => [$('[data-f="k"]', r).value, $('[data-f="v"]', r).value]),
    reserveren: gondel ? d.reserveren : { guestplanService: v('guestplanService'), diensten: diensten($('[data-los-diensten]', form)) },
    ...(gondel ? {
      opties: $$('[data-optie]', form).map((el) => { const i = el.dataset.optie; return { id: d.opties[i].id, label: v(`optie-${i}-label`), titel: v(`optie-${i}-titel`), prijs: v(`optie-${i}-prijs`), kort: v(`optie-${i}-kort`), punten: v(`optie-${i}-punten`), diensten: diensten(el), uitverkocht: form.elements[`optie-${i}-uitverkocht`].checked, verborgen: !form.elements[`optie-${i}-aan`].checked }; }),
      plank: { tekst: v('plank-tekst'), uitleg: v('plank-uitleg'), prijs: v('plank-prijs') }, wisselen: v('wisselen'), verhaal: v('verhaal'),
    } : {}),
  });

  // ---------- voorbeeld en samenvattingen
  const bijwerken = () => {
    const nu = lees();
    const opSite = form.elements.opSite.checked;
    for (const t of $$('[data-teller]', form)) {
      const n = v(t.dataset.teller).trim().length;
      t.textContent = n ? `${n} / ${t.dataset.max}` : '';
      t.classList.toggle('is-te-lang', n > Number(t.dataset.max));
    }
    $$('[data-menu]', form).forEach((el) => {
      const k = el.dataset.menu;
      const p = leesPrijs(v(`${k}-prijs`));
      const n = $$('[data-gang]', el).filter((g) => $('[data-g="1"]', g).value.trim()).length;
      zetTekst($('[data-s-naam]', el), v(`${k}-titel`).trim() || 'Nieuw menu');
      zetTekst($('[data-s-prijs]', el), Number.isFinite(p) && p ? `€ ${prijsVeld(p)}` : 'Geen prijs');
      zetTekst($('[data-s-gangen]', el), `${n} ${n === 1 ? 'onderdeel' : 'onderdelen'}`);
      const gangen = $$('[data-gang]', el);
      gangen.forEach((g, i) => { $('[data-omhoog]', g).disabled = !i; $('[data-omlaag]', g).disabled = i === gangen.length - 1; });
    });
    $$('[data-optie]', form).forEach((el, i) => {
      const o = nu.opties[i];
      zetTekst($('[data-s-naam]', el), o.titel || 'Zonder naam');
      zetTekst($('[data-s-prijs]', el), o.prijs);
      zetTekst($('[data-s-stand]', el), o.verborgen ? 'Staat uit' : o.uitverkocht ? 'Uitverkocht' : 'Te boeken');
    });
    // Heeft het arrangement eigen reserveerknoppen, dan gebruikt de site alleen die codes
    if (!gondel) form.elements.guestplanService.closest('.veld').hidden = Boolean(nu.reserveren.diensten?.length);
    const src = gondel ? fotoVan('gondel-proost')?.src || '' : fotoSrc(foto.afbeelding, foto.info);
    if (!gondel) {
      $('[data-foto-beeld]', vak).style.backgroundImage = src ? `url("${src}")` : '';
      $('[data-foto-tekst]', vak).innerHTML = !foto.afbeelding ? 'Nog geen foto. In het overzicht staat dan alleen de titel.' : foto.afbeelding.startsWith('upload:') ? `Eigen foto: ${esc(foto.info?.alt || '')}` : esc(fotoVan(foto.afbeelding)?.alt || foto.afbeelding);
      $('[data-foto-weg]', vak).hidden = !foto.afbeelding;
    }
    zetTekst($('[data-opsite-tekst]', vak), opSite ? 'Op de site' : 'Op de site (uit: concept)');
    zetTekst($('[data-opslaan]', vak), opSite ? (wasOpSite ? 'Opslaan' : 'Opslaan en op de site zetten') : 'Opslaan als concept');
    const keuzes = (nu.opties || []).filter((o) => !o.verborgen);
    $('[data-voorbeeld]', vak).innerHTML = `<div class="vb${opSite ? '' : ' vb--concept'}">
      <div class="vb__foto"${src ? ` style="background-image:url(&quot;${esc(src)}&quot;)"` : ''}>${src ? '' : '<span>Geen foto</span>'}</div>
      <div class="vb__los">
        <p class="vb__titel">${esc(nu.titel) || '<span class="vb__leeg">Titel</span>'}</p>
        <p class="vb__tekst">${esc(nu.kort) || '<span class="vb__leeg">Korte tekst</span>'}</p>
        ${nu.prijs ? `<p class="vb__meta">${esc(nu.prijs)}</p>` : ''}
        ${nu.uitverkocht ? '<span class="label label--uit">Uitverkocht</span>' : ''}
        ${nu.tot ? `<p class="klein">${esc(periodeTekst(nu.tot))}</p>` : ''}
      </div>
    </div>
    ${keuzes.map((o) => `<div class="vb"><div class="vb__los"><p class="vb__titel">${esc(o.titel)}</p><p class="vb__meta">${esc(o.prijs)}</p><ul class="vb__punten">${o.punten.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>${o.uitverkocht ? '<span class="label label--uit">Uitverkocht</span>' : `<p class="knoppen">${o.diensten.map((x) => `<span class="knop knop--klein">${esc(x.label)}</span>`).join(' ')}</p>`}</div></div>`).join('')}
    ${opSite ? '' : '<p class="klein">Concept: bezoekers zien dit nog niet.</p>'}`;
  };
  form.addEventListener('input', bijwerken);
  form.addEventListener('change', bijwerken);
  form.addEventListener('click', (e) => {
    const t = (sel) => e.target.closest(sel);
    const erbij = (bak, html) => { bak.insertAdjacentHTML('beforeend', html); $('input', bak.lastElementChild).focus(); bijwerken(); };
    if (t('[data-weg]')) { const r = t('.regel'); const bak = r.parentElement; r.remove(); bijwerken(); $('button', bak.parentElement.lastElementChild)?.focus({ preventScroll: true }); }
    else if (t('[data-dienst-erbij]')) {
      const bak = $('[data-diensten]', t('.veld') || t('.stapel'));
      const code = !gondel && !bak.children.length && form.elements.guestplanService.value.trim();
      if (code) bak.insertAdjacentHTML('beforeend', dienstRegel({ service: code })); // de losse code wordt de eerste knop
      erbij(bak, dienstRegel());
      $$('[data-d="label"]', bak).find((el) => !el.value).focus();
    }
    else if (t('[data-feit-erbij]')) erbij($('[data-feiten]', form), feitRegel());
    else if (t('[data-gang-erbij]')) erbij($('[data-gangen]', t('[data-menu]')), gangRegel());
    else if (t('[data-menu-erbij]')) { menus.insertAdjacentHTML('beforeend', menuBlok({}, true)); $('input', menus.lastElementChild).focus(); bijwerken(); }
    else if (t('[data-menu-weg]')) { t('[data-menu]').remove(); bijwerken(); $('[data-menu-erbij]', form).focus({ preventScroll: true }); }
    else if (t('[data-omhoog]') || t('[data-omlaag]')) {
      const r = t('[data-gang]');
      const op = Boolean(t('[data-omhoog]'));
      if (op) r.previousElementSibling?.before(r); else r.nextElementSibling?.after(r);
      bijwerken();
      const knop = $(op ? '[data-omhoog]' : '[data-omlaag]', r);
      (knop.disabled ? $(op ? '[data-omlaag]' : '[data-omhoog]', r) : knop).focus();
    }
  });
  $('[data-foto-kies]', vak)?.addEventListener('click', async () => { const g = await kiesFoto(foto, v('titel')); if (g) { foto = g; toonFouten(form, {}); bijwerken(); } });
  $('[data-foto-weg]', vak)?.addEventListener('click', () => { foto = { afbeelding: '', info: null }; bijwerken(); });
  bijwerken();
  $('[data-voorbeeld-knop]', vak).addEventListener('click', () => {
    const w = venster(`<div class="venster__binnen"><h2 class="venster__titel">Voorbeeld</h2>${$('[data-voorbeeld]', vak).innerHTML}
      <div class="knoppen knoppen--eind"><button class="knop" type="button" data-sluit>Verder bewerken</button></div></div>`);
    $('[data-sluit]', w).addEventListener('click', () => w.close());
  });
  const balk = $('.opslaanbalk', vak);
  new ResizeObserver(() => form.style.setProperty('--balk-h', `${balk.offsetHeight}px`)).observe(balk);
  const momentopname = () => JSON.stringify([lees(), form.elements.opSite.checked, v('notitie'), $$('[data-menu]', form).map((el) => v(`${el.dataset.menu}-prijs`))]);
  let schoon = momentopname();
  staat.bewaker = () => vak.isConnected && momentopname() !== schoon;
  if (!rij) form.elements.titel.focus({ preventScroll: true });

  // ---------- opslaan
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = lees();
    const opSite = form.elements.opSite.checked;
    const notitie = v('notitie').trim() || null;
    // Lege menu's vallen bij het lezen weg: de fouten daarom koppelen aan de blokken die wel zijn ingevuld
    const blokken = $$('[data-menu]', form).filter((el) => { const k = el.dataset.menu; return v(`${k}-titel`).trim() || v(`${k}-prijs`).trim() || v(`${k}-noot`).trim() || $$('[data-g]', el).some((x) => x.value.trim()); });
    const { fouten, waarschuwingen } = controleerArr(data, { vandaag, gondel });
    const opScherm = Object.fromEntries(Object.entries(fouten).map(([k, t]) => [k.replace(/^menu-(\d+)-/, (_, i) => `${blokken[Number(i)].dataset.menu}-`), t]));
    toonFouten(form, opScherm);
    if (Object.keys(opScherm).length) {
      naarRood(form);
      melding('Nog niet opgeslagen: er klopt nog iets niet (zie rood).', { soort: 'fout', mist: true });
      return;
    }
    waarschuwingen.push(...restantenArr(data, { anderen: alle.filter((r) => r !== rij), bron, oud: rij?.data, sinds: rij?.aangemaakt_op, opSite, wasOpSite }));
    if (gondel && wasOpSite && !opSite) waarschuwingen.unshift('De gondelpagina verdwijnt van de site. Wie dan nog op een advertentie of een link in de nieuwsbrief klikt, komt op het overzicht van de arrangementen.');
    const vorige = data.uitgelicht && opSite ? alle.filter((r) => r.id !== rij?.id && r.data.uitgelicht) : [];
    const vorigeLoopt = vorige.filter((r) => r.op_site && (!r.data.tot || r.data.tot >= vandaag));
    if (vorigeLoopt.length) waarschuwingen.push(`Op de homepage staat nu ‘${vorigeLoopt[0].data.titel}’ groot. Dit arrangement komt daarvoor in de plaats.`);
    if (!(await evenChecken(waarschuwingen))) return;
    await bezig($('[data-opslaan]', vak), 'Opslaan…', async () => {
      try {
        let opgeslagen;
        if (rij) {
          const res = await itemOpslaan('arrangement', rij.id, data, opSite, notitie, rij.bijgewerkt_op);
          opgeslagen = res.rij;
          if (!opgeslagen && !res.conflict) {
            if (!(await bevestig({ titel: 'Intussen verwijderd', tekst: 'Iemand anders heeft dit arrangement net verwijderd. Wil je jouw versie opnieuw toevoegen?', ja: 'Opnieuw toevoegen' }))) return;
            opgeslagen = await itemToevoegen('arrangement', rij.id, data, opSite, notitie);
          } else if (!opgeslagen) {
            const h = res.conflict;
            if (!(await bevestig({ titel: 'Iemand anders was ook bezig', tekst: `${esc(h.bijgewerkt_naam || 'Iemand anders')} heeft dit arrangement ${esc(wanneer(h.bijgewerkt_op))} ook aangepast. Bewaar je jouw versie, dan verdwijnen die wijzigingen.`, ja: 'Mijn versie bewaren' }))) return;
            opgeslagen = (await itemOpslaan('arrangement', rij.id, data, opSite, notitie, null, { forceer: true })).rij;
          }
        } else {
          const jaar = data.tot || '';
          const nieuw = (ids) => itemToevoegen('arrangement', maakId(data.titel, jaar, [...ids, GONDEL_ID]), data, opSite, notitie);
          try { opgeslagen = await nieuw(alle.map((r) => r.id)); } catch (f) {
            if (f?.code !== '23505') throw f; // bestaat al (net door iemand anders aangemaakt): ander adres kiezen
            opgeslagen = await nieuw((await itemsLijst('arrangement')).map((r) => r.id));
          }
        }
        // Eén arrangement tegelijk groot op de homepage: het vorige maakt plaats (steeds uit de nieuwste versie)
        for (const r of vorige) {
          const nu = await haalItem('arrangement', r.id);
          if (!nu?.data.uitgelicht) continue;
          const { uitgelicht: _, ...rest } = nu.data;
          const res = await itemOpslaan('arrangement', r.id, rest, nu.op_site, nu.notitie, nu.bijgewerkt_op);
          if (res.rij?.op_site) naarDeSite(`arrangement/${r.id}`, res.rij.bijgewerkt_op, nu.data.titel);
        }
        if (opSite || wasOpSite) naarDeSite(`arrangement/${opgeslagen.id}`, opSite ? opgeslagen.bijgewerkt_op : null, data.titel);
        schoon = momentopname();
        staat.bewaker = null;
        melding(opSite ? `Opgeslagen. ‘${data.titel}’ staat binnen ongeveer 10 minuten ${wasOpSite ? 'bijgewerkt ' : ''}op de site.`
          : wasOpSite ? `Opgeslagen als concept. ‘${data.titel}’ verdwijnt binnen ongeveer 10 minuten van de site.` : `Opgeslagen als concept. Alleen het team ziet ‘${data.titel}’.`);
        terugNaar(thuis);
      } catch (f) { console.error(f); melding(foutTekst(f), { soort: 'fout' }); }
    });
  });
}
