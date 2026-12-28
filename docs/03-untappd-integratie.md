# 03 · De bierkaart uit Untappd

*Bijgewerkt op 28 december 2026: de koppeling met de API werkt. API-documentatie: https://docs.business.untappd.com/.*

De zaak werkt de bieren **alleen in Untappd for Business** bij. De site neemt ze vanzelf over: de tap, de fridge, prijzen, percentages en etiketten. In het beheer van de site hoeft niemand iets te doen.

## Hoe snel staat een wissel op de site?

- **Op `/bierkaart/`: binnen een minuut.** Bij elk bezoek vraagt de pagina of er iets veranderd is, en ook als je naar het tabblad terugkomt (hooguit één keer per minuut).
- **Op de rest van de site** (aantallen op de homepage, de fridge, Google): binnen ongeveer 10 tot 15 minuten, met de gewone ronde van GitHub.
- Het werkt zonder laptop: alles draait bij Cloudflare en GitHub.

## Hoe het werkt

```
Untappd for Business ──(sleutel die alleen kan lezen)──► /api/bierkaart bij Cloudflare ──► de pagina /bierkaart/ (js/modules/bierkaart.js)
                                                                  └──────────────────────► de bouw van de site (scripts/inhoud-ophalen.mjs)
```

1. De server vraagt eerst een korte lijst: welke menu's zijn er, en wanneer zijn ze veranderd? Alleen van een menu dat veranderd is, haalt hij de bieren op. Een menu blijft hooguit 30 minuten bewaard, een leeg menu 1 minuut. Er gaat ongeveer één korte vraag per minuut naar Untappd, en alleen als er iemand op de bierkaart kijkt.
2. De bouw zet de hele lijst in de pagina. Die staat er dus ook zonder JavaScript, en Google ziet alle bieren.
3. Hapert Untappd, dan blijft de laatste lijst staan. Een halve lijst (geen tap of geen fridge) nemen we nooit over.
4. Elke ochtend om 04.00 uur kijkt GitHub of de koppeling nog werkt (taak `bierkaart` in `.github/workflows/github-pages.yml`). Werkt hij niet, dan krijgt JelgersDesign een mail van GitHub.

| Bestand | Wat het doet |
|---|---|
| `api/lib/untappd.mjs` | haalt de menu's op bij Untappd en onthoudt ze |
| `functions/api/bierkaart.js` | het adres `/api/bierkaart` bij Cloudflare |
| `js/lib/bier-regels.js` | van Untappd naar onze vorm: stijlen, plaatsen, maten en ‘Nieuw’ (korter dan 14 dagen op de kaart) |
| `js/lib/bier-html.js` | de regels op de pagina; de bouw en de browser gebruiken dezelfde |
| `js/modules/bierkaart.js` | kijkt bij elk bezoek of er iets gewisseld is |
| `scripts/inhoud-ophalen.mjs` | haalt de bieren op voor de bouw en ziet of er opnieuw gebouwd moet worden |
| `scripts/bier-etiketten.mjs` | zet de etiketten van de tapbieren op onze eigen server |
| `scripts/untappd-sync.mjs` | ververst `data/bierkaart.json` (lokale preview, tests en vangnet); draait alleen met de hand: `npm run untappd:sync` |

## In Untappd

- **Alles wat gepubliceerd is, komt op de site.** Een concept, een menu dat niet gepubliceerd is, een verborgen bier of een kopje dat niet openbaar is, niet.
- **Tapnummer invullen** bij elk tapbier. Aan de tapnummers herkent de site welk menu de tap is.
- **Prijzen:** in de fridge staat bij elk bier een prijs. Op de tap nog niet: vult de zaak ze in Untappd in, dan staan ze vanzelf op de site. Ontbreekt er in de fridge een prijs, dan staat er ‘Vraag de prijs’.
- **Percentage:** staat er in het menu 0%, dan toont de site het percentage dat Untappd zelf kent. Weet Untappd het ook niet, dan staat er niets.
- **Sanctus Fusion, Mordax en Equinox:** stijl en percentage komen uit `SANCTUS` in `js/lib/bier-regels.js`, want in Untappd staat Fusion op 7,4% in plaats van 7,5%.

Menu's op 28-12-2026 (location-ID **22030**): `Tap bieren` 238509 (19), `Beerfridge` 238512 (188), `Beerfridge` met Limburgse bieren 266162 (47), `Op = Op` 238510 (9). Het concept `Beermonday inchecken!` 238955 komt niet op de site.

## De sleutel

- Alleen een sleutel die kan **lezen**. Hij staat als geheim bij Cloudflare en in `.env` op de computer van JelgersDesign. Nooit in git, de pagina's of een chat.
- Cloudflare: Workers & Pages → **wieetsjaf** → Settings → Variables and Secrets → Production: `UNTAPPD_API_EMAIL`, `UNTAPPD_API_TOKEN` en `UNTAPPD_LOCATION_ID` (sinds 28-12-2026).

**Nieuwe sleutel nodig?**

1. Log in op business.untappd.com met het hoofdaccount van de zaak (Premium).
2. Settings → API Access Tokens → maak een token dat alleen kan lezen (*Read only*).
3. Zet hem bij Cloudflare (zie hierboven) en in `.env`. Een nieuwe waarde werkt pas na de volgende publicatie: start in GitHub onder Actions de workflow, of wacht tot 04.00 uur.
4. Open `https://www.wieetsjaf.nl/api/bierkaart`. Begint het antwoord met `{"status":"ok"`, dan werkt het. `niet-ingesteld` = een instelling ontbreekt, `geen toegang` = de sleutel klopt niet.

## Goed om te weten

- Het gratis pakket van Cloudflare geeft elke vraag 10 ms rekentijd (https://developers.cloudflare.com/workers/platform/limits/). De fridge is ruim 700 kB. Daarom halen we alleen op wat veranderd is, en rekent `dag()` in `bier-regels.js` de datum zelf uit.
- Bezoekers halen niets rechtstreeks bij Untappd op: geen cookies en geen pixel. Vroeger stond hier de iframe van Untappd.
- Namen en teksten uit Untappd worden opgeschoond en nooit als html getoond.

## Tests

`tests/unit/untappd.test.mjs` (ophalen, onthouden, storingen, de sleutel lekt niet, prijzen, stijlen, tap en fridge) en `tests/e2e/bierkaart.spec.mjs` (de pagina, zoeken, een wissel tijdens het lezen, zonder JavaScript). Untappd wordt daar nagebootst.
