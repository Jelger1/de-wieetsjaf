// Schermen: overzicht (met laatste wijzigingen en terugzetten), je account, hulp en de rondleiding voor nieuwe mensen.
import { sb, config, itemsLijst, item, itemToevoegen, itemOpslaan, laatsteWijzigingen, werkMijBij, team, naarDeSite, foutTekst } from './api.js';
import { esc, $, $$, hulp, melding, bevestig, venster, wanneer, vandaagIso, bezig, toonFouten, datumKort } from './ui.js';
import { staat, isEigenaar, voornaam } from './staat.js';
import { soortInfo } from './soorten.js';
import { status, terugkerendeData } from '../modules/tijden.js';
import { dagenLos } from '../lib/tijden-regels.js';
import { siteVorm } from '../lib/beermonday-regels.js';
import { CHEFSMENU_ID } from '../lib/arrangement-regels.js';

const groet = () => {
  const uur = Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/Amsterdam' }));
  return uur < 6 ? 'Goedenacht' : uur < 12 ? 'Goedemorgen' : uur < 18 ? 'Goedemiddag' : 'Goedenavond';
};
const eindVan = (rij) => String(rij.data?.eind || rij.data?.start || '').slice(0, 10);

// ------------------------------------------------------------------------------------------------ overzicht
export async function overzicht(vak) {
  const [rijen, menu, tijden, bm, arr, log] = await Promise.all([...['agenda', 'menukaart', 'openingstijden', 'beermonday', 'arrangement'].map(itemsLijst), laatsteWijzigingen(12).catch(() => [])]);
  const vandaag = vandaagIso();
  const komend = rijen.filter((r) => eindVan(r) >= vandaag);
  const online = komend.filter((r) => r.op_site).length;
  const concepten = komend.length - online;
  const bestaat = new Set([['agenda', rijen], ['menukaart', menu], ['openingstijden', tijden], ['beermonday', bm], ['arrangement', arr]].flatMap(([soort, lijst]) => lijst.map((r) => `${soort}/${r.id}`)));
  const gerechten = menu.flatMap((r) => r.data.items || []);
  const even = gerechten.filter((g) => g.verborgen).length;
  const nu = tijden[0] ? status({ ...tijden[0].data, afwijkend: dagenLos(tijden[0].data.afwijkend || []) }, 'zaak').tekst : '';
  const arrOnline = arr.filter((r) => r.id !== CHEFSMENU_ID && r.op_site && (!r.data.tot || r.data.tot >= vandaag)).length;
  const bmSite = bm[0] && siteVorm(bm[0].data);
  const [bmEerste] = bmSite ? terugkerendeData(bmSite, vandaag, 1) : [];
  const dagMaand = (iso) => { const k = datumKort(iso); return `${k.dag} ${k.maand}`; };
  const ik = staat.ik;

  vak.innerHTML = `<div class="paginatitel">
      <h1>${groet()}${ik.naam ? `, ${esc(voornaam(ik.naam))}` : ''}</h1>
      <p>Wat wil je doen?</p>
    </div>
    <div class="raster raster--3 raster--overzicht">
      <a class="tegel tegel--hoofd" href="#/agenda/nieuw">
        <span class="tegel__getal" aria-hidden="true">+</span>
        <h2>Nieuw evenement</h2>
        <p>Zet een proeverij, feestdag of speciale avond in de agenda.</p>
        <span class="tegel__actie">Toevoegen</span>
      </a>
      <a class="tegel" href="#/agenda">
        <span class="tegel__getal">${online}</span>
        <h2>${online === 1 ? 'Evenement' : 'Evenementen'} op de site</h2>
        <p>${concepten ? `En ${concepten} ${concepten === 1 ? 'concept' : 'concepten'} die alleen het team ziet.` : 'Komende evenementen die bezoekers nu zien.'}</p>
        <span class="tegel__actie">Bekijken en aanpassen</span>
      </a>
      ${bmSite ? `<a class="tegel" href="#/beermonday">
        <span class="tegel__getal">${bmEerste ? esc(dagMaand(bmEerste)) : 'Uit'}</span>
        <h2>${bmEerste ? 'Volgende Beermonday' : 'Beermonday'}</h2>
        <p>${bmEerste ? (bmSite.brouwerijPerDatum[bmEerste] ? `Met ${esc(bmSite.brouwerijPerDatum[bmEerste])}.` : 'Vul in welke brouwerij er komt.') : 'Staat nu niet op de site.'}</p>
        <span class="tegel__actie">Naar Beermonday</span>
      </a>` : ''}
      <a class="tegel" href="#/arrangementen">
        <span class="tegel__getal">${arrOnline}</span>
        <h2>${arrOnline === 1 ? 'Arrangement' : 'Arrangementen'} op de site</h2>
        <p>De gondels, het kerstmenu en andere speciale menu’s.</p>
        <span class="tegel__actie">Naar de arrangementen</span>
      </a>
      <a class="tegel" href="#/menukaart">
        <span class="tegel__getal">${gerechten.length}</span>
        <h2>Gerechten en drankjes</h2>
        <p>${even ? `Waarvan ${even} tijdelijk van de kaart.` : 'Pas prijzen en teksten aan, of zet iets even uit.'}</p>
        <span class="tegel__actie">Naar de menukaart</span>
      </a>
      <a class="tegel" href="#/openingstijden">
        <span class="tegel__getal tegel__getal--tekst">Open?</span>
        <h2>Openingstijden</h2>
        <p>${nu ? `${esc(nu)}.` : ''} Pas de tijden aan of voeg een feestdag toe.</p>
        <span class="tegel__actie">Naar de openingstijden</span>
      </a>
    </div>
    <section class="kaart" aria-labelledby="log-titel">
      <h2 id="log-titel" class="kop-met-hulp">Laatste wijzigingen ${hulp('Alles wat iemand in het beheer verandert, komt hier te staan. Iets per ongeluk verwijderd of aangepast? Met <strong>Terugzetten</strong> haal je de vorige versie terug.', 'Uitleg over laatste wijzigingen')}</h2>
      ${log.length ? `<ul class="log">${log.map((l, i) => logRegel(l, i, log, bestaat)).join('')}</ul>` : '<p class="klein">Nog geen wijzigingen. Zodra iemand iets toevoegt of aanpast, zie je dat hier.</p>'}
    </section>`;

  vak.onclick = async (e) => {
    const knop = e.target.closest('[data-terug]');
    if (!knop) return;
    const l = log[Number(knop.dataset.terug)];
    const info = soortInfo(l.soort, l.item_id, l.oud?.data);
    const titel = info.naam;
    const ok = await bevestig({
      titel: l.actie === 'verwijderd' ? 'Terugzetten?' : 'Vorige versie terugzetten?',
      tekst: l.actie === 'verwijderd'
        ? `‘${esc(titel)}’ komt terug, precies zoals het was${l.oud?.op_site ? ', ook op de site' : ' (als concept)'}.`
        : `‘${esc(titel)}’ krijgt weer de inhoud van vóór deze wijziging.`,
      ja: 'Terugzetten',
    });
    if (!ok) return;
    await bezig(knop, 'Bezig…', async () => {
      try {
        await zetTerug(l, info);
        melding(`‘${titel}’ is teruggezet.`);
        overzicht(vak);
      } catch (fout) { melding(fout.eigen ? fout.message : foutTekst(fout), { soort: 'fout' }); }
    });
  };
}

