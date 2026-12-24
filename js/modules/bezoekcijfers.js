// Bezoekcijfers met Cloudflare Web Analytics: telt paginaweergaven, zonder cookies en zonder iets in de browser op te
// slaan. Alleen op de echte site (data/integraties.json → bezoekcijfers.host), dus niet lokaal, in tests of op de
// testadressen. Het script van Cloudflare laat alles achter het vraagteken in een adres weg (nagekeken 24-12-2026).
export function initBezoekcijfers(cfg) {
  if (!cfg?.token || location.hostname !== cfg.host) return;
  if (location.pathname.startsWith('/nieuwsbrief/')) return; // pagina's achter een persoonlijke link: niet meten
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.dataset.cfBeacon = JSON.stringify({ token: cfg.token, spa: false });
  document.head.append(s);
}
