// Afmeldpagina's voor de nieuwsbrief. De link in elke mail gaat naar de Supabase-functie nieuwsbrief-afmelden, die
// doorstuurt naar /nieuwsbrief/afmelden/?t=<token>. Pas na een klik op de knop wordt iemand afgemeld (virusscanners
// openen links automatisch). Nooit in de sitemap en nooit indexeerbaar.
import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop } from '../templates/layout.mjs';

function nieuwsbriefPagina(ctx, { slug, titel, lead, inhoud }) {
  const pad = `/nieuwsbrief/${slug}/`;
  return {
    pad, geenSitemap: true,
    html: pagina(ctx, {
      pad, titel, noindex: true, modules: ['nieuwsbrief'],
      omschrijving: 'Je inschrijving voor de nieuwsbrief van Dé Wieëtsjaf in Kerkrade beheren: afmelden of weer aanmelden.',
      inhoud: html`${paginakop(ctx, { titel: esc(titel), lead })}
<section class="sectie--krap"><div class="container"><div class="proza stapel">${inhoud}</div></div></section>`,
    }),
  };
}

export function paginas(ctx) {
  const endpoint = ctx.integraties.nieuwsbrief?.afmeldEndpoint;
  const mail = esc(ctx.site.email);
  const formulier = (actie, knop, klasse = 'knop') => `<form method="post" data-nieuwsbrief data-endpoint="${esc(endpoint)}" hidden>
  <input type="hidden" name="actie" value="${actie}">
  <button class="${klasse}" type="submit">${esc(knop)}</button>
</form>`;
  const zonderJs = `<noscript><p class="melding">Deze knop werkt alleen met JavaScript. Je kunt je ook afmelden door een mail te sturen naar <a href="mailto:${mail}?subject=Afmelden%20nieuwsbrief">${mail}</a>.</p></noscript>
<p class="melding melding--fout" data-nieuwsbrief-fout hidden>Deze link is niet compleet. Gebruik de link uit de mail opnieuw, of mail naar <a href="mailto:${mail}?subject=Afmelden%20nieuwsbrief">${mail}</a>.</p>`;
  const terug = '<p><a href="/">Naar de homepage</a></p>';

  return [
    nieuwsbriefPagina(ctx, {
      slug: 'afmelden', titel: 'Afmelden voor de nieuwsbrief',
      lead: 'Jammer dat je gaat! Bevestig hieronder, dan sturen we je geen nieuwsbrief meer.',
      inhoud: formulier('afmelden', 'Ja, meld me af') + zonderJs + '<p>Liever toch blijven? Sluit deze pagina, dan verandert er niets.</p>',
    }),
    nieuwsbriefPagina(ctx, {
      slug: 'afgemeld', titel: 'Je bent afgemeld',
      lead: 'Je ontvangt geen nieuwsbrief meer van Dé Wieëtsjaf. Je bent natuurlijk altijd welkom aan de Markt!',
      inhoud: '<h2>Per ongeluk afgemeld?</h2><p>Geen probleem, met één klik sta je er weer op.</p>' + formulier('aanmelden', 'Meld me weer aan', 'knop knop--rand') + terug,
    }),
    nieuwsbriefPagina(ctx, {
      slug: 'aangemeld', titel: 'Fijn dat je blijft!',
      lead: 'Je staat weer op de lijst. Je hoort van ons zodra er iets lekkers op het programma staat.',
      inhoud: terug,
    }),
    nieuwsbriefPagina(ctx, {
      slug: 'fout', titel: 'Deze link werkt niet',
      lead: 'We konden je inschrijving niet vinden of er ging iets mis.',
      inhoud: `<p>Stuur een mail naar <a href="mailto:${mail}?subject=Afmelden%20nieuwsbrief">${mail}</a> met het woord ‘Afmelden’, dan regelen we het voor je.</p>${terug}`,
    }),
  ];
}