function logRegel(l, i, log, bestaat) {
  const info = soortInfo(l.soort, l.item_id, l.nieuw?.data || l.oud?.data);
  const sleutel = (x) => `${x.soort}/${x.item_id}`;
  const er = bestaat.has(sleutel(l));
  const precies = l.actie === 'gewijzigd' ? info.verschil(l.oud?.data, l.nieuw?.data) : '';
  let wat = { toegevoegd: 'toegevoegd', gewijzigd: 'aangepast', verwijderd: 'verwijderd' }[l.actie] || l.actie;
  if (l.actie === 'gewijzigd' && l.oud && l.nieuw && l.oud.op_site !== l.nieuw.op_site) wat = l.nieuw.op_site ? 'op de site gezet' : 'van de site gehaald (concept)';
  if (l.actie === 'toegevoegd' && l.nieuw && !l.nieuw.op_site) wat = 'als concept toegevoegd';
  // Terugzetten alleen bij de nieuwste regel van een item, anders wordt het verwarrend
  const nieuwste = log.findIndex((x) => sleutel(x) === sleutel(l)) === i;
  const kan = nieuwste && l.oud && (l.actie === 'verwijderd' ? !er : l.actie === 'gewijzigd' && er);
  const link = er ? `<a href="${info.route}">${esc(info.naam)}</a>` : esc(info.naam);
  return `<li><span><strong>${esc(l.naam || 'Iemand')}</strong> heeft ‘${link}’ ${wat} <span class="klein">· ${esc(wanneer(l.op))}</span>${precies ? `<span class="log__precies">${esc(precies)}</span>` : ''}</span>
    ${kan ? `<button class="knop knop--klein knop--licht" type="button" data-terug="${i}">${l.actie === 'verwijderd' ? 'Terugzetten' : 'Vorige versie terugzetten'}</button>` : ''}</li>`;
}

