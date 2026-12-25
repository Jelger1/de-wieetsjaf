import { esc, html, picture } from '../lib/html.mjs';
import { pagina, paginakop, kruimelJsonLd } from '../templates/layout.mjs';

// Bron: vacaturebeeld op wieetsjaf.nl/vacatures (november 2026). Of hij op de site staat, bepaalt data/site.json → vacature.open
// (15-12-2026: geen vacatures). Dicht: de pagina zegt dat er nu geen vacatures zijn, staat niet in Google en niet in de sitemap.
// Feiten uit de oude vacature: 21+, ervaring in de bediening, affiniteit met speciaalbier, horeca-cao, training in speciaalbier, doorgroeien.
const VACATURE = {
  titel: 'Medewerker bediening met passie voor speciaalbier',
  intro: 'Gasten vragen ons vaak wat ze moeten kiezen: er zitten 19 tappunten aan de bar en in de walk-in fridge liggen meer dan 200 bieren. Daarom zoeken we iemand in de bediening die graag vertelt wat er in het glas zit, en weet welk bier bij welk gerecht past.',
  doen: ['Je ontvangt en bedient gasten, aan tafel, aan de bar en op het terras.', 'Je helpt gasten kiezen uit de bieren op de tap en in de walk-in fridge, en geeft een tip bij het eten.', 'Je draait mee op drukke avonden en bij evenementen.', 'Je denkt mee over het bieraanbod en over hoe we werken.'],
  jij: ['Je bent 21 jaar of ouder.', 'Je hebt ervaring in de bediening en houdt overzicht als het druk is.', 'Je hebt affiniteit met speciaalbier. De kennis kun je bij ons opdoen; nieuwsgierigheid is belangrijker.', 'Je praat makkelijk met gasten en werkt graag in een team.'],
  bieden: ['Salaris volgens de horeca-cao.', 'Training in speciaalbier: bierstijlen en bier-spijscombinaties.', 'Ruimte om je te ontwikkelen en door te groeien.', 'Een hecht team aan de Markt in Kerkrade.'],
};

function geenVacatures(ctx, kruimel) {
  const inhoud = html`
${paginakop(ctx, { titel: 'Werken bij Dé Wieëtsjaf', lead: 'Op dit moment hebben we geen vacatures.', kruimel })}
<section class="sectie--krap">
  <div class="container"><div class="proza stapel">
    <p>Komt er een plek vrij, dan zie je de vacature hier.</p>
    <p><a class="tekstlink" href="/over-ons/">Lees meer over Dé Wieëtsjaf</a></p>
  </div></div>
</section>`;
  return {
    pad: '/werken-bij/',
    geenSitemap: true,
    redirectDoel: true, // oude links (/vacatures/ e.d.) komen hier uit, niet op de homepage
    html: pagina(ctx, { pad: '/werken-bij/', titel: 'Werken bij Dé Wieëtsjaf', omschrijving: 'Op dit moment heeft Dé Wieëtsjaf in Kerkrade geen vacatures.', inhoud, noindex: true, jsonld: [kruimelJsonLd(ctx, kruimel)] }),
  };
}

export default function werkenBij(ctx) {
  const kruimel = [{ label: 'Werken bij', href: '/werken-bij/' }];
  if (!ctx.site.vacature?.open) return geenVacatures(ctx, kruimel);
  const v = VACATURE;
  const lijst = (titel, items) => `<div><h3>${esc(titel)}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`;
  const inhoud = html`
${paginakop(ctx, { titel: 'Werken bij Dé Wieëtsjaf', lead: 'We zoeken een medewerker bediening die graag over speciaalbier vertelt.', kruimel })}
<section class="sectie">
  <div class="container raster-7-5">
    <article class="proza stapel">
      <h2>${esc(v.titel)}</h2>
      <p class="lead">${esc(v.intro)}</p>
      <div class="vacature-lijsten">${lijst('Wat ga je doen', v.doen)}${lijst('Wie ben jij', v.jij)}${lijst('Wat bieden wij', v.bieden)}</div>
      <p>Interesse? Stuur een korte mail met wie je bent en waar je eerder hebt gewerkt. Vragen over de functie mag ook.</p>
      <p><a class="knop" href="mailto:${esc(ctx.site.email)}?subject=${encodeURIComponent(`Sollicitatie: ${v.titel}`)}">Mail naar ${esc(ctx.site.email)}</a></p>
    </article>
    ${picture('team-tap', { klasse: 'foto foto--45 foto--scheur', sizes: '(min-width: 48rem) 24rem, 90vw' })}
  </div>
</section>`;
  return pagina(ctx, {
    pad: '/werken-bij/',
    titel: 'Werken bij: medewerker bediening in Kerkrade',
    omschrijving: 'Vacature bij Dé Wieëtsjaf in Kerkrade: medewerker bediening die gasten helpt kiezen uit 19 tappunten en de walk-in fridge. Horeca-cao en training in speciaalbier.',
    inhoud,
    jsonld: [kruimelJsonLd(ctx, kruimel)],
  });
}
