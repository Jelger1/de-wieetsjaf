// Inloggen, wachtwoord vergeten en een wachtwoord kiezen (via de link uit een uitnodiging of herstelmail).
import { sb, functie, foutTekst } from './api.js';
import { esc, $, bezig, hulp } from './ui.js';

const logo = () => document.getElementById('logo-sjabloon').innerHTML;

function kaart(app, inhoud) {
  app.innerHTML = `<main class="inlog">
    <div class="inlog__kaart">
      <div class="inlog__logo">${logo()}</div>
      <p class="inlog__label">Beheer website</p>
      ${inhoud}
    </div>
    <p class="inlog__voet">Alleen voor het team van Dé Wieëtsjaf · gemaakt door JelgersDesign</p>
  </main>`;
}

const wachtwoordVeld = (naam, label, autocomplete, extra = '') => `<div class="veld">
  <label for="${naam}">${label}</label>
  <div class="wachtwoord"><input class="invoer" id="${naam}" name="${naam}" type="password" autocomplete="${autocomplete}" required ${extra}>
  <button type="button" class="wachtwoord__toon" data-toon="${naam}" aria-pressed="false">Toon</button></div>
  <p class="veld__fout" data-fout-voor="${naam}" hidden></p>
</div>`;

document.addEventListener('click', (e) => {
  const knop = e.target.closest('[data-toon]');
  if (!knop) return;
  const invoer = document.getElementById(knop.dataset.toon);
  const zichtbaar = invoer.type === 'password';
  invoer.type = zichtbaar ? 'text' : 'password';
  knop.textContent = zichtbaar ? 'Verberg' : 'Toon';
  knop.setAttribute('aria-pressed', String(zichtbaar));
});

export function toonInloggen(app, { melding = '', email = '' } = {}) {
  kaart(app, `<h1 class="inlog__titel">Inloggen</h1>
    ${melding ? `<p class="melding" role="status">${melding}</p>` : ''}
    <form class="stapel" data-inloggen novalidate>
      <div class="veld"><label for="email">E-mailadres</label><input class="invoer" id="email" name="email" type="email" autocomplete="username" required value="${esc(email)}"></div>
      ${wachtwoordVeld('wachtwoord', 'Wachtwoord', 'current-password')}
      <p class="melding melding--fout" data-fout role="alert" hidden></p>
      <button class="knop knop--breed" type="submit">Inloggen</button>
    </form>
    <p class="inlog__links"><a href="#/vergeten" data-vergeten>Wachtwoord vergeten of nog geen wachtwoord?</a></p>
    <p class="inlog__klein">Nog geen account? Vraag de beheerder van de website om je uit te nodigen. ${hulp('Je krijgt dan een mail met een knop om je wachtwoord te kiezen. Daarna log je hier in met je e-mailadres.', 'Hoe krijg ik een account?')}</p>`);
  const form = $('[data-inloggen]', app);
  const fout = $('[data-fout]', app);
  (email ? form.wachtwoord : form.email).focus();
  $('[data-vergeten]', app).addEventListener('click', (e) => { e.preventDefault(); toonVergeten(app, form.email.value); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    fout.hidden = true;
    const email = form.email.value.trim();
    const wachtwoord = form.wachtwoord.value;
    if (!email || !wachtwoord) { fout.textContent = 'Vul je e-mailadres en wachtwoord in.'; fout.hidden = false; return; }
    await bezig(form.querySelector('[type=submit]'), 'Bezig met inloggen…', async () => {
      const { error } = await sb.auth.signInWithPassword({ email, password: wachtwoord });
      if (error) { fout.textContent = foutTekst(error); fout.hidden = false; form.wachtwoord.select(); }
    });
  });
}

