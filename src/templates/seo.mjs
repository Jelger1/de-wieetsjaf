// Structured data (schema.org). Alleen echte, geverifieerde gegevens; geen reviews of ratings.
import { schemaOpeningHours, schemaAfwijkend } from '../../js/modules/tijden.js';
import { vegVan } from './componenten.mjs';
import { MAKER } from './layout.mjs';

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
    address: {
      '@type': 'PostalAddress', streetAddress: s.adres.straat, postalCode: s.adres.postcode,
      addressLocality: s.adres.plaats, addressRegion: s.adres.regio, addressCountry: s.adres.land,
    },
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
  if (s.bereikbaarheid?.zaakRolstoel) j.amenityFeature = [{ '@type': 'LocationFeatureSpecification', name: 'Rolstoeltoegankelijk', value: true }];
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
