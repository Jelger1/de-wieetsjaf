// Gedeelde toestand van het beheer: wie is ingelogd, en of het huidige scherm niet-opgeslagen wijzigingen heeft.
export const staat = {
  ik: null, // rij uit 'beheerders' + email
  bewaker: null, // functie die true geeft als er niet-opgeslagen wijzigingen zijn
  melding: '', // melding voor het inlogscherm (bijvoorbeeld na uitloggen)
};
export const isEigenaar = () => staat.ik?.rol === 'eigenaar';
export const voornaam = (naam) => String(naam || '').trim().split(/\s+/)[0] || '';
export const voorletters = (naam, email = '') => {
  const delen = String(naam || '').trim().split(/\s+/).filter(Boolean);
  if (!delen.length) return (email[0] || '?').toUpperCase();
  return (delen[0][0] + (delen.length > 1 ? delen[delen.length - 1][0] : '')).toUpperCase();
};