export function toonVergeten(app, email = '') {
  kaart(app, `<h1 class="inlog__titel">Wachtwoord kiezen</h1>
    <p>Vul je e-mailadres in. Hoort het bij het team, dan krijg je binnen een paar minuten een mail met een knop om een (nieuw) wachtwoord te kiezen.</p>
    <form class="stapel" data-vergeten-form novalidate>
      <div class="veld"><label for="email">E-mailadres</label><input class="invoer" id="email" name="email" type="email" autocomplete="username" required value="${esc(email)}"></div>
      <p class="melding melding--fout" data-fout role="alert" hidden></p>
      <button class="knop knop--breed" type="submit">Stuur me de mail</button>
    </form>
    <p class="inlog__links"><a href="#/" data-terug>Terug naar inloggen</a></p>`);
  const form = $('[data-vergeten-form]', app);
  (email ? form.querySelector('[type=submit]') : form.email).focus();
  $('[data-terug]', app).addEventListener('click', (e) => { e.preventDefault(); toonInloggen(app, { email: form.email.value }); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fout = $('[data-fout]', app);
    fout.hidden = true;
    const email = form.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { fout.textContent = 'Vul een geldig e-mailadres in.'; fout.hidden = false; return; }
    await bezig(form.querySelector('[type=submit]'), 'Versturen…', async () => {
      try {
        await functie('wachtwoord-vergeten', { email });
        kaart(app, `<h1 class="inlog__titel">Kijk in je mail</h1>
          <div class="vink" aria-hidden="true"></div>
          <p>Hoort <strong>${esc(email)}</strong> bij het team, dan staat er binnen een paar minuten een mail van ‘Dé Wieëtsjaf website’ in je inbox. Klik op de knop in die mail.</p>
          <p class="inlog__klein">Niets ontvangen? Kijk ook bij spam of ‘Reclame’. Nog steeds niets? Dan hoort je account misschien bij een ander e-mailadres van je. Probeer dat, of vraag de beheerder om je opnieuw uit te nodigen.</p>
          <p class="inlog__links"><a href="#/">Terug naar inloggen</a></p>`);
      } catch (err) { fout.textContent = err.message.startsWith('HTTP') ? foutTekst(err) : err.message; fout.hidden = false; }
    });
  });
}

/** Link uit een mail: eerst een klik (zodat virusscanners de link niet verbruiken), dan een wachtwoord kiezen. */
export function toonLink(app, params, naInloggen) {
  const tokenHash = params.get('token_hash');
  const type = params.get('type') === 'invite' ? 'invite' : 'recovery';
  const email = params.get('email') || '';
  if (!tokenHash) { toonInloggen(app); return; }
  const welkom = type === 'invite';
  kaart(app, `<h1 class="inlog__titel">${welkom ? 'Welkom!' : 'Nieuw wachtwoord'}</h1>
    <p>${welkom ? 'Leuk dat je meedoet. Kies een wachtwoord; daarna laten we je in een paar stappen zien hoe het werkt.' : 'Kies hieronder een nieuw wachtwoord.'}</p>
    <form class="stapel" data-nieuw novalidate>
      <input type="email" name="email" autocomplete="username" value="${esc(email)}" hidden>
      ${wachtwoordVeld('wachtwoord', 'Nieuw wachtwoord', 'new-password', 'minlength="10" aria-describedby="eisen"')}
      <ul class="eisen" id="eisen" aria-live="polite">
        <li data-eis="lengte">Minstens 10 tekens</li>
        <li data-eis="tip">Tip: een zin van een paar woorden onthoud je makkelijk, zoals <em>bier-op-de-markt-om-acht</em></li>
      </ul>
      ${wachtwoordVeld('herhaal', 'Herhaal je wachtwoord', 'new-password')}
      <p class="melding melding--fout" data-fout role="alert" hidden></p>
      <button class="knop knop--breed" type="submit">Wachtwoord opslaan</button>
    </form>`);
  const form = $('[data-nieuw]', app);
  const fout = $('[data-fout]', app);
  form.wachtwoord.focus();
  form.wachtwoord.addEventListener('input', () => $('[data-eis="lengte"]', app).classList.toggle('is-goed', form.wachtwoord.value.length >= 10));
  let ingewisseld = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    fout.hidden = true;
    const w = form.wachtwoord.value;
    if (w.length < 10) { fout.textContent = 'Kies een wachtwoord van minstens 10 tekens.'; fout.hidden = false; form.wachtwoord.focus(); return; }
    if (w !== form.herhaal.value) { fout.textContent = 'De twee wachtwoorden zijn niet hetzelfde.'; fout.hidden = false; form.herhaal.focus(); return; }
    await bezig(form.querySelector('[type=submit]'), 'Opslaan…', async () => {
      if (!ingewisseld) {
        const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
        if (error) {
          fout.innerHTML = `${esc(foutTekst(error))} <a href="#/vergeten">Vraag een nieuwe link aan</a>.`;
          fout.hidden = false;
          return;
        }
        ingewisseld = true;
      }
      const { error } = await sb.auth.updateUser({ password: w });
      if (error) { fout.textContent = foutTekst(error); fout.hidden = false; return; }
      history.replaceState(null, '', location.pathname + location.search); // code uit de adresbalk
      naInloggen({ welkom });
    });
  });
}