async function zetTerug(l, info) {
  const o = l.oud;
  if (l.actie === 'verwijderd') {
    const rij = await itemToevoegen(l.soort, l.item_id, o.data, o.op_site, o.notitie);
    if (o.op_site) naarDeSite(`${l.soort}/${l.item_id}`, rij.bijgewerkt_op, info.naam);
    return;
  }
  const nu = await item(l.soort, l.item_id);
  if (!nu) throw Object.assign(new Error('Dit bestaat niet meer.'), { eigen: true });
  const { rij, conflict } = await itemOpslaan(l.soort, l.item_id, o.data, o.op_site, o.notitie, nu.bijgewerkt_op);
  if (!rij) throw Object.assign(new Error(conflict ? `Iemand anders past ${info.wat} net aan. Probeer het zo opnieuw.` : 'Terugzetten lukte niet.'), { eigen: true });
  if (o.op_site || nu.op_site) naarDeSite(`${l.soort}/${l.item_id}`, o.op_site ? rij.bijgewerkt_op : null, info.naam);
}

// ------------------------------------------------------------------------------------------------- account
export async function account(vak) {
  const ik = staat.ik;
  vak.innerHTML = `<div class="paginatitel"><h1>Je account</h1></div>
    <section class="kaart" aria-labelledby="gegevens-titel">
      <h2 id="gegevens-titel">Je gegevens</h2>
      <form class="stapel" data-naam-form novalidate>
        <div class="veld">
          <label for="naam">Je naam ${hulp('Deze naam ziet de rest van het team bij wijzigingen, zoals ‘Lisa heeft Kerstmenu aangepast’. Bezoekers van de site zien hem nooit.', 'Waarom je naam?')}</label>
          <input type="text" class="invoer" id="naam" name="naam" maxlength="80" autocomplete="name" value="${esc(ik.naam)}" required>
          <p class="veld__fout" data-fout-voor="naam" hidden></p>
        </div>
        <div class="veld"><span class="veld__label">E-mailadres</span><p>${esc(ik.email)}</p>
          <p class="veld__uitleg">Een ander e-mailadres gebruiken? Vraag een eigenaar om je met het nieuwe adres uit te nodigen.</p></div>
        <div class="veld"><span class="veld__label">Wat je mag</span>
          <p>${ik.rol === 'eigenaar' ? '<strong>Eigenaar</strong>: je beheert alles op de site én het team (mensen uitnodigen en eraf halen).' : '<strong>Redacteur</strong>: je beheert de agenda, Beermonday, de arrangementen, de menukaart en de openingstijden.'}</p></div>
        <div class="knoppen"><button class="knop" type="submit">Naam opslaan</button></div>
      </form>
    </section>
    <section class="kaart" aria-labelledby="ww-titel">
      <h2 id="ww-titel">Wachtwoord wijzigen</h2>
      <form class="stapel" data-ww-form novalidate>
        <input type="email" name="email" autocomplete="username" value="${esc(ik.email)}" hidden>
        <div class="veld"><label for="nieuw">Nieuw wachtwoord</label>
          <div class="wachtwoord"><input class="invoer" id="nieuw" name="nieuw" type="password" autocomplete="new-password" minlength="10" required aria-describedby="ww-uitleg">
          <button type="button" class="wachtwoord__toon" data-toon="nieuw" aria-pressed="false">Toon</button></div>
          <p class="veld__uitleg" id="ww-uitleg">Minstens 10 tekens. Een zin van een paar woorden onthoud je makkelijk.</p>
          <p class="veld__fout" data-fout-voor="nieuw" hidden></p></div>
        <div class="veld"><label for="herhaal">Herhaal het nieuwe wachtwoord</label>
          <input class="invoer" id="herhaal" name="herhaal" type="password" autocomplete="new-password" required>
          <p class="veld__fout" data-fout-voor="herhaal" hidden></p></div>
        <div class="knoppen"><button class="knop" type="submit">Wachtwoord wijzigen</button></div>
      </form>
    </section>
    <section class="kaart" aria-labelledby="uit-titel">
      <h2 id="uit-titel">Uitloggen</h2>
      <p>Op een gedeelde computer? Log uit als je klaar bent. Op je eigen telefoon of laptop blijf je gewoon ingelogd.</p>
      <div class="knoppen">
        <button class="knop knop--rand" type="button" data-uit>Uitloggen</button>
        <button class="knop knop--tekst" type="button" data-uit-overal>Uitloggen op al je apparaten</button>
        ${hulp('Handig als je telefoon kwijt is, of als je op een andere computer bent ingelogd en vergeten bent uit te loggen.', 'Wanneer gebruik ik dit?')}
      </div>
    </section>`;

  const naamForm = $('[data-naam-form]', vak);
  naamForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const naam = naamForm.naam.value.replace(/\s+/g, ' ').trim();
    if (toonFouten(naamForm, naam ? {} : { naam: 'Vul je naam in.' })) return naamForm.naam.focus();
    await bezig(naamForm.querySelector('[type=submit]'), 'Opslaan…', async () => {
      try {
        await werkMijBij({ naam });
        staat.ik.naam = naam;
        dispatchEvent(new CustomEvent('ik-gewijzigd'));
        melding('Je naam is opgeslagen.');
      } catch (fout) { melding(foutTekst(fout), { soort: 'fout' }); }
    });
  });

  const wwForm = $('[data-ww-form]', vak);
  wwForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nieuw = wwForm.nieuw.value;
    const fouten = {};
    if (nieuw.length < 10) fouten.nieuw = 'Kies een wachtwoord van minstens 10 tekens.';
    else if (nieuw !== wwForm.herhaal.value) fouten.herhaal = 'De twee wachtwoorden zijn niet hetzelfde.';
    const eerste = toonFouten(wwForm, fouten);
    if (eerste) return eerste.focus();
    await bezig(wwForm.querySelector('[type=submit]'), 'Opslaan…', async () => {
      const { error } = await sb.auth.updateUser({ password: nieuw });
      if (error) { toonFouten(wwForm, { nieuw: foutTekst(error) }); return; }
      wwForm.reset();
      melding('Je nieuwe wachtwoord is opgeslagen.');
    });
  });

  $('[data-uit]', vak).addEventListener('click', async () => {
    staat.melding = 'Je bent uitgelogd.';
    await sb.auth.signOut({ scope: 'local' });
  });
  $('[data-uit-overal]', vak).addEventListener('click', async () => {
    if (!(await bevestig({ titel: 'Overal uitloggen?', tekst: 'Je wordt op al je telefoons, tablets en computers uitgelogd. Daarna log je hier opnieuw in.', ja: 'Overal uitloggen' }))) return;
    staat.melding = 'Je bent op al je apparaten uitgelogd.';
    await sb.auth.signOut({ scope: 'global' });
  });
}

