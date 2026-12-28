// Meetpunten voor conversies, klaargezet maar standaard zonder effect.
// - Er wordt NIETS verstuurd of opgeslagen zolang er geen meettool is.
// - Komt er later (na toestemming, via het consent-mechanisme) Google Tag Manager of een andere tool die
//   window.dataLayer aanmaakt, dan krijgt die deze gebeurtenissen vanzelf binnen.
// - Andere scripts kunnen luisteren naar het DOM-event 'wieetsjaf:meting'.
// Let op: 'reserveer_klik' en 'reserveer_venster_open' zijn GEEN afgeronde reserveringen. Een afgeronde
// reservering meldt de Guestplan-widget zelf met het browser-event 'guestplan:booking-created' op window
// (https://docs.guestplan.com/#/analytics); dat wordt hier 'reservering_afgerond'. Daarin zitten geen
// naam of contactgegevens: alleen dienst, aantal personen, datum/tijd en bij een aanbetaling het bedrag (euro).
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
    else if (/\/(menukaart|drankenkaart|bierkaart)\//.test(href)) meet('kaart_klik', { doel: href, bron });
  }, { capture: true });
  window.addEventListener('guestplan:booking-created', (e) => {
    const d = e.detail || {};
    meet('reservering_afgerond', {
      dienst: String(d.service || ''),
      personen: Number(d.partySize) || 0,
      ...(Number(d.amount) > 0 ? { bedrag: Number(d.amount), valuta: String(d.currency || 'EUR') } : {}),
    });
  });
  const p = location.pathname;
  if (/\/(menukaart|drankenkaart|bierkaart)\/$/.test(p)) meet('kaart_bekeken', { kaart: p.replaceAll('/', '') });
}
