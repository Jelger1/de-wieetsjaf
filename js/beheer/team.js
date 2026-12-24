// Team: wie kan de website beheren. Eigenaren kunnen mensen uitnodigen, opnieuw uitnodigen, de rol wijzigen en
// toegang intrekken (dat loopt via de functie 'beheer', die ook controleert of je dat mag).
import { team, functie, foutTekst } from './api.js';
import { esc, $, hulp, melding, bevestig, wanneer, bezig, toonFouten } from './ui.js';
import { staat, isEigenaar, voorletters } from './staat.js';

const ROL = {
  eigenaar: { naam: 'Eigenaar', uitleg: 'beheert de agenda, menukaart, openingstijden én het team' },
  redacteur: { naam: 'Redacteur', uitleg: 'beheert alles op de site, zonder het team' },
};

export async function teamScherm(vak) {
  const mensen = await team();
  const eigenaar = isEigenaar();
  vak.innerHTML = `<div class="paginatitel"><h1>Team</h1>
      <p>Iedereen hier kan inloggen op het beheer. ${eigenaar ? 'Als eigenaar kun je mensen uitnodigen en weer van de lijst halen.' : 'Iemand toevoegen of weghalen? Dat kan een eigenaar.'}</p></div>
    ${eigenaar ? `<section class="kaart" aria-labelledby="uitnodigen-titel">
      <h2 id="uitnodigen-titel">Iemand uitnodigen</h2>
      <form class="stapel" data-uitnodigen novalidate>
        <div class="rij rij--2">
          <div class="veld"><label for="u-naam">Naam</label><input type="text" class="invoer" id="u-naam" name="naam" maxlength="80" autocomplete="off" placeholder="Bijvoorbeeld: Lisa">
            <p class="veld__fout" data-fout-voor="naam" hidden></p></div>
          <div class="veld"><label for="u-email">E-mailadres</label><input class="invoer" id="u-email" name="email" type="email" autocomplete="off" placeholder="naam@voorbeeld.nl">
            <p class="veld__fout" data-fout-voor="email" hidden></p></div>
        </div>
        <div class="veld">
          <span class="veld__label" id="rol-label">Wat mag diegene? ${hulp('Een <strong>redacteur</strong> kan de agenda, Beermonday, de arrangementen, de menukaart en de openingstijden aanpassen. Een <strong>eigenaar</strong> kan dat ook, en kan daarnaast mensen uitnodigen en van de lijst halen. Twijfel je? Kies redacteur; je kunt het later veranderen.', 'Verschil tussen redacteur en eigenaar')}</span>
          <div class="keuzes" role="radiogroup" aria-labelledby="rol-label">
            <label class="keuze"><input type="radio" name="rol" value="redacteur" checked><span><strong>Redacteur</strong>Beheert de agenda, arrangementen, menukaart en openingstijden.</span></label>
            <label class="keuze"><input type="radio" name="rol" value="eigenaar"><span><strong>Eigenaar</strong>Beheert dat allemaal én het team.</span></label>
          </div>
        </div>
        <p class="veld__uitleg">Diegene krijgt een mail met een knop om een wachtwoord te kiezen. Die knop werkt een uur; daarna kun je hieronder opnieuw uitnodigen.</p>
        <div class="knoppen"><button class="knop" type="submit">Stuur uitnodiging</button></div>
      </form>
    </section>` : ''}
    <section class="kaart" aria-labelledby="mensen-titel">
      <h2 id="mensen-titel">Wie heeft toegang <span class="teller">${mensen.length}</span></h2>
      <ul class="lijst lijst--kaal">${mensen.map((m) => persoon(m, eigenaar)).join('')}</ul>
    </section>`;

  const form = $('[data-uitnodigen]', vak);
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const naam = form.naam.value.replace(/\s+/g, ' ').trim();
    const email = form.email.value.trim().toLowerCase();
    const rol = form.querySelector('[name="rol"]:checked').value;
    const fouten = {};
    if (!naam) fouten.naam = 'Vul een naam in.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fouten.email = 'Vul een geldig e-mailadres in.';
    else if (mensen.some((m) => m.email === email)) fouten.email = 'Dit e-mailadres staat al in het team. Gebruik ‘Opnieuw uitnodigen’ in de lijst.';
    const eerste = toonFouten(form, fouten);
    if (eerste) return eerste.focus();
    await bezig(form.querySelector('[type=submit]'), 'Versturen…', async () => {
      try {
        await functie('uitnodigen', { naam, email, rol });
        melding(`Uitnodiging verstuurd naar ${email}.`);
        teamScherm(vak);
      } catch (fout) { melding(fout.message.startsWith('HTTP') ? foutTekst(fout) : fout.message, { soort: 'fout' }); }
    });
  });

  vak.onclick = async (e) => {
    const knop = e.target.closest('[data-actie]');
    if (!knop) return;
    const m = mensen.find((x) => x.user_id === knop.dataset.id);
    if (!m) return;
    const wie = esc(m.naam || m.email);
    const doe = async (actie, gegevens, gelukt) => bezig(knop, 'Bezig…', async () => {
      try {
        await functie(actie, { user_id: m.user_id, ...gegevens });
        melding(gelukt);
        teamScherm(vak);
      } catch (fout) { melding(fout.message.startsWith('HTTP') ? foutTekst(fout) : fout.message, { soort: 'fout' }); }
    });
    if (knop.dataset.actie === 'opnieuw') {
      if (!(await bevestig({ titel: 'Opnieuw uitnodigen?', tekst: `${wie} krijgt een nieuwe mail met een knop om een wachtwoord te kiezen. Een eerder wachtwoord blijft werken tot er een nieuw is gekozen.`, ja: 'Stuur mail' }))) return;
      await doe('opnieuw-uitnodigen', {}, `Nieuwe mail verstuurd naar ${m.email}.`);
    } else if (knop.dataset.actie === 'rol') {
      const nieuw = m.rol === 'eigenaar' ? 'redacteur' : 'eigenaar';
      if (!(await bevestig({ titel: `${ROL[nieuw].naam} maken?`, tekst: `${wie} ${ROL[nieuw].uitleg}.`, ja: `Maak ${ROL[nieuw].naam.toLowerCase()}` }))) return;
      await doe('rol-wijzigen', { rol: nieuw }, `${m.naam || m.email} is nu ${ROL[nieuw].naam.toLowerCase()}.`);
    } else if (knop.dataset.actie === 'intrekken') {
      if (!(await bevestig({ titel: 'Toegang intrekken?', tekst: `${wie} kan daarna niet meer inloggen op het beheer. Wat diegene op de site heeft gezet, blijft gewoon staan. Later weer nodig? Dan nodig je diegene opnieuw uit.`, ja: 'Toegang intrekken', gevaar: true }))) return;
      await doe('toegang-intrekken', {}, `${m.naam || m.email} heeft geen toegang meer.`);
    }
  };
}

