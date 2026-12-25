// Toestemmingsmechanisme voor niet-noodzakelijke scripts.
// Aan of uit: data/integraties.json → consent.actief. Scripts die toestemming nodig hebben, voeg je zó toe:
//   <script type="text/plain" data-consent="marketing" data-src="https://…"></script>
// Zo’n script wordt pas uitgevoerd na toestemming voor die categorie. Weigeren is even makkelijk als accepteren,
// niets staat vooraf aan, en via ‘Cookievoorkeuren’ in de voet kan de bezoeker zijn keuze altijd wijzigen.
const SLEUTEL = 'wieetsjaf-toestemming';

function lees(versie) {
  try {
    const v = JSON.parse(localStorage.getItem(SLEUTEL) || 'null');
    return v && v.versie === versie ? v : null;
  } catch { return null; }
}

function bewaar(versie, keuzes) {
  const v = { versie, keuzes, datum: new Date().toISOString() };
  try { localStorage.setItem(SLEUTEL, JSON.stringify(v)); } catch { /* opslag geblokkeerd: keuze geldt voor dit bezoek */ }
  return v;
}

function activeer(keuzes) {
  document.querySelectorAll('script[type="text/plain"][data-consent]').forEach((oud) => {
    if (!keuzes[oud.dataset.consent] || oud.dataset.geactiveerd) return;
    const s = document.createElement('script');
    for (const { name, value } of oud.attributes) if (!['type', 'data-consent', 'data-src'].includes(name)) s.setAttribute(name, value);
    if (oud.dataset.src) s.src = oud.dataset.src; else s.textContent = oud.textContent;
    oud.dataset.geactiveerd = 'true';
    oud.after(s);
  });
}

function maakDialoog(cfg, huidig, klaar) {
  const d = document.createElement('dialog');
  d.className = 'toestemming donker';
  d.setAttribute('aria-labelledby', 'toestemming-titel');
  // Eén soort cookies: dan is het één vraag met twee knoppen, en staat in de tekst zelf waarvoor ze zijn.
  // Bij meer soorten kun je ook per soort kiezen.
  const [een, ...meer] = cfg.categorieen;
  const vinkjes = !meer.length ? '' : cfg.categorieen.map((c) => `
    <label class="toestemming__keuze"><input type="checkbox" name="${c.id}" ${huidig?.keuzes?.[c.id] ? 'checked' : ''}>
      <span><strong>${c.naam}</strong><br><span class="klein">${c.uitleg}</span></span></label>`).join('');
  const waarvoor = meer.length ? 'We gebruiken alleen extra cookies als jij dat goedvindt.' : een.vraag || `We gebruiken alleen extra cookies als jij dat goedvindt. ${een.uitleg}`;
  const nu = huidig && !meer.length ? `<p>Je keuze is nu: <strong>${huidig.keuzes[een.id] ? 'accepteren' : 'weigeren'}</strong>.</p>` : '';
  d.innerHTML = `
    <form method="dialog" class="toestemming__form">
      <h2 id="toestemming-titel" class="kop-3" tabindex="-1" autofocus>Cookies en metingen</h2>
      <p>${waarvoor} Je kunt je keuze altijd wijzigen via ‘Cookievoorkeuren’ onderaan de pagina. <a href="/cookies/">Meer uitleg</a>.</p>
      ${nu}${vinkjes && `<details class="toestemming__details"><summary>Zelf kiezen</summary>${vinkjes}</details>`}
      <div class="knoppen">
        <button class="knop" value="weigeren">${meer.length ? 'Alles weigeren' : 'Weigeren'}</button>
        <button class="knop" value="accepteren">${meer.length ? 'Alles accepteren' : 'Accepteren'}</button>
        ${vinkjes && '<button class="knop knop--rand" value="opslaan">Keuze opslaan</button>'}
      </div>
    </form>`;
  d.addEventListener('close', () => {
    d.remove();
    const actie = d.returnValue;
    if (!actie) return; // Escape: geen keuze, de vraag komt op de volgende pagina terug
    const keuzes = Object.fromEntries(cfg.categorieen.map((c) => [c.id,
      actie === 'accepteren' ? true : actie === 'weigeren' ? false : Boolean(d.querySelector(`input[name="${c.id}"]`)?.checked)]));
    klaar(keuzes);
  });
  document.body.append(d);
  return d;
}

// Cookies van een categorie weghalen (per categorie in integraties.json: "cookies": ["_fbp", …], voorvoegsels).
// Trackers zetten ze vaak op het hoofddomein (.wieetsjaf.nl), dus we proberen elk domeinniveau.
function wisCookies(voorvoegsels) {
  if (!voorvoegsels?.length) return;
  const delen = location.hostname.split('.');
  const domeinen = ['', ...delen.map((_, i) => delen.slice(i).join('.')).filter((d) => d.includes('.'))];
  for (const naam of document.cookie.split(';').map((c) => c.split('=')[0].trim())) {
    if (!naam || !voorvoegsels.some((v) => naam.startsWith(v))) continue;
    for (const d of domeinen) document.cookie = `${naam}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`;
  }
}

/** Regelt de vraag en de keuze. Geeft de functie terug die de vraag opnieuw opent ('Cookievoorkeuren', js/main.js). */
export function initConsent(cfg) {
  const versie = cfg.versie || 1;
  let huidig = lees(versie);
  const toepassen = (keuzes) => {
    const ingetrokken = cfg.categorieen.filter((c) => huidig?.keuzes?.[c.id] && !keuzes[c.id]);
    huidig = bewaar(versie, keuzes);
    if (ingetrokken.length) {
      // Intrekken moet echt werken: cookies weg, en herladen zodat al geladen scripts (zoals een pixel) stoppen.
      ingetrokken.forEach((c) => wisCookies(c.cookies));
      location.reload();
      return;
    }
    activeer(keuzes);
  };
  const open = () => { if (!document.querySelector('dialog.toestemming')) maakDialoog(cfg, huidig, toepassen).showModal(); };
  // Op de pagina's met de uitleg zelf komt de vraag niet vanzelf: wie op 'Meer uitleg' tikt, wil eerst lezen. Tot er een
  // keuze is, laadt er niets, en op de volgende pagina komt de vraag gewoon terug.
  const zonderVraag = /\/(cookies|privacy|nieuwsbrief\/[a-z]+)\/$/.test(location.pathname);
  if (huidig) activeer(huidig.keuzes); else if (!zonderVraag) open();
  return open;
}
