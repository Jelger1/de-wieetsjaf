// Agenda in het beheer: de lijst (op de site / concepten / voorbij) en het formulier met voorbeeld, fotokeuze en uitleg.
import { config, agendaLijst, agendaToevoegen, agendaOpslaan, agendaVerwijderen, fotoUploaden, uploadUrl, naarDeSite, onderweg, foutTekst } from './api.js';
import { esc, $, $$, hulp, melding, bevestig, venster, datumKort, wanneer, vandaagIso, bezig, toonFouten } from './ui.js';
import { LIMIET, maakDatumTekst, maakId, nieuwItem, naarFormulier, naarOpslag, splitsNotitie, controleer, isDatum } from '../lib/agenda-regels.js';
import { staat } from './staat.js';

const eindVan = (rij) => String(rij.data?.eind || rij.data?.start || '').slice(0, 10);
const opSiteUrl = (id) => `${config.basis}/agenda/${encodeURIComponent(id)}/`;
const fotoVan = (sleutel) => config.fotos.find((f) => f.sleutel === sleutel);
function fotoSrc(afbeelding, info) {
  if (!afbeelding) return '';
  if (afbeelding.startsWith('upload:')) return info ? uploadUrl(afbeelding.slice(7), info) : '';
  return fotoVan(afbeelding)?.src || '';
}
const datumBlok = (iso) => {
  if (!isDatum(String(iso || '').slice(0, 10))) return '<div class="datum datum--leeg" aria-hidden="true"><span class="datum__dag">?</span></div>';
  const k = datumKort(iso);
  return `<div class="datum" aria-hidden="true"><span class="datum__wd">${k.weekdag}</span><span class="datum__dag">${k.dag}</span><span class="datum__maand">${k.maand}</span></div>`;
};