function persoon(m, eigenaar) {
  const ik = m.user_id === staat.ik.user_id;
  const rol = ROL[m.rol] || ROL.redacteur;
  return `<li class="persoon">
    <span class="avatar" aria-hidden="true">${esc(voorletters(m.naam, m.email))}</span>
    <div>
      <p><strong>${esc(m.naam || '(nog geen naam)')}</strong>${ik ? ' <span class="label">Jij</span>' : ''} <span class="label${m.rol === 'eigenaar' ? ' label--site' : ''}">${rol.naam}</span></p>
      <p class="klein">${esc(m.email)} · ${m.laatst_gezien ? `laatst actief ${esc(wanneer(m.laatst_gezien))}` : 'nog niet ingelogd'}</p>
    </div>
    ${eigenaar && !ik ? `<div class="persoon__acties">
      <button class="knop knop--klein knop--licht" type="button" data-actie="opnieuw" data-id="${esc(m.user_id)}">Opnieuw uitnodigen</button>
      <button class="knop knop--klein knop--licht" type="button" data-actie="rol" data-id="${esc(m.user_id)}">Maak ${m.rol === 'eigenaar' ? 'redacteur' : 'eigenaar'}</button>
      <button class="knop knop--klein knop--tekst" type="button" data-actie="intrekken" data-id="${esc(m.user_id)}">Toegang intrekken</button>
    </div>` : ''}
  </li>`;
}