// ---------------------------------------------------------------------------------------------------- hulp
const VRAGEN = [
  ['Hoe lang duurt het voordat iets op de site staat?', 'Meestal 2 tot 10 minuten. Bovenin zie je zolang <em>onderweg naar de site</em>; daarna krijg je een seintje. Je hoeft niets te doen en je mag het scherm gewoon sluiten.'],
  ['Wat is een concept?', 'Een evenement dat nog niet op de site staat. Alleen het team ziet het. Handig als je nog op een prijs of foto wacht. Zet onderaan het formulier <strong>Op de site</strong> aan als het klaar is.'],
  ['Hoe haal ik een evenement van de site zonder het weg te gooien?', 'Open het evenement, zet <strong>Op de site</strong> uit en sla op. Het blijft dan als concept bewaard.'],
  ['Ik heb iets per ongeluk verwijderd of aangepast', 'Geen paniek. Op het <a href="#/">Overzicht</a> staan de laatste wijzigingen. Klik daar op <strong>Vorige versie terugzetten</strong>, of op <strong>Terugzetten</strong> als je iets had verwijderd.'],
  ['Hoe pas ik een gerecht, drankje of prijs aan?', 'Ga naar <a href="#/menukaart">Menukaart</a> en kies bovenaan <strong>Eten</strong> of <strong>Drinken</strong>. Klik op het gerecht of drankje en verander de prijs, naam of tekst. Staat hetzelfde gerecht op de lunch- én de dinerkaart, dan vraagt het beheer of dat daar ook moet.'],
  ['Hoe pas ik de bieren aan?', 'De bieren van de tap en uit de fridge pas je aan in Untappd, zoals je gewend bent. Op de bierkaart van de site veranderen ze vanzelf mee, binnen een paar minuten. Onze huisbieren (Sanctus) staan ook op de drankenkaart. Wordt daar de prijs anders? Pas hem dan hier ook aan, bij <strong>Menukaart</strong> en dan <strong>Drinken</strong>.'],
  ['Hoe zet ik een nieuw Chefsmenu op de site?', 'Ga naar <a href="#/menukaart">Menukaart</a> en klik bovenaan bij het <strong>Chefsmenu</strong> op <strong>Aanpassen</strong>. Zet de nieuwe gangen erin, pas de korte tekst aan en kies de nieuwe laatste dag. Na die dag gaat het menu vanzelf van de site.'],
  ['Een gerecht of drankje is even op', 'Open het op de <a href="#/menukaart">Menukaart</a>, zet onderaan <strong>Op de kaart</strong> uit en sla op. Alles blijft bewaard; later zet je het zo weer aan.'],
  ['Hoe geef ik door dat we op een feestdag dicht zijn?', 'Ga naar <a href="#/openingstijden">Openingstijden</a> en klik bij <em>Snel toevoegen</em> op de feestdag. Kies <strong>Gesloten</strong> of <strong>Open</strong> en sla op. Zet de dag ook dicht in Guestplan en in het Google Bedrijfsprofiel: die twee veranderen niet vanzelf mee.'],
  ['Waarom staat de pdf van de menukaart niet op de site?', 'De pdf is een kopie van de papieren kaart en staat alleen op de site als alles erop klopt. Verander je iets aan de kaart op de site, dan gaat de pdf er vanzelf af. Bezoekers kunnen de kaart op de site altijd printen. Is er een nieuwe papieren kaart? Stuur de pdf naar de beheerder van de website.'],
  ['Moet ik voorbije evenementen weghalen?', 'Nee. Een evenement verdwijnt vanzelf van de site zodra de (eind)datum voorbij is. In het beheer vind je het nog onder <em>Voorbij</em>, zodat je het later kunt kopiëren.'],
  ['Hetzelfde evenement nog een keer?', 'Klik in de agenda bij het oude evenement op <strong>Kopiëren</strong>, kies een nieuwe datum en kijk of de tekst en de Guestplan-code nog kloppen.'],
  ['Waar vind ik de Guestplan-code?', 'In Guestplan heeft elk evenement een eigen ‘service’. In de reserveerlink van die service staat de code achter <code>service=</code>, bijvoorbeeld <code>EqvgKbP</code>. Weet je hem niet? Laat het veld leeg: de knop opent dan het gewone reserveerscherm.'],
  ['Welke foto kan ik gebruiken?', 'Kies er een uit onze eigen foto’s, of upload er zelf een: liefst liggend, scherp en minstens 1600 pixels breed, zonder tekst of logo’s erin. Gebruik alleen foto’s die je zelf hebt gemaakt of mag gebruiken.'],
  ['Hoe vul ik in welke brouwerij er op Beermonday komt?', 'Klik in de <a href="#/agenda">Agenda</a> op <a href="#/beermonday">Beermonday</a> en vul de naam in bij de juiste maand. De datums gaan vanzelf: elke eerste maandag van de maand. Valt een editie uit, of is hij op een andere dag? Dat kies je daar ook.'],
  ['Hoe pas ik de prijs van de gondels aan?', 'Ga naar <a href="#/arrangementen">Arrangementen</a> en open de gondels. Bites & Drinks en het Alpine Shared Menu hebben elk een eigen blok met prijs, tekst en reserveerknoppen. Staat de oude prijs nog ergens anders in de tekst, dan waarschuwt het beheer bij het opslaan.'],
  ['Een arrangement is uitverkocht of stopt', 'Open het bij <a href="#/arrangementen">Arrangementen</a> en zet <strong>Uitverkocht</strong> aan. Dat geldt voor alle dagen. Is er maar één dag vol, laat het dan uit: Guestplan laat zelf zien welke dagen nog vrij zijn. Stopt het eerder of later? Verander de laatste dag. Bij de gondels zet je Uitverkocht aan per keuze, dus bij allebei als alles vol is. Je kunt er ook één van de twee keuzes uitzetten. Zet het ook dicht in Guestplan: dat verandert niet vanzelf mee.'],
  ['Volgend jaar weer een kerstmenu?', 'Klik bij <a href="#/arrangementen">Arrangementen</a> bij het oude menu op <strong>Kopiëren</strong> (voorbije arrangementen staan onderaan). Pas de titel, de gangen, de prijzen, de laatste dag en de Guestplan-code aan.'],
  ['Wachtwoord vergeten?', 'Klik bij het inloggen op <strong>Wachtwoord vergeten of nog geen wachtwoord?</strong>. Je krijgt dan een mail met een knop om een nieuw wachtwoord te kiezen. De knop werkt een uur.'],
  ['Kan ik iets kapotmaken?', 'Nauwelijks. Het formulier waarschuwt als er iets ontbreekt, en alles wat je verandert kun je terugzetten. Twijfel je? Sla het eerst op als concept.'],
];

