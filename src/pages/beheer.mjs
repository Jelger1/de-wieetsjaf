// /beheer/: hier beheert het team van Dé Wieëtsjaf zelf de agenda, Beermonday, de arrangementen, de menukaart en de openingstijden. Eén losse pagina zonder kop en voet
// van de site; de app (js/beheer/app.js) tekent alles na het inloggen. Nooit in de sitemap, nooit indexeerbaar.
// In deze HTML staat niets geheims: alleen de publieke (publishable) sleutel van Supabase. Wat iemand mag, regelt de
// database met Row Level Security (zie supabase/beheer/001-beheer.sql).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc, woordmerk, alleBeelden } from '../lib/html.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export default function beheer(ctx) {
  const sb = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/supabase.json'), 'utf8'));
  const config = {
    supabaseUrl: sb.url,
    publishableKey: sb.publishableKey,
    functie: sb.functie,
    basis: ctx.basisUrl,
    fotos: alleBeelden(),
    // Indeling van de menukaart en de drankenkaart (welke groep op welke kaart); de gerechten en drankjes zelf komen uit de database
    menukaart: [...ctx.menu.kaarten, ...ctx.dranken.kaarten.map((k) => ({ ...k, drank: true }))].map((k) => ({ id: k.id, titel: k.titel, ...(k.drank ? { drank: true } : {}), groepen: k.groepen.map((g) => ({ id: g.id, titel: g.titel, ...(g.ref ? { ref: g.ref } : {}), ...(g.prijzen ? { plankje: true } : {}) })) })),
    menuPdf: Boolean(ctx.menu.pdf?.pad), // staat de papieren kaart nu als pdf op de site?
    versie: ctx.versie,
  };
  const v = ctx.versie;
  const html = `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Beheer | ${esc(ctx.site.naam)}</title>
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#11271b">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/bebas-neue.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/beheer.css?v=${v}">
<script type="application/json" id="beheer-config">${JSON.stringify(config).replace(/</g, '\\u003c')}</script>
<script src="/js/beheer/vendor/supabase.js?v=${v}" defer></script>
<script type="module" src="/js/beheer/app.js?v=${v}"></script>
</head>
<body class="beheer">
<div id="app"><p class="laden" role="status"><span class="spinner" aria-hidden="true"></span>&nbsp; Even laden…</p></div>
<noscript><p class="melding melding--fout" style="margin:2rem">Het beheer werkt alleen met JavaScript aan. Zet JavaScript aan in je browser, of gebruik een andere browser.</p></noscript>
<template id="logo-sjabloon">${woordmerk('logo')}</template>
</body>
</html>
`;
  return { pad: '/beheer/', html, geenSitemap: true };
}
