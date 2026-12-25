import { esc, html, picture, icoon, hoofdletter } from '../lib/html.mjs';
import { pagina, reserveerKnop } from '../templates/layout.mjs';
import { gerecht, zoekGerecht, keukenSamenvatting, kaartTijd, feestdagen, komendeEvenementen, agendaRij, lenzen, naadlogo, isUitverkocht, uitverkochtLabel, groepsplekken } from '../templates/componenten.mjs';
import { restaurantJsonLd, websiteJsonLd } from '../templates/seo.mjs';
import { fmtBereik } from '../../js/modules/tijden.js';
import { GONDEL_ID, kopDelen, periodeTekst } from '../../js/lib/arrangement-regels.js';
import { bierLijstStatisch } from './bierkaart.mjs';

// Opbouw van de homepage, in de volgorde waarin een bezoeker zijn vragen stelt:
// wat is het en waar (held + vandaag-band) → de actie van dit seizoen (zolang die loopt, bv. de gondels)
// → wat eet ik (lunch/diner) → wat maakt het anders (fridge, taps) → wat is er te doen (agenda)
// → met een groep (in de zaak, de zaal, De Kluis). Adres, route, telefoon en tijden staan in de vandaag-band en in de voet,
// dus niet nog een keer in een eigen blok. Na de einddatum verdwijnt het seizoensblok vanzelf.
export default function home(ctx) {
  const m = ctx.menu;
  const s = ctx.site;
  const a = s.aanbod;
  // Vaste keuze; is een gerecht van de kaart (beheer), dan vult het eerste gerecht uit dezelfde groepen het gat
  const kies = (namen, groepen) => {
    const uit = namen.map((n) => zoekGerecht(m, n)).filter(Boolean);
    const reserve = groepen.map((id) => m.kaarten.flatMap((k) => k.groepen).find((g) => g.id === id)?.items || []);
    for (let i = 0; uit.length < namen.length && i < 10; i++) for (const lijst of reserve) if (lijst[i] && uit.length < namen.length && !uit.includes(lijst[i])) uit.push(lijst[i]);
    return uit;
  };
  const lunch = kies(['zuurvlees', 'Wieëtsjaf burger'], ['classics']);
  const diner = kies(['eend', 'zeewolf', 'gnocchi'], ['specials', 'vis', 'vegetarisch', 'vlees']);
  const plankje = m.kaarten.flatMap((k) => k.groepen).find((g) => g.id === 'lunchplankje');
  const kaartkop = (id, naam) => `<p class="kaartkop"><span class="kaartkop__woord" aria-hidden="true">${naam}</span>${ctx.tijden.kaarten[id] ? `<span class="kaartkop__tijd">${fmtBereik(ctx.tijden.kaarten[id])}</span>` : ''}</p>
        <h3 class="sr-only">${naam}${ctx.tijden.kaarten[id] ? `, ${kaartTijd(ctx.tijden, id)}` : ''}</h3>`;
  const bieren = bierLijstStatisch(ctx, { max: 6, compact: true }); // leeg zolang Untappd niet is gekoppeld
  const agenda = komendeEvenementen(ctx).filter((e) => !isUitverkocht(e)).slice(0, 4);
  const seizoen = ctx.arrangementen.find((x) => x.uitgelicht && x.afbeeldingen?.[0] && (!x.tot || x.tot >= ctx.vandaag));
  const seizoenKop = seizoen && (seizoen.kop || kopDelen(seizoen.titel));
  const seizoenTot = seizoen?.tot && !/t\/m|tot en met/i.test(seizoen.kort) ? ` ${periodeTekst(seizoen.tot)}.` : '';

  const inhoud = html`
<section class="held" aria-labelledby="held-titel" data-meetzone="home-held">
  <div class="container held__raster">
    <div class="held__tekst">
      <h1 class="blokkop" id="held-titel"><span>Welkom bij</span><span>Dé Wieëtsjaf</span></h1>
      <p class="status held__status" data-status="zaak" hidden></p>
      <ul class="reeks"><li><a href="/menukaart/#lunch">Lunch</a></li><li><a href="/menukaart/#diner">Diner</a></li><li><a href="/menukaart/#borrel">Borrel</a></li><li><a href="/de-zaal/">Feestzaal</a></li></ul>
      <p class="lead">Restaurant en speciaalbiercafé in het oude Rabobank-gebouw aan de Markt in Kerkrade. Je eet hier lunch of diner, en je bier kies je zelf: loop de walk-in fridge in, met ${esc(a.bieren)} bieren en ${esc(a.wijnen)} wijnen.</p>
      <div class="knoppen">
        ${reserveerKnop(ctx, { bron: 'home-held' })}
        <a class="knop knop--rand" href="/menukaart/">Bekijk de menukaart</a>
      </div>
    </div>
    <div class="held__beeld">
      ${picture('interieur-bar', { klasse: 'foto foto--43 held__foto', sizes: '(min-width: 64rem) 36rem, (min-width: 48rem) 48vw, 100vw', laden: 'eager' })}
      ${picture('sanctus-tap', { klasse: 'foto foto--45 foto--scheur held__foto2', sizes: '(min-width: 48rem) 14rem, 100vw', laden: 'eager', prioriteit: true })}
      ${naadlogo('held__logo', { laden: 'eager' })}
    </div>
  </div>
</section>

<section class="vandaag donker" aria-label="Openingstijden en adres" data-meetzone="home-vandaag">
  <div class="container vandaag__raster">
    <div class="vandaag__blok">
      <h2 class="ondertitel">Vandaag</h2>
      <p class="vandaag__groot" data-vandaag="zaak"><a class="titellink" href="/contact/#openingstijden">Openingstijden</a></p>
      <p class="klein" data-vandaag="keuken">${keukenSamenvatting(ctx.tijden)}</p>
    </div>
    <div class="vandaag__blok">
      <h2 class="ondertitel">Adres</h2>
      <p class="vandaag__groot">${esc(s.adres.straat)}</p>
      <p class="klein puntregel"><span>${esc(s.adres.postcode)} ${esc(s.adres.plaats)}</span> <span><a href="${esc(s.routeUrl)}" rel="noopener">Route plannen</a></span></p>
    </div>
    <div class="vandaag__blok">
      <h2 class="ondertitel">Bellen</h2>
      <p class="vandaag__groot"><a href="tel:${s.telefoon.e164}">${esc(s.telefoon.weergave)}</a></p>
      <p class="klein"><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></p>
    </div>
  </div>
</section>

${feestdagen(ctx, { zone: 'home-feestdagen' })}

${seizoen ? html`
<section class="seizoen naadblok donker" aria-labelledby="seizoen-titel" data-overgang data-meetzone="home-seizoen"${seizoen.tot ? ` data-eind="${esc(seizoen.tot)}"` : ''}>
  ${picture(seizoen.afbeeldingen[0], { klasse: 'naadblok__foto', sizes: '(min-width: 60rem) 66vw, 100vw' })}
  <a class="fotodoel naadblok__doel" href="/arrangementen/${seizoen.id}/" tabindex="-1" aria-hidden="true"></a>
  <div class="naadblok__band">
    ${naadlogo('naadblok__logo')}
    <div class="container container--smal naadblok__tekst">
      <h2 id="seizoen-titel">${seizoenKop[1] ? `${esc(seizoenKop[0])}<br><span class="accent streep">${esc(seizoenKop[1])}</span>` : `<span class="accent streep">${esc(seizoenKop[0])}</span>`}</h2>
      <p class="lead">${esc(seizoen.kort)}${seizoenTot}</p>
      <div class="knoppen naadblok__knoppen">
        ${seizoen.uitverkocht ? uitverkochtLabel() : seizoen.opties?.length
          ? `<a class="knop" href="/arrangementen/${seizoen.id}/#kiezen">Kies en reserveer</a>`
          : (seizoen.reserveren?.diensten ?? [{ label: 'Reserveer', service: seizoen.reserveren?.guestplanService }])
            .map((d, i) => reserveerKnop(ctx, { tekst: d.label, klasse: i ? 'knop knop--rand' : 'knop', service: d.service, bron: `home-seizoen-${i}` }))}
      </div>
      ${seizoen.opties?.length ? '' : `<a class="tekstlink seizoen__meer" href="/arrangementen/${seizoen.id}/">${seizoen.menus?.length ? 'Bekijk het menu' : 'Alle details'}</a>`}
    </div>
    ${seizoen.id === GONDEL_ID ? `<div class="seizoen__bergen" aria-hidden="true">${icoon('bergen', 'bergen')}</div>` : ''}
  </div>
</section>` : ''}

<section class="sectie eten" aria-labelledby="eten-titel" data-meetzone="home-eten">
  <div class="container">
    <h2 class="sr-only" id="eten-titel">Eten bij Dé Wieëtsjaf</h2>
    <div class="eten__raster">
      <div class="eten__kaart">
        ${kaartkop('lunch', 'Lunch')}
        ${plankje?.items.length ? `<div class="paneel">
          <p class="paneel__titel kop">${esc(plankje.titel)}</p>
          <p class="paneel__prijs">${plankje.prijzen.map((p, i) => `<span><strong>${esc(i ? hoofdletter(p.label) : `Kies ${p.label}`)}</strong> ${p.prijs.toFixed(2).replace('.', ',')}</span>`).join(' ')}</p>
          <p class="klein">${plankje.items.slice(0, 6).map((i) => esc(i.naam)).join(', ')}${plankje.items.length > 6 ? ' en meer' : ''}.</p>
        </div>` : ''}
        <ul class="gerechten">${lunch.map((i) => gerecht(i))}</ul>
      </div>
      <div class="eten__kaart">
        ${kaartkop('diner', 'Diner')}
        <ul class="gerechten">${diner.map((i) => gerecht(i))}</ul>
        <p class="eten__meer"><a class="knop" href="/menukaart/">Naar de complete menukaart</a></p>
      </div>
      <figure class="eten__beeld">
        ${picture('gerechten-tafel', { klasse: 'foto foto--23', sizes: '(min-width: 64rem) 20rem, 92vw' })}
      </figure>
    </div>
  </div>
</section>

<section class="sectie fridgeblok donker" aria-labelledby="fridge-titel" data-meetzone="home-fridge">
  <div class="container fridgeblok__raster" data-overgang>
    <div class="fridgeblok__beelden">
      ${picture('team-fridge', { klasse: 'foto foto--45 foto--scheur fridgeblok__groot', sizes: '(min-width: 64rem) 26rem, (min-width: 48rem) 38vw, 80vw' })}
      ${picture('fridge-wijnkist', { klasse: 'foto foto--45 fridgeblok__klein', sizes: '(min-width: 64rem) 13rem, (min-width: 48rem) 20vw, 40vw' })}
      <a class="fotodoel" href="/walk-in-fridge/" tabindex="-1" aria-hidden="true"></a>
    </div>
    <div class="fridgeblok__tekst stapel">
      <h2 id="fridge-titel">Je bier kies je <span class="accent streep">zelf</span></h2>
      <p class="lead">Midden in de zaak staat onze walk-in fridge: een koelcel vol wijn en speciaalbier, met veel trappisten. Je loopt er gewoon naar binnen.</p>
      <p>Kijk rond, pak een fles die je nog niet kent, of vraag een van ons om een tip. Wij brengen hem naar je tafel.</p>
      <div class="knoppen">
        <a class="knop" href="/walk-in-fridge/">Zo werkt de walk-in fridge</a>
      </div>
    </div>
  </div>
  <div class="container"><div class="tapblok">
    <div class="tapblok__tekst stapel">
      <h3 class="tapblok__kop"><span class="tapblok__getal">${esc(String(a.tappunten))}</span> tappunten aan de bar</h3>
      <p>Op de tap wisselen de bieren met het seizoen. Ons eigen bier, Sanctus, gebrouwen door Brouwerij Rolduc, drink je alleen hier en alleen van de tap.</p>
      ${bieren && `<div class="bierpreview" data-bierpreview>${bieren}</div>`}
      <p><a class="tekstlink" href="/bierkaart/">Bekijk wat er nu op de tap staat</a></p>
    </div>
    ${lenzen({ kop: 'h4', compact: true })}
  </div></div>
</section>

${agenda.length ? html`
<section class="sectie agenda-blok" aria-labelledby="agenda-titel" data-meetzone="home-agenda">
  <div class="container agenda-blok__raster">
    <div class="agenda-blok__kop">
      <h2 id="agenda-titel">Binnenkort</h2>
      ${agenda.some((e) => e.id === 'beermonday') ? '<p>Elke eerste maandag van de maand is het Beermonday: dan komt er een brouwerij langs om te vertellen en te schenken.</p>' : '<p>Evenementen met beperkte plaatsen: reserveren is verplicht, vol is vol.</p>'}
      <p><a class="tekstlink" href="/agenda/">Hele agenda</a></p>
    </div>
    <ol class="agenda" data-agenda data-max="3">${agenda.map((e) => agendaRij(ctx, e))}</ol>
  </div>
</section>` : ''}

<section class="sectie vlak groepenblok" aria-labelledby="groepen-titel" data-meetzone="home-groepen">
  <div class="container">
    <div class="groepenblok__kop">
      <h2 id="groepen-titel">Met een groep</h2>
      <p class="lead">Een etentje, vergadering, repetitie of feest? Kies waar je wilt zitten.</p>
    </div>
    ${groepsplekken(ctx, { compact: true })}
    <p class="groepenblok__meer"><a class="tekstlink" href="/groepen/">Bekijk en vergelijk</a></p>
  </div>
</section>`;

  return pagina(ctx, {
    pad: '/',
    titel: 'Dé Wieëtsjaf | Restaurant & speciaalbier in Kerkrade',
    omschrijving: `Lunch, diner en speciaalbier in het oude Rabobank-gebouw aan de Markt in Kerkrade. Walk-in fridge met ${a.bieren} bieren, ${a.tappunten} tappunten en De Kluis.`,
    inhoud,
    jsonld: [websiteJsonLd(ctx), restaurantJsonLd(ctx)],
    bodyKlasse: 'pagina-home',
    modules: bieren ? ['bierkaart'] : [],
    preload: '<link rel="preload" as="image" type="image/avif" imagesrcset="/assets/images/interieur-bar-400.avif 400w, /assets/images/interieur-bar-800.avif 800w" imagesizes="(min-width: 64rem) 36rem, 100vw" fetchpriority="high">',
  });
}