export async function hulpScherm(vak) {
  const mensen = await team().catch(() => []);
  const eigenaren = mensen.filter((m) => m.rol === 'eigenaar' && m.user_id !== staat.ik.user_id);
  vak.innerHTML = `<div class="paginatitel"><h1>Hulp</h1><p>Antwoorden op de meest gestelde vragen. Zie je ergens een <span class="hulp hulp--voorbeeld" aria-hidden="true">?</span> in het beheer? Klik erop voor uitleg.</p></div>
    <section class="kaart vragen" aria-label="Veelgestelde vragen">
      ${VRAGEN.map(([v, a]) => `<details><summary>${v}</summary><p>${a}</p></details>`).join('')}
    </section>
    <div class="raster raster--2">
      <section class="kaart">
        <h2>Rondleiding</h2>
        <p>Nog een keer in vier stappen zien hoe het werkt?</p>
        <div class="knoppen"><button class="knop knop--rand" type="button" data-rondleiding>Rondleiding bekijken</button></div>
      </section>
      <section class="kaart">
        <h2>Kom je er niet uit?</h2>
        ${eigenaren.length
    ? `<p>Vraag het aan ${eigenaren.map((m) => `<a href="mailto:${esc(m.email)}?subject=${encodeURIComponent('Vraag over het beheer van de website')}">${esc(m.naam || m.email)}</a>`).join(' of ')}.</p>`
    : '<p>Mail de maker van de website, JelgersDesign. Beschrijf wat je wilde doen en wat er gebeurde; een schermafbeelding helpt.</p>'}
      </section>
    </div>
    <p class="klein">Beheer van ${esc(new URL(config.basis).host)} · gemaakt door JelgersDesign</p>`;
  $('[data-rondleiding]', vak).addEventListener('click', () => rondleiding({ opnieuw: true }));
}

