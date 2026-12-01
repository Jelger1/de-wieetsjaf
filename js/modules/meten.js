// Meetpunten voor conversies, klaargezet maar standaard zonder effect.
// - Er wordt NIETS verstuurd of opgeslagen zolang er geen meettool is.
// - Komt er later (na toestemming, via het consent-mechanisme) Google Tag Manager of een andere tool die
//   window.dataLayer aanmaakt, dan krijgt die deze gebeurtenissen vanzelf binnen.
// - Andere scripts kunnen luisteren naar het DOM-event 'wieetsjaf:meting'.
// Let op: 'reserveer_klik' en 'reserveer_venster_open' zijn GEEN afgeronde reserveringen. Die meet alleen
// Guestplan zelf (zie docs/05-guestplan-integratie.md).
// Overzicht van alle gebeurtenissen: docs/09-beheerhandleiding.md, 'Meten'.

export function meet(actie, gegevens = {}) {
  const detail = { event: 'wieetsjaf_meting', actie, pagina: location.pathname, ...gegevens };
  document.dispatchEvent(new CustomEvent('wieetsjaf:meting', { detail }));
  if (Array.isArray(window.dataLayer)) window.dataLayer.push(detail);
}

export function initMeten() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a, button');
    if (!a) return;
    const bron = a.dataset.bron || a.closest('[data-meetzone]')?.dataset.meetzone || '';
    const href = a.getAttribute('href') || '';
    if (a.dataset.meet) meet(a.dataset.meet, { bron });
    else if (a.hasAttribute('data-reserveer')) meet('reserveer_klik', { bron, dienst: a.dataset.service || '' });
    else if (href.startsWith('tel:')) meet('bel_klik', { bron });
    else if (href.startsWith('mailto:')) meet('mail_klik', { bron });
    else if (/google\.[a-z.]+\/maps|maps\.app\.goo\.gl/.test(href)) meet('route_klik', { bron });
    else if (/\/arrangementen\/[^/]+\/|\/high-wine\/|\/agenda\/beermonday\//.test(href)) meet('arrangement_interesse', { doel: href, bron });
    else if (/\/menukaart\/|\/bierkaart\//.test(href)) meet('kaart_klik', { doel: href, bron });
  }, { capture: true });
  const p = location.pathname;
  if (/\/(menukaart|bierkaart)\/$/.test(p)) meet('kaart_bekeken', { kaart: p.replaceAll('/', '') });
}
