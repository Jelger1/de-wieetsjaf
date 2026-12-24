import { esc, html, picture } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop } from '../templates/layout.mjs';
import { lenzen } from '../templates/componenten.mjs';
import { rondkijken } from '../templates/rondkijken.mjs';

// Landingspagina voor het onderdeel dat alleen Dé Wieëtsjaf heeft. Bronnen: menukaart 2026 (pagina 1 en 2:
// 'Stap de fridge gerust binnen', 'meer dan 200 bieren en 50 wijnen', 'groot aanbod trappistenbieren',
// 'wisseltaps & seizoensbieren') en de teamfoto's in de fridge. Er staat bewust GEEN lijst met flessen:
// de voorraad wisselt en wordt niet centraal bijgehouden. De actuele kaart staat op /bierkaart/ (Untappd).
export default function walkInFridge(ctx) {
  const kruimel = [{ label: 'Walk-in fridge', href: '/walk-in-fridge/' }];
  const a = ctx.site.aanbod;
  const inhoud = html`
${paginakop(ctx, {
    titel: 'De walk-in fridge',
    lead: `Midden in de zaak staat een walk-in fridge met ${esc(a.bieren)} bieren en ${esc(a.wijnen)} wijnen. Daar loop je zelf naar binnen om je fles uit te kiezen.`,
    kruimel,
    klasse: 'paginakop--fridge',
  })}

<section class="sectie fridge-intro" aria-labelledby="hoe-titel">
  <div class="container fridge-intro__raster">
    <div class="proza stapel">
      <h2 id="hoe-titel">Stap gerust binnen</h2>
      <p class="lead">De walk-in fridge staat bij de bar. Het is een koelcel met schappen tot aan het plafond, vol flessen speciaalbier en wijn.</p>
      <p>Loop naar binnen, kijk rond en pak wat je aanspreekt, gerust ook een bier dat je nog nooit hebt gedronken. Zo zie je wat er is, in plaats van dat je een lange lijst moet lezen.</p>
      <p>Gekozen? Zet de fles neer en laat het een van ons weten. Wij brengen hem naar je tafel en regelen de rest.</p>
      <p>Liever thuis drinken? Je mag je flessen ook meenemen naar huis. Voor drie flesjes hebben we een leuke cadeauverpakking.</p>
      <p>Weet je niet waar je moet beginnen? Vraag het een van ons. We vertellen je graag wat er ligt en wat bij jouw smaak past.</p>
    </div>
    <div class="fridge-intro__beelden">
      ${picture('team-fridge', { klasse: 'foto foto--45 foto--scheur', sizes: '(min-width: 64rem) 24rem, 90vw', laden: 'eager', prioriteit: true })}
    </div>
  </div>
</section>

<section class="sectie rondkijken-sectie" aria-labelledby="rondkijken-titel">
  <div class="container">
    <h2 id="rondkijken-titel">Kijk rond in de fridge</h2>
    ${rondkijken('fridge')}
  </div>
</section>

<section class="sectie donker fridge-aanbod" aria-labelledby="aanbod-titel">
  <div class="container">
    <div class="fridge-aanbod__kop stapel">
      <h2 id="aanbod-titel">Wat er <span class="accent streep">ligt</span></h2>
      <p class="lead">We zijn bier- en wijnfanaten en zoeken steeds de beste flessen van het moment. Daardoor ligt er elke keer iets anders.</p>
    </div>
    <div class="fridge-aanbod__raster">
      <div class="fridge-aanbod__kolom">
        <h3>Bier</h3>
        <p>${esc(a.bieren.charAt(0).toUpperCase() + a.bieren.slice(1))} bieren op fles. Een groot deel zijn trappisten, maar je vindt er ook frisse witbieren, volle donkere bieren en bittere IPA’s. Nieuwe en seizoensbieren komen er regelmatig bij.</p>
      </div>
      <div class="fridge-aanbod__kolom">
        <h3>Wijn</h3>
        <p>${esc(a.wijnen.charAt(0).toUpperCase() + a.wijnen.slice(1))} wijnen, waaronder onze eigen Cuvée Dé Wieëtsjaf als Pinot Noir en als Chardonnay. Ook voor een fles wijn loop je de fridge in.</p>
      </div>
      <div class="fridge-aanbod__kolom">
        <h3>Wat ligt er nu?</h3>
        <p>De actuele tap- en flessenlijst houden we bij in Untappd. Op de <a href="/bierkaart/">bierkaart</a> zie je wat er nu is.</p>
      </div>
    </div>
    <ul class="fridge-galerij">
      <li>${picture('fridge-wijnkist', { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 18rem, 45vw' })}</li>
      <li>${picture('fridge-wijnwand', { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 18rem, 45vw' })}</li>
      <li>${picture('bierfles', { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 18rem, 45vw' })}</li>
    </ul>
  </div>
</section>

<section class="sectie fridge-tap" aria-labelledby="tap-titel">
  <div class="container raster-7-5">
    <div class="stapel">
      <h2 id="tap-titel">En van de tap</h2>
      <p class="lead">Aan de bar zitten ${a.tappunten} tappunten. Daar wisselen de bieren met het seizoen, en daar schenken we Sanctus: ons eigen bier van Brouwerij Rolduc, dat je alleen hier drinkt.</p>
      <p><a class="tekstlink" href="/bierkaart/">Bekijk wat er nu op de tap staat</a></p>
      ${ctx.beermonday ? '<p>Elke eerste maandag van de maand is het <a href="/agenda/beermonday/">Beermonday</a>: dan komt er een brouwerij langs en proef je mee.</p>' : ''}
    </div>
    ${picture('sanctus-tap', { klasse: 'foto foto--45', sizes: '(min-width: 56rem) 24rem, 90vw' })}
  </div>
  <div class="container" style="margin-top:var(--s-8)">${lenzen({ kop: 'h3', compact: true })}</div>
</section>

<section class="sectie--krap fridge-cta" data-meetzone="fridge-cta">
  <div class="container"><div class="fridge-cta__binnen">
    <p class="kop kop-3">Kom kiezen</p>
    <p>Je hoeft niet te reserveren om de fridge in te lopen. Wil je zeker zijn van een tafel, voor een borrel of om te eten? Reserveer dan.</p>
    <div class="knoppen">${reserveerKnop(ctx, { bron: 'walk-in-fridge' })}<a class="knop knop--rand" href="/contact/#openingstijden">Openingstijden</a></div>
    <p class="klein nix"><img src="/assets/brand/nix18-grijs.svg" alt="NIX18" width="88" height="24"> <span>Geniet, maar drink met mate. We schenken geen alcohol aan jongeren onder de 18 jaar.</span></p>
  </div></div>
</section>`;

  return pagina(ctx, {
    pad: '/walk-in-fridge/',
    titel: 'Walk-in fridge: kies zelf je speciaalbier',
    omschrijving: `In de walk-in fridge van Dé Wieëtsjaf in Kerkrade loop je zelf naar binnen en kies je uit ${a.bieren} bieren en ${a.wijnen} wijnen. Plus ${a.tappunten} tappunten.`,
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
    bodyKlasse: 'pagina-fridge',
    modules: ['rondkijken'],
    ogBeeld: '/assets/og/og-bierkaart.jpg',
  });
}