// ---------------------------------------------------------------------------------------------- rondleiding
const STAPPEN = [
  { beeld: 'Hoi!', kop: 'Welkom bij het beheer', tekst: 'Hier pas je zelf de website van Dé Wieëtsjaf aan: de agenda, de arrangementen, de menukaart en de openingstijden. In vier korte stappen zie je hoe het werkt.' },
  { beeld: '+', kop: 'Iets in de agenda zetten', tekst: 'Klik op <strong>Nieuw evenement</strong>. Vul een titel, de datum en een korte tekst in. Ernaast (op je telefoon: eronder) zie je meteen hoe het er op de site uitziet. Nog niet klaar? Zet <strong>Op de site</strong> uit: dan ziet alleen het team het.' },
  { beeld: '€ 16,50', kop: 'Prijzen, menu’s en openingstijden', tekst: 'Een prijs aanpassen? Klik bij <strong>Menukaart</strong> op het gerecht of drankje, of bij <strong>Arrangementen</strong> op de gondels of een speciaal menu. Dicht op een feestdag? Voeg de dag toe bij <strong>Openingstijden</strong>. Alles wat je opslaat, staat meestal binnen 10 minuten op de site.' },
  { beeld: '?', kop: 'Je kunt niets kapotmaken', tekst: 'Zie je een rondje met een vraagteken? Klik erop voor uitleg. Iets per ongeluk verwijderd? Op het <strong>Overzicht</strong> zet je het met één klik terug. Meer vragen staan bij <strong>Hulp</strong>.' },
];