// -------------------------------------------------------------------------------------------------- lijst
export async function agendaLijstScherm(vak) {
  const rijen = await agendaLijst();
  const teken = () => {
    const vandaag = vandaagIso();
    const opDatum = (a, b) => String(a.data.start).localeCompare(String(b.data.start));
    const komend = rijen.filter((r) => eindVan(r) >= vandaag).sort(opDatum);
    const online = komend.filter((r) => r.op_site);
    const concepten = komend.filter((r) => !r.op_site);
    const voorbij = rijen.filter((r) => eindVan(r) < vandaag).sort((a, b) => opDatum(b, a));
    const bezigNaarSite = new Set(onderweg().map((o) => o.sleutel));
    const lijst = (items, isVoorbij = false) => `<ul class="lijst">${items.map((r) => item(r, isVoorbij, bezigNaarSite.has(`agenda/${r.id}`))).join('')}</ul>`;
    vak.innerHTML = `<div class="paginatitel">
        <h1>Agenda</h1>
        <a class="knop" href="#/agenda/nieuw"><span aria-hidden="true">+</span> Nieuw evenement</a>
        <p>Wat hier <strong>op de site</strong> staat, zien bezoekers op de agenda en de homepage. Voorbije evenementen verdwijnen vanzelf van de site.</p>
      </div>
      <p class="info"><span aria-hidden="true">ℹ</span><span><strong>Beermonday</strong> (elke eerste maandag) staat er vanzelf in en zie je hier niet. ${hulp('Moet een Beermonday vervallen of verschuiven? Vraag het de beheerder van de website (zie Hulp).', 'Waarom staat Beermonday er niet tussen?')}</span></p>
      <section aria-labelledby="online-titel" class="stapel">
        <h2 id="online-titel" class="sectiekop">Op de site <span class="teller">${online.length}</span></h2>
        ${online.length ? lijst(online) : `<div class="leeg kaart"><p>Er staat nu niets in de agenda op de site.</p><a class="knop" href="#/agenda/nieuw">Eerste evenement toevoegen</a></div>`}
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
    if (!knop) return;
    const r = rijen.find((x) => x.id === knop.dataset.verwijder);
    if (!r) return;
    const ok = await bevestig({
      titel: 'Evenement verwijderen?',
      tekst: `‘${esc(r.data.titel)}’ verdwijnt uit de agenda${r.op_site ? ' en binnen ongeveer 10 minuten ook van de site' : ''}. Per ongeluk? Je kunt het meteen ongedaan maken, of later terugzetten via het Overzicht.`,
      ja: 'Verwijderen', gevaar: true,
    });
    if (!ok) return;
    try {
      await agendaVerwijderen(r.id);
    } catch (fout) { melding(foutTekst(fout), { soort: 'fout' }); return; }
    if (r.op_site) naarDeSite(`agenda/${r.id}`, null, r.data.titel);
    rijen.splice(rijen.indexOf(r), 1);
    teken();
    melding(`‘${r.data.titel}’ is verwijderd.`, {
      actie: {
        tekst: 'Ongedaan maken',
        doe: async () => {
          try {
            const terug = await agendaToevoegen(r.id, r.data, r.op_site, r.notitie);
            if (r.op_site) naarDeSite(`agenda/${r.id}`, terug.bijgewerkt_op, r.data.titel);
            rijen.push(terug);
            if (vak.isConnected) teken();
            melding(`‘${r.data.titel}’ staat er weer.`);
          } catch (fout) { melding(foutTekst(fout), { soort: 'fout' }); }
        },
      },
    });
  };
}

function item(r, isVoorbij, bezigNaarSite) {
  const d = r.data;
  const id = encodeURIComponent(r.id);
  const labels = [
    r.op_site ? (bezigNaarSite ? '<span class="label label--bezig">Onderweg naar de site</span>' : '<span class="label label--site">Op de site</span>') : '<span class="label label--concept">Concept</span>',
    d.uitverkocht ? '<span class="label label--uit">Uitverkocht</span>' : '',
    d.reeks === 'high-wine' ? '<span class="label">High Wine</span>' : '',
  ].join('');
  return `<li class="item${r.op_site ? '' : ' item--concept'}${isVoorbij ? ' item--voorbij' : ''}">
    ${datumBlok(d.start)}
    <div class="item__tekst">
      <a class="item__titel" href="#/agenda/${id}">${esc(d.titel)}</a>
      <p class="item__meta">${esc(d.datumTekst || '')}${d.prijs ? ` · ${esc(d.prijs)}` : ''}</p>
      <div class="labels">${labels}</div>
      <p class="item__meta item__wie">Aangepast ${esc(wanneer(r.bijgewerkt_op))}${r.bijgewerkt_naam ? ` door ${esc(r.bijgewerkt_naam)}` : ''}</p>
    </div>
    <div class="item__acties">
      <a class="knop knop--klein" href="#/agenda/${id}">${isVoorbij ? 'Bekijken' : 'Bewerken'}</a>
      <a class="knop knop--klein knop--licht" href="#/agenda/nieuw?kopie=${id}" title="Nieuw evenement met dezelfde tekst, prijs en foto">Kopiëren</a>
      ${r.op_site && !isVoorbij && !bezigNaarSite ? `<a class="knop knop--klein knop--licht" href="${esc(opSiteUrl(r.id))}" target="_blank" rel="noopener">Bekijk op de site <span aria-hidden="true">↗</span></a>` : ''}
      <button class="knop knop--klein knop--tekst" type="button" data-verwijder="${esc(r.id)}">Verwijderen</button>
    </div>
  </li>`;
}

// ---------------------------------------------------------------------------------------------- formulier
const teller = (naam, max) => `<span class="veld__teller" data-teller="${naam}" data-max="${max}" aria-live="off"></span>`;
const fout = (naam) => `<p class="veld__fout" data-fout-voor="${naam}" hidden></p>`;

export async function agendaFormulier(vak, id, params) {
  const alle = await agendaLijst();
  let rij = id ? alle.find((r) => r.id === id) : null;
  if (id && !rij) {
    vak.innerHTML = `<div class="paginatitel"><h1>Niet gevonden</h1><p>Dit evenement bestaat niet (meer). Misschien heeft iemand het net verwijderd; op het <a href="#/">Overzicht</a> kun je het terugzetten.</p></div>
      <p><a class="knop knop--rand" href="#/agenda">Terug naar de agenda</a></p>`;
    return;
  }
  const bron = !id && params.get('kopie') ? alle.find((r) => r.id === params.get('kopie')) : null;
  let f;
  if (rij) f = naarFormulier({ ...rij.data, _notitie: rij.notitie || '' });
  else if (bron) {
    f = { ...naarFormulier(bron.data), datum: '', tijd: '', einddatum: '', eindtijd: '', uitverkocht: false, _notitie: bron.notitie || '' };
    delete f.datumTekst;
    if (f.reserveren?.diensten) f.reserveren.diensten = f.reserveren.diensten.map((d) => ({ ...d, uitverkocht: false }));
  } else f = nieuwItem();
  let opSite = rij ? rij.op_site : true;
  let foto = { afbeelding: f.afbeelding || '', info: f.afbeeldingInfo || null };
  const wasOpSite = Boolean(rij?.op_site);
  const voorbij = rij && eindVan(rij) < vandaagIso();

  // De paginatitel staat in de linkerkolom: zo begint het voorbeeld rechts bovenaan en past het helemaal in beeld
  vak.innerHTML = `<form class="formulier" novalidate data-formulier>
      <div class="formulier__velden">
        <div class="paginatitel">
          <p class="terug"><a href="#/agenda">← Agenda</a></p>
          <h1>${rij ? esc(rij.data.titel) : bron ? 'Kopie van een evenement' : 'Nieuw evenement'}</h1>
          ${rij ? `<p>Aangepast ${esc(wanneer(rij.bijgewerkt_op))}${rij.bijgewerkt_naam ? ` door ${esc(rij.bijgewerkt_naam)}` : ''}${rij.op_site && !voorbij ? ` · <a href="${esc(opSiteUrl(rij.id))}" target="_blank" rel="noopener">Bekijk op de site ↗</a>` : ''}</p>` : ''}
          ${bron ? '<p>Alles van het oude evenement staat er al in. Kies een nieuwe datum en kijk of de tekst nog klopt.</p>' : ''}
          ${voorbij ? '<p class="melding">Dit evenement is voorbij en staat niet meer op de site. Wil je het nog een keer doen? Gebruik dan <strong>Kopiëren</strong> in de agenda.</p>' : ''}
        </div>
        <fieldset class="blok">
          <legend><span class="blok__nummer" aria-hidden="true">1</span> Wat is het?</legend>
          <div class="veld">
            <label for="titel">Titel</label>
            <input type="text" class="invoer" id="titel" name="titel" maxlength="${LIMIET.titel + 20}" required placeholder="Bijvoorbeeld: Wine in Bloom" value="${esc(f.titel)}">
            ${teller('titel', LIMIET.titel)}${fout('titel')}
          </div>
          <div class="veld">
            <label for="kort">Korte tekst ${hulp('Eén of twee zinnen: wat is het en waarom kom je? Dit staat in het overzicht van de agenda, op de homepage en bij het delen via WhatsApp of Facebook.', 'Waar staat de korte tekst?')}</label>
            <textarea class="invoer invoer--kort" id="kort" name="kort" rows="2" required placeholder="Bijvoorbeeld: Zes wijnen met zes kleine gerechtjes, op een zaterdagavond in de lente.">${esc(f.kort)}</textarea>
            ${teller('kort', LIMIET.kortAdvies)}${fout('kort')}
          </div>
          <div class="veld">
            <label for="omschrijving">Uitgebreide tekst <span class="veld__optie">(mag leeg)</span> ${hulp('Staat op de eigen pagina van het evenement. Vertel wat mensen kunnen verwachten. Een lege regel begint een nieuwe alinea. Leeg gelaten? Dan staat daar de korte tekst.', 'Waar staat de uitgebreide tekst?')}</label>
            <textarea class="invoer" id="omschrijving" name="omschrijving" rows="6">${esc(f.omschrijving === f.kort ? '' : f.omschrijving)}</textarea>
            ${teller('omschrijving', LIMIET.omschrijving)}${fout('omschrijving')}
          </div>
        </fieldset>

        <fieldset class="blok">
          <legend><span class="blok__nummer" aria-hidden="true">2</span> Wanneer?</legend>
          <div class="rij rij--2">
            <div class="veld"><label for="datum">Datum</label><input class="invoer" type="date" id="datum" name="datum" required value="${esc(f.datum)}">${fout('datum')}</div>
            <div class="veld"><label for="tijd">Begintijd <span class="veld__optie">(mag leeg)</span></label><input class="invoer" type="time" id="tijd" name="tijd" value="${esc(f.tijd)}">${fout('tijd')}</div>
          </div>
          <label class="schakel schakel--klein"><input type="checkbox" name="meerdaags" ${f.einddatum ? 'checked' : ''}> Duurt meer dan één dag</label>
          <div class="rij rij--2" data-meerdaags ${f.einddatum ? '' : 'hidden'}>
            <div class="veld"><label for="einddatum">Laatste dag</label><input class="invoer" type="date" id="einddatum" name="einddatum" value="${esc(f.einddatum)}">${fout('einddatum')}</div>
          </div>
          <div class="datumregel">
            <p><span class="klein">Op de site staat:</span> <strong data-datumregel></strong>
              <button class="knop knop--tekst" type="button" data-datum-zelf>${f.datumTekst ? 'Automatisch maken' : 'Zelf aanpassen'}</button></p>
            <div class="veld" data-datum-eigen ${f.datumTekst ? '' : 'hidden'}>
              <label for="datumTekst">Eigen tekst voor de datum ${hulp('Handig als het niet in één regel past, bijvoorbeeld: ‘Donderdag 26 t/m zaterdag 28 november, aanvang tussen 16.00 en 17.30 uur’. De datum en begintijd hierboven blijven nodig voor de volgorde en voor Google.', 'Wanneer pas ik de datum zelf aan?')}</label>
              <input type="text" class="invoer" id="datumTekst" name="datumTekst" maxlength="140" value="${esc(f.datumTekst || '')}">
            </div>
          </div>
        </fieldset>

        <fieldset class="blok">
          <legend><span class="blok__nummer" aria-hidden="true">3</span> Prijs en reserveren</legend>
          <div class="veld">
            <label for="prijs">Prijs <span class="veld__optie">(mag leeg)</span> ${hulp('Schrijf het zoals gasten het moeten lezen, bijvoorbeeld ‘€ 49,50 p.p.’ of ‘€ 40,50 p.p. (3 gangen)’. Is het gratis? Schrijf dan ‘Gratis’.', 'Hoe schrijf ik de prijs?')}</label>
            <input type="text" class="invoer" id="prijs" name="prijs" maxlength="${LIMIET.prijs + 10}" placeholder="€ 49,50 p.p." value="${esc(f.prijs || '')}">
            ${fout('prijs')}
          </div>
          <div class="veld">
            <span class="veld__label" id="reserveren-label">Reserveren</span>
            <div class="keuzes" role="radiogroup" aria-labelledby="reserveren-label">
              <label class="keuze"><input type="radio" name="verplicht" value="ja" ${f.reserveren?.verplicht !== false ? 'checked' : ''}><span><strong>Reserveren is verplicht</strong>Er komt een reserveerknop bij (Guestplan).</span></label>
              <label class="keuze"><input type="radio" name="verplicht" value="nee" ${f.reserveren?.verplicht === false ? 'checked' : ''}><span><strong>Gewoon binnenlopen</strong>Geen reserveerknop.</span></label>
            </div>
          </div>
          <div class="veld" data-guestplan>
            <label for="guestplanService">Guestplan-code <span class="veld__optie">(mag leeg)</span> ${hulp('Elk evenement heeft in Guestplan een eigen ‘service’. In de reserveerlink van die service staat de code achter <code>service=</code>, bijvoorbeeld <code>EqvgKbP</code>. Leeg gelaten? Dan opent de knop het gewone reserveerscherm.', 'Waar vind ik de Guestplan-code?')}</label>
            <input type="text" class="invoer invoer--code" id="guestplanService" name="guestplanService" maxlength="12" autocomplete="off" spellcheck="false" placeholder="EqvgKbP" value="${esc(f.reserveren?.guestplanService || '')}">
            ${fout('guestplanService')}
          </div>
          <label class="schakel"><input type="checkbox" name="uitverkocht" ${f.uitverkocht ? 'checked' : ''}> Uitverkocht ${hulp('Zet dit aan als alle plaatsen weg zijn. Dan staat er ‘Uitverkocht’ in plaats van de reserveerknop.', 'Wat doet uitverkocht?')}</label>
        </fieldset>

        <fieldset class="blok">
          <legend><span class="blok__nummer" aria-hidden="true">4</span> Foto</legend>
          <div class="foto-keuze">
            <div class="foto-keuze__beeld" data-foto-beeld></div>
            <div class="stapel stapel--klein">
              <p data-foto-tekst class="klein"></p>
              <div class="knoppen">
                <button class="knop knop--rand knop--klein" type="button" data-foto-kies>Foto kiezen</button>
                <button class="knop knop--tekst knop--klein" type="button" data-foto-weg>Geen foto</button>
              </div>
            </div>
          </div>
          ${fout('afbeeldingAlt')}
        </fieldset>

        <details class="blok" ${f.reeks || f.link || f.feiten?.length || f.reserveren?.diensten?.length || f._notitie || f.ondertitel ? 'open' : ''}>
          <summary>Meer opties <span>(meestal niet nodig)</span></summary>
          <div class="veld">
            <label for="_notitie">Notitie voor het team ${hulp('Alleen het team ziet dit, nooit bezoekers. Bijvoorbeeld: ‘Prijs nog checken bij Rai’.', 'Wie ziet de notitie?')}</label>
            <textarea class="invoer" id="_notitie" name="_notitie" rows="2">${esc(f._notitie || '')}</textarea>
            ${fout('_notitie')}
          </div>
          <label class="schakel"><input type="checkbox" name="reeks" ${f.reeks === 'high-wine' ? 'checked' : ''}> Dit is een High Wine ${hulp('Dan staat het evenement ook groot op de High Wine-pagina en op de homepage.', 'Wat doet High Wine?')}</label>
          <div class="veld">
            <label for="link">Extra knop naar een pagina <span class="veld__optie">(mag leeg)</span> ${hulp('Bijvoorbeeld naar het menu: <code>/arrangementen/kerstmenu-2026/</code>. Begin met / voor een pagina op deze site, of met https:// voor een andere site. De knop heet ‘Bekijk het menu’.', 'Wat is de extra knop?')}</label>
            <input type="text" class="invoer" id="link" name="link" placeholder="/arrangementen/…" value="${esc(f.link || '')}">
            ${fout('link')}
          </div>
          <div class="veld">
            <span class="veld__label">Meerdere reserveerknoppen ${hulp('Voor als er meerdere avonden of tijden zijn, elk met een eigen Guestplan-service. Bijvoorbeeld: ‘Reserveer zaterdag’ en ‘Reserveer zondag’. Meestal niet nodig.', 'Wanneer meerdere knoppen?')}</span>
            <div class="stapel stapel--klein" data-diensten></div>
            ${fout('diensten')}
            <p><button class="knop knop--tekst knop--klein" type="button" data-dienst-erbij>+ Reserveerknop toevoegen</button></p>
          </div>
          <div class="veld">
            <span class="veld__label">Eigen ‘in het kort’-lijstje ${hulp('Op de pagina van het evenement staat een lijstje met Wanneer, Prijs en Reserveren. Wil je dat zelf invullen (bijvoorbeeld ‘Wijnen: 6’)? Voeg dan hier regels toe. Leeg = automatisch.', 'Wat is het lijstje?')}</span>
            <div class="stapel stapel--klein" data-feiten></div>
            ${fout('feiten')}
            <p><button class="knop knop--tekst knop--klein" type="button" data-feit-erbij>+ Regel toevoegen</button></p>
          </div>
          <div class="veld">
            <label for="ondertitel">Ondertitel <span class="veld__optie">(mag leeg)</span></label>
            <input type="text" class="invoer" id="ondertitel" name="ondertitel" maxlength="${LIMIET.ondertitel}" value="${esc(f.ondertitel || '')}">
            ${fout('ondertitel')}
          </div>
        </details>
        <div class="waarschuwingen" data-waarschuwingen aria-live="polite"></div>
      </div>

      <aside class="voorbeeld" aria-label="Voorbeeld">
        <p class="voorbeeld__kop">Zo ziet het eruit in de agenda</p>
        <div data-voorbeeld></div>
      </aside>

      <div class="opslaanbalk">
        <label class="schakel"><input type="checkbox" name="opSite" ${opSite ? 'checked' : ''}> <span data-opsite-tekst></span> ${hulp('Aan: iedereen ziet het op de site (meestal binnen 10 minuten). Uit: het is een concept dat alleen het team ziet.', 'Wat doet Op de site?')}</label>
        <button class="knop knop--licht alleen-smal" type="button" data-voorbeeld-knop>Voorbeeld</button>
        <a class="knop knop--rand" href="#/agenda">Annuleren</a>
        <button class="knop" type="submit" data-opslaan></button>
      </div>
    </form>`;

  const form = $('[data-formulier]', vak);
  const dienstenBak = $('[data-diensten]', vak);
  const feitenBak = $('[data-feiten]', vak);

  // ---------- herhaalbare regels: reserveerknoppen en feiten
  const dienstRegel = (d = {}) => `<div class="regel" data-dienst>
      <input type="text" class="invoer" aria-label="Tekst op de knop" placeholder="Reserveer zaterdag" maxlength="40" data-d="label" value="${esc(d.label || '')}">
      <input type="text" class="invoer invoer--code" aria-label="Guestplan-code" placeholder="Code" maxlength="12" data-d="service" spellcheck="false" value="${esc(d.service || '')}">
      <label class="schakel schakel--klein"><input type="checkbox" data-d="uitverkocht" ${d.uitverkocht ? 'checked' : ''}> Uitverkocht</label>
      <button class="knop knop--tekst knop--klein" type="button" data-weg aria-label="Deze reserveerknop weghalen">Weg</button>
    </div>`;
  const feitRegel = ([k, v] = ['', '']) => `<div class="regel" data-feit>
      <input type="text" class="invoer" aria-label="Naam, bijvoorbeeld Wijnen" placeholder="Wijnen" maxlength="40" data-f="k" value="${esc(k)}">
      <input type="text" class="invoer" aria-label="Waarde, bijvoorbeeld 6 glazen" placeholder="6 glazen" maxlength="120" data-f="v" value="${esc(v)}">
      <button class="knop knop--tekst knop--klein" type="button" data-weg aria-label="Deze regel weghalen">Weg</button>
    </div>`;
  dienstenBak.innerHTML = (f.reserveren?.diensten || []).map(dienstRegel).join('');
  feitenBak.innerHTML = (f.feiten || []).map(feitRegel).join('');
  $('[data-dienst-erbij]', vak).addEventListener('click', () => { dienstenBak.insertAdjacentHTML('beforeend', dienstRegel()); $$('[data-dienst]', dienstenBak).at(-1).querySelector('input').focus(); bijwerken(); });
  $('[data-feit-erbij]', vak).addEventListener('click', () => { feitenBak.insertAdjacentHTML('beforeend', feitRegel()); $$('[data-feit]', feitenBak).at(-1).querySelector('input').focus(); bijwerken(); });
  form.addEventListener('click', (e) => { const w = e.target.closest('[data-weg]'); if (w) { w.closest('.regel').remove(); bijwerken(); } });

  // ---------- formulier lezen
  const lees = () => {
    const v = (n) => form.elements[n]?.value ?? '';
    const meerdaags = form.elements.meerdaags.checked;
    const eigenDatum = !$('[data-datum-eigen]', vak).hidden;
    return {
      titel: v('titel'), ondertitel: v('ondertitel'), kort: v('kort'), omschrijving: v('omschrijving'),
      datum: v('datum'), tijd: v('tijd'), einddatum: meerdaags ? v('einddatum') : '', eindtijd: f.eindtijd || '',
      datumTekst: eigenDatum ? v('datumTekst') : '',
      prijs: v('prijs'),
      reserveren: {
        verplicht: form.querySelector('[name="verplicht"]:checked')?.value !== 'nee',
        via: 'guestplan',
        guestplanService: v('guestplanService').trim(),
        diensten: $$('[data-dienst]', dienstenBak).map((r) => ({ label: $('[data-d="label"]', r).value, service: $('[data-d="service"]', r).value.trim(), uitverkocht: $('[data-d="uitverkocht"]', r).checked }))
          .filter((d) => d.label.trim() || d.service),
      },
      uitverkocht: form.elements.uitverkocht.checked,
      afbeelding: foto.afbeelding ? (foto.afbeelding.startsWith('upload:') ? foto.afbeelding : foto.afbeelding) : '',
      afbeeldingInfo: foto.afbeelding.startsWith('upload:') ? foto.info : undefined,
      reeks: form.elements.reeks.checked ? 'high-wine' : '',
      link: v('link').trim(),
      feiten: $$('[data-feit]', feitenBak).map((r) => [$('[data-f="k"]', r).value, $('[data-f="v"]', r).value]),
      _notitie: v('_notitie'),
    };
  };

  // ---------- voorbeeld, tellers, datumregel en knoppen bijwerken
  const bijwerken = () => {
    const nu = lees();
    const o = naarOpslag(nu);
    const automatisch = maakDatumTekst({ datum: nu.datum, tijd: nu.tijd, einddatum: nu.einddatum });
    $('[data-datumregel]', vak).textContent = (nu.datumTekst.trim() || automatisch) || 'kies eerst een datum';
    $('[data-meerdaags]', vak).hidden = !form.elements.meerdaags.checked;
    $('[data-guestplan]', vak).hidden = !o.reserveren.verplicht;
    for (const t of $$('[data-teller]', vak)) {
      const n = (form.elements[t.dataset.teller]?.value || '').trim().length;
      const max = Number(t.dataset.max);
      t.textContent = n ? `${n} / ${max}` : '';
      t.classList.toggle('is-te-lang', n > max);
    }
    // foto
    const src = fotoSrc(foto.afbeelding, foto.info);
    $('[data-foto-beeld]', vak).style.backgroundImage = src ? `url("${src}")` : '';
    $('[data-foto-tekst]', vak).innerHTML = !foto.afbeelding
      ? 'Nog geen foto. Een foto maakt het evenement veel aantrekkelijker.'
      : foto.afbeelding.startsWith('upload:') ? `Eigen foto: ${esc(foto.info?.alt || '')}` : esc(fotoVan(foto.afbeelding)?.alt || foto.afbeelding);
    $('[data-foto-weg]', vak).hidden = !foto.afbeelding;
    // op de site / opslaan
    opSite = form.elements.opSite.checked;
    $('[data-opsite-tekst]', vak).textContent = opSite ? 'Op de site' : 'Op de site (uit: concept)';
    $('[data-opslaan]', vak).textContent = opSite ? (wasOpSite ? 'Opslaan' : 'Opslaan en op de site zetten') : 'Opslaan als concept';
    // voorbeeld
    const uitverkocht = o.uitverkocht || (o.reserveren.diensten?.length && o.reserveren.diensten.every((d) => d.uitverkocht));
    const knoppen = uitverkocht ? '<span class="label label--uit">Uitverkocht</span>'
      : o.reserveren.verplicht ? (o.reserveren.diensten?.length ? o.reserveren.diensten : [{ label: 'Reserveer' }]).map((d) => `<span class="knop knop--klein">${esc(d.label)}</span>`).join(' ') : '';
    $('[data-voorbeeld]', vak).innerHTML = `<div class="vb${opSite ? '' : ' vb--concept'}">
      <div class="vb__foto"${src ? ` style="background-image:url(&quot;${esc(src)}&quot;)"` : ''}>${src ? '' : '<span>Geen foto</span>'}</div>
      <div class="vb__rij">
        ${datumBlok(o.start)}
        <div>
          <p class="vb__titel">${esc(o.titel) || '<span class="vb__leeg">Titel</span>'}</p>
          <p class="vb__meta">${esc(o.datumTekst) || 'Datum'}${o.prijs ? ` · ${esc(o.prijs)}` : ''}</p>
          <p class="vb__tekst">${esc(o.kort) || '<span class="vb__leeg">Korte tekst</span>'}</p>
          ${knoppen ? `<p class="knoppen">${knoppen}</p>` : ''}
        </div>
      </div>
    </div>
    ${opSite ? '' : '<p class="klein">Concept: bezoekers zien dit nog niet.</p>'}`;
    passend(); // hieronder: foto lager als het voorbeeld anders niet in beeld past
  };

  // datum zelf aanpassen
  $('[data-datum-zelf]', vak).addEventListener('click', (e) => {
    const eigen = $('[data-datum-eigen]', vak);
    eigen.hidden = !eigen.hidden;
    if (!eigen.hidden) {
      const veld = form.elements.datumTekst;
      if (!veld.value.trim()) veld.value = $('[data-datumregel]', vak).textContent === 'kies eerst een datum' ? '' : $('[data-datumregel]', vak).textContent;
      veld.focus();
    } else form.elements.datumTekst.value = '';
    e.currentTarget.textContent = eigen.hidden ? 'Zelf aanpassen' : 'Automatisch maken';
    bijwerken();
  });

  // foto kiezen
  $('[data-foto-kies]', vak).addEventListener('click', async () => {
    const gekozen = await kiesFoto(foto, lees().titel);
    if (gekozen) { foto = gekozen; toonFouten(form, {}); bijwerken(); }
  });
  $('[data-foto-weg]', vak).addEventListener('click', () => { foto = { afbeelding: '', info: null }; bijwerken(); });

  // Voorbeeld altijd helemaal in beeld (brede schermen). De css houdt het tussen de kop en de opslaanbalk; is er te weinig
  // hoogte, dan wordt hier eerst de foto lager (niet lager dan 72 px). Past het dan nog niet, dan scrolt alleen het voorbeeld.
  const balk = $('.opslaanbalk', vak);
  const voorbeeld = $('.voorbeeld', vak);
  const passend = () => {
    const fotoVak = $('.vb__foto', voorbeeld);
    if (!fotoVak) return;
    fotoVak.style.height = ''; fotoVak.style.aspectRatio = '';
    if (getComputedStyle(voorbeeld).position !== 'sticky') return; // smal scherm: het voorbeeld staat onderaan
    const teVeel = voorbeeld.scrollHeight - voorbeeld.clientHeight;
    if (teVeel > 0) {
      const hoogte = Math.max(72, fotoVak.offsetHeight - teVeel); // eerst meten, dan pas de verhouding loslaten
      fotoVak.style.aspectRatio = 'auto';
      fotoVak.style.height = `${hoogte}px`;
    }
  };
  new ResizeObserver(() => { form.style.setProperty('--balk-h', `${balk.offsetHeight}px`); passend(); }).observe(balk);
  const bijVenster = () => (vak.isConnected ? passend() : removeEventListener('resize', bijVenster));
  addEventListener('resize', bijVenster);

  form.addEventListener('input', bijwerken);
  form.addEventListener('change', bijwerken);
  bijwerken();

  // Op een telefoon staat het voorbeeld helemaal onderaan: met deze knop zie je het meteen
  $('[data-voorbeeld-knop]', vak).addEventListener('click', () => {
    const d = venster(`<div class="venster__binnen">
      <h2 class="venster__titel">Voorbeeld</h2>
      <p class="klein">Zo ziet het eruit in de agenda.</p>
      ${$('[data-voorbeeld]', vak).innerHTML}
      <div class="knoppen knoppen--eind"><button class="knop" type="button" data-sluit>Verder bewerken</button></div>
    </div>`);
    $('[data-sluit]', d).addEventListener('click', () => d.close());
  });

  // ---------- niet-opgeslagen wijzigingen
  const momentopname = () => JSON.stringify([lees(), opSite]);
  let schoon = momentopname();
  staat.bewaker = () => vak.isConnected && momentopname() !== schoon;
  if (!rij) form.elements.titel.focus({ preventScroll: true });

  // ---------- opslaan
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const knop = $('[data-opslaan]', vak);
    const nu = lees();
    const { fouten, waarschuwingen } = controleer(nu, { vandaag: vandaagIso() });
    const eerste = toonFouten(form, fouten);
    $('[data-waarschuwingen]', vak).innerHTML = '';
    if (Object.keys(fouten).length) {
      (eerste || $('[data-fout-voor]:not([hidden])', vak))?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      eerste?.focus({ preventScroll: true });
      melding(Object.keys(fouten).length === 1 ? 'Nog niet opgeslagen: er mist nog één ding (zie rood).' : `Nog niet opgeslagen: er missen nog ${Object.keys(fouten).length} dingen (zie rood).`, { soort: 'fout' });
      return;
    }
    if (waarschuwingen.length && !(await bevestig({ titel: 'Even checken', tekst: waarschuwingen.map((w) => esc(w)).join('<br><br>'), ja: 'Toch opslaan', nee: 'Nog aanpassen' }))) return;
    const { data, notitie } = splitsNotitie(naarOpslag(nu));
    await bezig(knop, 'Opslaan…', async () => {
      try {
        let opgeslagen;
        if (rij) {
          const res = await agendaOpslaan(rij.id, data, opSite, notitie, rij.bijgewerkt_op);
          if (res.rij) opgeslagen = res.rij;
          else if (!res.conflict) {
            if (!(await bevestig({ titel: 'Intussen verwijderd', tekst: 'Iemand anders heeft dit evenement net verwijderd. Wil je jouw versie opnieuw toevoegen?', ja: 'Opnieuw toevoegen' }))) return;
            opgeslagen = await agendaToevoegen(rij.id, data, opSite, notitie);
          } else {
            const h = res.conflict;
            const keuze = await bevestig({
              titel: 'Iemand anders was ook bezig',
              tekst: `${esc(h.bijgewerkt_naam || 'Iemand anders')} heeft dit evenement ${esc(wanneer(h.bijgewerkt_op))} ook aangepast. Bewaar je jouw versie, dan verdwijnen die wijzigingen.`,
              ja: 'Mijn versie bewaren', nee: 'Annuleren',
            });
            if (!keuze) return;
            opgeslagen = (await agendaOpslaan(rij.id, data, opSite, notitie, null, { forceer: true })).rij;
          }
        } else {
          const ids = alle.map((r) => r.id);
          try {
            opgeslagen = await agendaToevoegen(maakId(data.titel, nu.datum, ids), data, opSite, notitie);
          } catch (fout) {
            if (fout?.code !== '23505') throw fout; // bestaat al (net door iemand anders aangemaakt): ander adres kiezen
            const opnieuw = (await agendaLijst()).map((r) => r.id);
            opgeslagen = await agendaToevoegen(maakId(data.titel, nu.datum, opnieuw), data, opSite, notitie);
          }
        }
        if (opSite || wasOpSite) naarDeSite(`agenda/${opgeslagen.id}`, opSite ? opgeslagen.bijgewerkt_op : null, data.titel);
        schoon = momentopname();
        staat.bewaker = null;
        melding(opSite
          ? `Opgeslagen. ‘${data.titel}’ staat binnen ongeveer 10 minuten ${wasOpSite ? 'bijgewerkt ' : ''}op de site.`
          : wasOpSite ? `Opgeslagen als concept. ‘${data.titel}’ verdwijnt binnen ongeveer 10 minuten van de site.` : `Opgeslagen als concept. Alleen het team ziet ‘${data.titel}’.`);
        location.hash = '#/agenda';
      } catch (fout) {
        console.error(fout);
        melding(foutTekst(fout), { soort: 'fout' });
      }
    });
  });
}

// ------------------------------------------------------------------------------------------- foto kiezen
function kiesFoto(huidig, titel) {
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
      if (!/^image\//.test(b.type) && !/\.(heic|heif)$/i.test(b.name)) return zetFout('Dit is geen foto. Kies een JPG- of PNG-bestand.');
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
