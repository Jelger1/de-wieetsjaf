// Structured data (schema.org). Alleen echte, geverifieerde gegevens; geen reviews of ratings.
import { schemaOpeningHours, schemaAfwijkend } from '../../js/modules/tijden.js';
import { vegVan } from './componenten.mjs';
import { MAKER } from './layout.mjs';

const kenmerk = (name, value = true) => ({ '@type': 'LocationFeatureSpecification', name, value });
const adres = (s) => ({
  '@type': 'PostalAddress', streetAddress: s.adres.straat, postalCode: s.adres.postcode,
  addressLocality: s.adres.plaats, addressRegion: s.adres.regio, addressCountry: s.adres.land,
});

// De twee ruimtes om te huren. Alles hieronder staat ook zichtbaar op de pagina zelf.
const RUIMTES = {
  zaal: (s) => ({
    pad: '/de-zaal/', type: 'EventVenue', naam: `De zaal van ${s.naam}`, personen: s.zaal.maxStaand, beeld: 'zaal-tafel',
    tekst: `Zaal te huur aan de Markt in Kerkrade, voor een feest, vergadering of repetitie. Zittend tot ${s.zaal.maxZittend} personen, staand tot ${s.zaal.maxStaand}. Met een eigen bar, een scherm en wifi. Eten kan ook.`,
    kenmerken: [kenmerk('Eigen bar'), kenmerk('Scherm'), kenmerk('Wifi'), kenmerk('Rolstoeltoegankelijk')],
  }),
  kluis: (s) => ({
    pad: '/de-kluis/', type: ['MeetingRoom', 'EventVenue'], naam: `De Kluis van ${s.naam}`, personen: s.kluis.maxPersonen, beeld: 'kluis-hek',
    tekst: `Vergaderruimte in een oude bankkluis in Kerkrade, ook voor een proeverij, een besloten etentje of een feest. Tot ${s.kluis.maxPersonen} personen. Met scherm, speakers, wifi en airco.`,
    kenmerken: [kenmerk('Scherm'), kenmerk('Speakers'), kenmerk('Wifi'), kenmerk('Airco'), kenmerk('Rolstoeltoegankelijk', s.bereikbaarheid.kluisRolstoel)],
  }),
};
function ruimte(ctx, id) {
  const s = ctx.site, r = RUIMTES[id](s);
  return {
    '@type': r.type, '@id': `${ctx.basisUrl}${r.pad}#ruimte`, name: r.naam, description: r.tekst, url: `${ctx.basisUrl}${r.pad}`,
    image: `${ctx.basisUrl}/assets/images/${r.beeld}-800.webp`, address: adres(s), telephone: s.telefoon.e164,
    maximumAttendeeCapacity: r.personen, amenityFeature: r.kenmerken,
    containedInPlace: { '@type': ['Restaurant', 'BarOrPub'], '@id': `${ctx.basisUrl}/#restaurant`, name: s.naam, url: `${ctx.basisUrl}/` },
  };
}
export const ruimteJsonLd = (ctx, id) => ({ '@context': 'https://schema.org', ...ruimte(ctx, id) });

