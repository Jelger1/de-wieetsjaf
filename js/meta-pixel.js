// Meta Pixel van Dé Wieëtsjaf (Facebook- en Instagram-advertenties).
// Dit bestand laadt NOOIT vanzelf. De pagina bevat het als <script type="text/plain" data-consent="marketing">,
// en js/modules/consent.js zet het pas aan nadat de bezoeker 'Marketing' heeft geaccepteerd. Trekt hij dat in,
// dan wist consent.js de cookies (_fbp, _fbc) en herlaadt de pagina, zodat de pixel stopt.
// - Alleen op de domeinen uit data/integraties.json → metaPixel.domeinen (niet op test- en previewadressen).
// - Geen automatische metingen van Meta (autoConfig uit) en geen persoonsgegevens: alleen de gebeurtenissen
//   hieronder, met hooguit een korte omschrijving (bron, kaart, soort aanvraag). Nooit naam, mail of telefoon.
// - De meetpunten komen uit js/modules/meten.js (DOM-event 'wieetsjaf:meting'). Overzicht: docs/09, 'Meta Pixel'.
(() => {
  const script = document.currentScript;
  const id = script?.dataset.pixel;
  const domeinen = (script?.dataset.domeinen || '').split(',').map((d) => d.trim()).filter(Boolean);
  if (!id || window.fbq) return;
  if (domeinen.length && !domeinen.includes(location.hostname)) {
    console.info(`Meta Pixel staat alleen aan op ${domeinen.join(', ')}.`);
    return;
  }

  // De standaard laadcode van Meta, als los bestand: de beveiligingsheader (CSP) staat geen losse inline scripts toe.
  const fbq = function () {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
    else fbq.queue.push(arguments);
  };
  window.fbq = fbq;
  if (!window._fbq) window._fbq = fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.disablePushState = true; // elke pagina telt één keer: een sprong binnen de pagina (Lunch, Diner) is geen nieuw bezoek
  fbq.queue = [];
  const laad = document.createElement('script');
  laad.async = true;
  laad.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.append(laad);

  fbq('set', 'autoConfig', false, id); // Meta mag niet zelf knoppen en formulieren gaan meten
  fbq('init', id); // zonder 'advanced matching': er gaan geen e-mailadressen of namen mee
  fbq('track', 'PageView');

  const kort = (t) => String(t ?? '').slice(0, 60);
  // Onze meetpunten → gebeurtenissen van Meta. Standaardgebeurtenissen waar ze kloppen, anders een eigen naam.
  // Een klik op reserveren is nog géén reservering (InitiateCheckout). Een afgeronde reservering in de
  // Guestplan-widget wordt Schedule, met de aanbetaling als waarde als die er is.
  const naarMeta = {
    kaart_bekeken: (d) => ['track', 'ViewContent', { content_name: kort(d.kaart), content_category: 'kaart' }],
    bel_klik: () => ['track', 'Contact', { content_name: 'bellen' }],
    mail_klik: () => ['track', 'Contact', { content_name: 'mailen' }],
    route_klik: () => ['track', 'FindLocation', {}],
    aanvraag_verstuurd: (d) => ['track', 'Lead', { content_name: kort(d.doel || 'aanvraag'), content_category: kort(d.soort) }],
    nieuwsbrief_aanmelding: () => ['track', 'CompleteRegistration', { content_name: 'nieuwsbrief' }],
    reserveer_klik: (d) => ['track', 'InitiateCheckout', {
      content_category: 'reservering',
      content_name: kort(d.bron),
      ...(d.dienst ? { content_ids: [kort(d.dienst)] } : {}),
    }],
    reservering_afgerond: (d) => ['track', 'Schedule', {
      content_category: 'reservering',
      content_name: kort(d.dienst || 'reservering'),
      ...(d.personen ? { personen: d.personen } : {}),
      ...(d.bedrag ? { value: d.bedrag, currency: kort(d.valuta || 'EUR') } : {}),
    }],
    reserveer_venster_open: (d) => ['trackCustom', 'ReserveringGeopend', { bron: kort(d.bron), dienst: kort(d.dienst) }],
    arrangement_interesse: (d) => ['trackCustom', 'ArrangementBekeken', { pagina: kort(d.doel) }],
  };
  document.addEventListener('wieetsjaf:meting', (e) => {
    const omzetten = naarMeta[e.detail?.actie];
    if (omzetten) fbq(...omzetten(e.detail));
  });
  // meten.js meet een kaartpagina al bij het laden, dus vóór de toestemming. Dan hier alsnog, voor deze pagina.
  const kaart = location.pathname.match(/\/(menukaart|drankenkaart|bierkaart)\/$/);
  if (kaart) fbq(...naarMeta.kaart_bekeken({ kaart: kaart[1] }));
})();
