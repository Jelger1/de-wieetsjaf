// Pagina's voor de nieuwsbrief. Nooit in de sitemap en nooit indexeerbaar.
// - Afmelden: de link in elke mail gaat naar de Supabase-functie nieuwsbrief-afmelden, die doorstuurt naar
//   /nieuwsbrief/afmelden/?t=<token>. Pas na een klik op de knop wordt iemand afgemeld (virusscanners openen links automatisch).
// - Aanmelden (double opt-in): de bevestigingsmail linkt naar /nieuwsbrief/bevestigen/?a=<code>. Ook daar pas na een klik
//   op de knop; de functie nieuwsbrief-aanmelden stuurt daarna door naar /nieuwsbrief/welkom/ of /nieuwsbrief/verlopen/.
import { esc, html } from '../lib/html.mjs';
import { pagina, paginakop } from '../templates/layout.mjs';
import { nieuwsbriefEndpoint } from '../templates/nieuwsbrief.mjs';

function nieuwsbriefPagina(ctx, { slug, titel, lead, inhoud, redirectDoel }) {
  const pad = `/nieuwsbrief/${slug}/`;
  return {
    pad, geenSitemap: true, redirectDoel,
    html: pagina(ctx, {
      pad, titel, noindex: true, modules: ['nieuwsbrief'],
      omschrijving: 'Je inschrijving voor de nieuwsbrief van Dé Wieëtsjaf in Kerkrade: bevestigen, afmelden of weer aanmelden.',
      inhoud: html`${paginakop(ctx, { titel: esc(titel), lead })}
<section class="sectie--krap"><div class="container"><div class="proza stapel">${inhoud}</div></div></section>`,
    }),
  };
}

export function paginas(ctx) {
  const endpoint = ctx.integraties.nieuwsbrief?.afmeldEndpoint;
  const mail = esc(ctx.site.email);
  const formulier = (actie, knop, { klasse = 'knop', uitleg = '' } = {}) => `<form method="post" data-nieuwsbrief data-endpoint="${esc(endpoint)}" hidden>
  ${uitleg && `<p>${esc(uitleg)}</p>`}
  <input type="hidden" name="actie" value="${actie}">
  <button class="${klasse}" type="submit">${esc(knop)}</button>
</form>`;
  const zonderJs = `<noscript><p class="melding">Deze knop werkt alleen met JavaScript. Je kunt je ook afmelden door een mail te sturen naar <a href="mailto:${mail}?subject=Afmelden%20nieuwsbrief">${mail}</a>.</p></noscript>
<p class="melding melding--fout" data-nieuwsbrief-fout hidden>Deze link werkt niet (meer). Mail naar <a href="mailto:${mail}?subject=Afmelden%20nieuwsbrief">${mail}</a>, dan halen we je van de lijst.</p>`;
  const terug = '<p><a href="/">Naar de homepage</a></p>';

  return [
    nieuwsbriefPagina(ctx, {
      slug: 'afmelden', titel: 'Afmelden voor de nieuwsbrief',
      lead: 'Jammer dat je gaat!',
      redirectDoel: true, // afmeldlinks in mails van vóór deze site (/nieuwsbrief-afmelden/) komen hier uit
      inhoud: formulier('afmelden', 'Ja, meld me af', { uitleg: 'Klik op de knop, dan sturen we je geen nieuwsbrief meer.' }) + zonderJs + '<p>Liever toch blijven? Sluit deze pagina, dan verandert er niets.</p>',
    }),
    nieuwsbriefPagina(ctx, {
      slug: 'afgemeld', titel: 'Je bent afgemeld',
      lead: 'Je ontvangt geen nieuwsbrief meer van Dé Wieëtsjaf. Je bent natuurlijk altijd welkom aan de Markt!',
      inhoud: '<h2>Per ongeluk afgemeld?</h2><p>Geen probleem, met één klik sta je er weer op.</p>' + formulier('aanmelden', 'Meld me weer aan', { klasse: 'knop knop--rand' }) + terug,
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
    nieuwsbriefPagina(ctx, {
      slug: 'bevestigen', titel: 'Bevestig je aanmelding',
      lead: 'Nog één klik, dan sta je op de lijst voor de nieuwsbrief van Dé Wieëtsjaf.',
      inhoud: `<form method="post" data-nieuwsbrief="bevestigen" data-endpoint="${esc(nieuwsbriefEndpoint(ctx))}" hidden>
  <input type="hidden" name="a" value="">
  <button class="knop" type="submit">Ja, meld me aan</button>
</form>
<noscript><p class="melding">Deze knop werkt alleen met JavaScript. Je kunt je ook aanmelden door een mail te sturen naar <a href="mailto:${mail}?subject=Aanmelden%20nieuwsbrief">${mail}</a>.</p></noscript>
<p class="melding melding--fout" data-nieuwsbrief-fout hidden>Deze link is niet compleet. Gebruik de link uit de mail opnieuw, of <a href="/over-ons/#nieuwsbrief">meld je opnieuw aan</a>.</p>
<p>Toch geen nieuwsbrief? Sluit deze pagina, dan gebeurt er niets.</p>`,
    }),
    nieuwsbriefPagina(ctx, {
      slug: 'welkom', titel: 'Welkom op de lijst!',
      lead: 'Je bent aangemeld voor de nieuwsbrief. Je hoort van ons zodra er iets nieuws op het programma staat.',
      inhoud: '<p>Afmelden kan altijd, met de link onderaan elke nieuwsbrief.</p><div class="knoppen"><a class="knop" href="/agenda/">Bekijk de agenda</a><a class="knop knop--rand" href="/">Naar de homepage</a></div>',
    }),
    nieuwsbriefPagina(ctx, {
      slug: 'verlopen', titel: 'Deze link werkt niet meer',
      lead: 'De link in de mail is verlopen of niet compleet. Meld je gewoon opnieuw aan, dan sturen we je een nieuwe mail.',
      inhoud: '<div class="knoppen"><a class="knop" href="/over-ons/#nieuwsbrief">Opnieuw aanmelden</a></div>' + terug,
    }),
  ];
}