export function restaurantJsonLd(ctx) {
  const s = ctx.site;
  const j = {
    '@context': 'https://schema.org',
    '@type': ['Restaurant', 'BarOrPub'],
    '@id': `${ctx.basisUrl}/#restaurant`,
    name: s.naam,
    alternateName: s.naamZonderAccenten,
    description: s.omschrijving,
    url: `${ctx.basisUrl}/`,
    telephone: s.telefoon.e164,
    email: s.email,
    foundingDate: String(s.sinds),
    image: [`${ctx.basisUrl}/assets/images/interieur-bar-800.webp`, `${ctx.basisUrl}/assets/images/interieur-neon-800.webp`],
    logo: `${ctx.basisUrl}/assets/brand/apple-touch-icon.png`,
    address: adres(s),
    geo: { '@type': 'GeoCoordinates', latitude: s.geo.lat, longitude: s.geo.lng },
    openingHoursSpecification: schemaOpeningHours(ctx.tijden),
    ...(schemaAfwijkend(ctx.tijden, ctx.vandaag).length ? { specialOpeningHoursSpecification: schemaAfwijkend(ctx.tijden, ctx.vandaag) } : {}),
    servesCuisine: ['Nederlands', 'Limburgs', 'Internationaal'],
    ...(s.prijsklasse ? { priceRange: s.prijsklasse } : {}),
    acceptsReservations: 'True',
    hasMenu: `${ctx.basisUrl}/menukaart/`,
    sameAs: [s.social.instagram, s.social.facebook, s.social.untappd],
    potentialAction: {
      '@type': 'ReserveAction',
      target: { '@type': 'EntryPoint', urlTemplate: ctx.integraties.reserveren.guestplan.directeLink, inLanguage: 'nl', actionPlatform: ['https://schema.org/DesktopWebPlatform', 'https://schema.org/MobileWebPlatform'] },
      result: { '@type': 'FoodEstablishmentReservation', name: `Tafel reserveren bij ${s.naam}` },
    },
  };
  j.amenityFeature = [...(s.bereikbaarheid?.zaakRolstoel ? [kenmerk('Rolstoeltoegankelijk')] : []), kenmerk('Terras')];
  j.containsPlace = Object.keys(RUIMTES).map((id) => { const r = ruimte(ctx, id); return { '@type': r['@type'], '@id': r['@id'], name: r.name, url: r.url, maximumAttendeeCapacity: r.maximumAttendeeCapacity }; });
  if (s.juridisch.statutaireNaam) j.legalName = s.juridisch.statutaireNaam;
  if (s.juridisch.kvkNummer) j.identifier = { '@type': 'PropertyValue', propertyID: 'KvK', value: s.juridisch.kvkNummer };
  if (s.juridisch.btwId) j.vatID = s.juridisch.btwId;
  return j;
}

// De website zelf: sitenaam voor Google, met het restaurant als uitgever en JelgersDesign als maker.
export function websiteJsonLd(ctx) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${ctx.basisUrl}/#website`,
    url: `${ctx.basisUrl}/`,
    name: ctx.site.naam,
    alternateName: ctx.site.naamZonderAccenten,
    inLanguage: 'nl',
    publisher: { '@id': `${ctx.basisUrl}/#restaurant` },
    creator: {
      '@type': 'Organization',
      name: MAKER.naam,
      url: MAKER.url,
      founder: { '@type': 'Person', name: MAKER.persoon },
    },
  };
}

export function menuJsonLd(ctx, { menu = ctx.menu, naam = 'Menukaart', pad = '/menukaart/' } = {}) {
  const sectie = (k) => ({
    '@type': 'MenuSection',
    name: k.titel,
    ...(k.tijden ? { description: k.tijden } : {}),
    hasMenuItem: k.groepen.flatMap((g) => (g.items || []).map((i) => {
      // Twee prijzen (glas en fles, klein en normaal) zijn twee aanbiedingen met een naam
      const aanbod = (prijs, name) => ({ '@type': 'Offer', ...(name ? { name } : {}), price: prijs.toFixed(2), priceCurrency: 'EUR' });
      const prijzen = i.prijzen?.map((p) => aanbod(p.prijs, p.label));
      return {
        '@type': 'MenuItem', name: i.naam, ...(i.omschrijving ? { description: i.omschrijving } : {}),
        ...(prijzen || i.prijs != null ? { offers: prijzen || aanbod(i.prijs) } : {}),
        ...(vegVan(i) === 'V' ? { suitableForDiet: 'https://schema.org/VegetarianDiet' } : {}),
      };
    })),
  });
  return {
    '@context': 'https://schema.org', '@type': 'Menu', name: `${naam} ${ctx.site.naam}`,
    url: `${ctx.basisUrl}${pad}`, inLanguage: 'nl', hasMenuSection: menu.kaarten.map(sectie),
  };
}