export function rondleiding({ opnieuw = false } = {}) {
  const vraagNaam = !staat.ik.naam;
  let naam = '';
  let stap = 0;
  const d = venster('<div class="venster__binnen rondleiding" data-inhoud></div>', { klasse: 'venster--rondleiding' });
  d.setAttribute('aria-label', 'Rondleiding');
  const klaar = () => {
    const schoon = naam.replace(/\s+/g, ' ').trim().slice(0, 80);
    const velden = { ...(staat.ik.onboarding_klaar ? {} : { onboarding_klaar: true }), ...(schoon ? { naam: schoon } : {}) };
    staat.ik.onboarding_klaar = true;
    d.close();
    if (Object.keys(velden).length) werkMijBij(velden).catch(() => {});
    if (schoon) {
      staat.ik.naam = schoon;
      dispatchEvent(new CustomEvent('ik-gewijzigd'));
    }
    if (!opnieuw) melding('Klaar! Je kunt aan de slag. De rondleiding staat ook bij Hulp.');
  };
  const teken = () => {
    const s = STAPPEN[stap];
    const laatste = stap === STAPPEN.length - 1;
    $('[data-inhoud]', d).innerHTML = `<div class="rondleiding__beeld" aria-hidden="true">${s.beeld}</div>
      <p class="klein">Stap ${stap + 1} van ${STAPPEN.length}</p>
      <h2 class="venster__titel" tabindex="-1">${s.kop}</h2>
      <p>${s.tekst}</p>
      ${stap === 0 && vraagNaam ? `<div class="veld"><label for="rl-naam">Hoe heet je?</label><input type="text" class="invoer" id="rl-naam" name="naam" maxlength="80" autocomplete="name" value="${esc(naam)}">
        <p class="veld__uitleg">Je collega’s zien dan bij wijzigingen wie wat heeft gedaan.</p></div>` : ''}
      <div class="stippen" aria-hidden="true">${STAPPEN.map((_, i) => `<span${i === stap ? ' aria-current="step"' : ''}></span>`).join('')}</div>
      <div class="knoppen knoppen--tussen">
        ${laatste ? '<span></span>' : '<button class="knop knop--tekst" type="button" data-sla-over>Overslaan</button>'}
        <span class="knoppen">
          ${stap ? '<button class="knop knop--rand" type="button" data-vorige>Vorige</button>' : ''}
          <button class="knop" type="button" data-volgende>${laatste ? 'Aan de slag' : 'Volgende'}</button>
        </span>
      </div>`;
    const naamVeld = $('[name="naam"]', d);
    naamVeld?.addEventListener('input', () => { naam = naamVeld.value; });
    naamVeld?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); stap++; teken(); } });
    $('[data-volgende]', d).addEventListener('click', () => { if (laatste) klaar(); else { stap++; teken(); } });
    $('[data-vorige]', d)?.addEventListener('click', () => { stap--; teken(); });
    $('[data-sla-over]', d)?.addEventListener('click', klaar);
    (naamVeld || $('.venster__titel', d)).focus();
  };
  // Escape = overslaan (en daarna niet meer vanzelf tonen)
  d.addEventListener('cancel', (e) => { e.preventDefault(); klaar(); });
  teken();
}
