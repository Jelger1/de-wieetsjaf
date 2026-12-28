import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd, reserveerKnop } from '../templates/layout.mjs';
import { rondkijken } from '../templates/rondkijken.mjs';
import { fotoLink } from '../templates/fotos.mjs';

// Landingspagina voor het onderdeel dat alleen Dé Wieëtsjaf heeft. Bronnen: menukaart 2026 (pagina 1 en 2:
// 'Stap de fridge gerust binnen', 'meer dan 200 bieren en 50 wijnen', 'groot aanbod trappistenbieren',
// 'wisseltaps & seizoensbieren') en de teamfoto's in de fridge. Welke bieren er nu liggen, houdt de zaak bij in Untappd:
// die lijst staat op /bierkaart/. Hier staat alleen het aantal.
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

<section class="sectie rondkijken-sectie" id="rondkijken" aria-labelledby="rondkijken-titel">
  <div class="container">
    <h2 id="rondkijken-titel">Kijk rond in de fridge</h2>
    ${rondkijken(ctx, 'fridge', { laden: 'eager', prioriteit: true })}
  </div>
</section>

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
      ${fotoLink('team-fridge', { klasse: 'foto foto--45 foto--scheur', sizes: '(min-width: 64rem) 26rem, 90vw' })}
    </div>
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
        <p>Je vindt er veel trappisten, maar ook frisse witbieren, volle donkere bieren en bittere IPA’s. Nieuwe en seizoensbieren komen er regelmatig bij.</p>
        <p>Moet je nog rijden? Er zijn ook alcoholvrije bieren. En wil je iets van hier proeven, dan kies je uit tientallen bieren uit Limburg.</p>
      </div>
      <div class="fridge-aanbod__kolom">
        <h3>Wijn</h3>
        <p>Ook voor een fles wijn loop je de fridge in. Er liggen er twee met onze eigen naam: de Cuvée Dé Wieëtsjaf in rood (Pinot Noir en Cabernet Sauvignon) en in wit (Chardonnay).</p>
      </div>
      <div class="fridge-aanbod__kolom">
        <h3>Wat ligt er nu?</h3>
        <p>Op dit moment staan er <strong>${ctx.bieren.fridge.aantal} bieren</strong> op onze lijst. Je vindt ze allemaal op de <a href="/bierkaart/#fridge">bierkaart</a>, met de prijs erbij.</p>
      </div>
    </div>
    <ul class="fridge-galerij">
      ${['fridge-wijnkist', 'fridge-wijnwand', 'bierfles'].map((k) => `<li>${fotoLink(k, { klasse: 'foto foto--45', sizes: '(min-width: 48rem) 26rem, 45vw' })}</li>`)}
    </ul>
  </div>
</section>

<section class="sectie--krap vlak fridge-cta" data-meetzone="fridge-cta">
  <div class="container"><div class="fridge-cta__binnen">
    <p class="kop kop-3">Kom kiezen</p>
    <p>Je hoeft niet te reserveren om de fridge in te lopen. Wil je zeker zijn van een tafel, voor een borrel of om te eten? Reserveer dan.</p>
    <div class="knoppen">${reserveerKnop(ctx, { bron: 'walk-in-fridge' })}<a class="knop knop--rand" href="/contact/#openingstijden">Openingstijden</a></div>
    <p class="klein nix"><img src="/assets/brand/nix18-grijs.svg" alt="NIX18" width="88" height="24"> <span>We schenken geen alcohol aan jongeren onder de 18 jaar.</span></p>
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
