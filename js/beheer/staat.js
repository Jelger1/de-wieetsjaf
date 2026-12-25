// Gedeelde toestand van het beheer: wie is ingelogd, en of het huidige scherm niet-opgeslagen wijzigingen heeft.
export const staat = {
  ik: null, // rij uit 'beheerders' + email
  bewaker: null, // functie die true geeft als er niet-opgeslagen wijzigingen zijn
  hash: location.hash, // adres van het scherm dat er nu staat (js/beheer/app.js houdt het bij)
  opslag: null, // loopt er een opslag, dan de belofte daarvan (bezig() in ui.js)
  melding: '', // melding voor het inlogscherm (bijvoorbeeld na uitloggen)
};
/** Na opslaan terug naar het overzicht; ben je intussen zelf al ergens anders heen gegaan, dan blijf je daar. */
export const terugNaar = (hash) => { if (location.hash === staat.hash) location.hash = hash; };
export const isEigenaar = () => staat.ik?.rol === 'eigenaar';
export const voornaam = (naam) => String(naam || '').trim().split(/\s+/)[0] || '';
export const voorletters = (naam, email = '') => {
  const delen = String(naam || '').trim().split(/\s+/).filter(Boolean);
  if (!delen.length) return (email[0] || '?').toUpperCase();
  return (delen[0][0] + (delen.length > 1 ? delen[delen.length - 1][0] : '')).toUpperCase();
};
