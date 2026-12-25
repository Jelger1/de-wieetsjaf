// Gegevens van het beheer: inloggen (Supabase Auth), de inhoud (tabel site_items: agenda, Beermonday, arrangementen, menukaart, openingstijden), het team en het seintje naar de site.
// Wat iemand mag, bepaalt de database (Row Level Security); deze code toont alleen wat de database teruggeeft.

export const config = JSON.parse(document.getElementById('beheer-config').textContent);
export const sb = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'wieetsjaf-beheer' },
});

export const KOLOMMEN = 'id,data,op_site,bijgewerkt_op,bijgewerkt_naam,notitie,aangemaakt_op';

/** Fout van Supabase naar gewone taal */
export function foutTekst(fout) {
  const t = `${fout?.message || fout || ''}`;
  if (/Invalid login credentials/i.test(t)) return 'Dit e-mailadres of wachtwoord klopt niet.';
  if (/Email not confirmed/i.test(t)) return 'Je account is nog niet bevestigd. Gebruik de link uit je uitnodiging, of kies ‘Wachtwoord vergeten’.';
  if (/banned|User is banned/i.test(t)) return 'Dit account heeft geen toegang meer. Vraag de beheerder om je opnieuw uit te nodigen.';
  if (/rate limit|too many/i.test(t)) return 'Even te vaak geprobeerd. Wacht een paar minuten en probeer het opnieuw.';
  if (/expired|invalid.*(otp|token)|Token has expired/i.test(t)) return 'Deze link is verlopen of al gebruikt. Vraag hieronder een nieuwe aan.';
  if (/Password should be at least|weak/i.test(t)) return 'Kies een langer wachtwoord: minstens 10 tekens.';
  if (/same.*password|different from the old/i.test(t)) return 'Kies een ander wachtwoord dan je huidige.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(t)) return 'Geen verbinding. Controleer je internet en probeer het opnieuw.';
  if (/JWT|not authenticated|401/i.test(t)) return 'Je bent niet meer ingelogd. Log opnieuw in.';
  if (/row-level security|permission denied|42501/i.test(t)) return 'Dit mag je account niet. Vraag de beheerder om hulp.';
  return 'Er ging iets mis. Probeer het opnieuw; blijft het misgaan, laat het de beheerder weten.';
}

/** Functie 'beheer' aanroepen (uitnodigen, wachtwoord vergeten, publiceren …) */
export async function functie(actie, gegevens = {}) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(config.functie, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: config.publishableKey, Authorization: `Bearer ${session?.access_token || config.publishableKey}` },
    body: JSON.stringify({ actie, ...gegevens }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) throw new Error(j.fout || `HTTP ${r.status}`);
  return j;
}

// ------------------------------------------------------------------------------------------ ik en het team
export async function mijnGegevens() {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data, error } = await sb.from('beheerders').select('*').eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  return data ? { ...data, email: user.email } : { geenToegang: true, email: user.email };
}
export async function werkMijBij(velden) {
  const { data: { user } } = await sb.auth.getUser();
  const { error } = await sb.from('beheerders').update(velden).eq('user_id', user.id);
  if (error) throw error;
}
export async function team() {
  const { data, error } = await sb.from('beheerders').select('user_id,email,naam,rol,toegevoegd_op,laatst_gezien').order('naam');
  if (error) throw error;
  return data;
}

// ------------------------------------------------------------------------- inhoud (elke soort dezelfde tabel)
export async function itemsLijst(soort) {
  const { data, error } = await sb.from('site_items').select(KOLOMMEN).eq('soort', soort);
  if (error) throw error;
  return data;
}
export async function item(soort, id) {
  const { data, error } = await sb.from('site_items').select(KOLOMMEN).eq('soort', soort).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
export async function itemToevoegen(soort, id, data, opSite, notitie) {
  const { data: rij, error } = await sb.from('site_items').insert({ soort, id, data, op_site: opSite, notitie }).select(KOLOMMEN).single();
  if (error) throw error;
  return rij;
}
/** Opslaan met controle: is het item intussen door iemand anders gewijzigd, dan { conflict: huidige rij } */
export async function itemOpslaan(soort, id, data, opSite, notitie, versie, { forceer = false } = {}) {
  let q = sb.from('site_items').update({ data, op_site: opSite, notitie }).eq('soort', soort).eq('id', id);
  if (!forceer) q = q.eq('bijgewerkt_op', versie);
  const { data: rijen, error } = await q.select(KOLOMMEN);
  if (error) throw error;
  if (rijen.length) return { rij: rijen[0] };
  return { conflict: await item(soort, id) };
}
export const agendaLijst = () => itemsLijst('agenda');
export const agendaToevoegen = (...a) => itemToevoegen('agenda', ...a);
export const agendaOpslaan = (...a) => itemOpslaan('agenda', ...a);
export async function itemVerwijderen(soort, id) {
  const { error } = await sb.from('site_items').delete().eq('soort', soort).eq('id', id);
  if (error) throw error;
}
export const agendaVerwijderen = (id) => itemVerwijderen('agenda', id);
export async function laatsteWijzigingen(aantal = 8) {
  const { data, error } = await sb.from('site_log').select('id,op,soort,item_id,actie,naam,oud,nieuw').neq('naam', 'systeem').order('op', { ascending: false }).limit(aantal);
  if (error) throw error;
  return data;
}

// ------------------------------------------------------------------------------------------------- foto's
/** Foto verkleinen in de browser en uploaden: webp in drie breedtes + een jpg als terugval. */
export async function fotoUploaden(bestand, naam) {
  const bron = await createImageBitmap(bestand, { imageOrientation: 'from-image' });
  const ratio = Math.round((bron.width / bron.height) * 10000) / 10000;
  const breedtes = [480, 960, 1600].filter((w, i) => i === 0 || w <= bron.width * 1.05);
  const tekenen = (w) => {
    const c = document.createElement('canvas');
    c.width = Math.min(w, bron.width);
    c.height = Math.round(c.width / ratio);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bron, 0, 0, c.width, c.height);
    return c;
  };
  const blob = (c, type, q) => new Promise((ok) => c.toBlob(ok, type, q));
  const pad = `agenda/${naam}-${Date.now().toString(36)}`;
  const test = await blob(tekenen(16), 'image/webp', 0.8);
  const formaat = test?.type === 'image/webp' ? 'webp' : 'jpg'; // oudere Safari kan geen webp maken
  const bestanden = [];
  for (const w of breedtes) {
    const c = tekenen(w);
    bestanden.push([`${pad}-${w}.${formaat}`, await blob(c, `image/${formaat === 'webp' ? 'webp' : 'jpeg'}`, 0.82)]);
    if (w === (breedtes.includes(960) ? 960 : breedtes[Math.min(1, breedtes.length - 1)]) && formaat === 'webp') bestanden.push([`${pad}-${w}.jpg`, await blob(c, 'image/jpeg', 0.85)]);
  }
  for (const [p, b] of bestanden) {
    const { error } = await sb.storage.from('site-beelden').upload(p, b, { contentType: b.type, cacheControl: '31536000', upsert: false });
    if (error) throw error;
  }
  return { pad, info: { breedtes, ratio, formaat }, voorbeeld: `${config.supabaseUrl}/storage/v1/object/public/site-beelden/${pad}-${breedtes[0]}.${formaat}` };
}
export const uploadUrl = (pad, info) => `${config.supabaseUrl}/storage/v1/object/public/site-beelden/${pad}-${info.breedtes[0]}.${info.formaat || 'webp'}`;

// ------------------------------------------------------------------------------------------- publiceren
// Na elke wijziging: de site een seintje geven en bijhouden tot de nieuwe versie online staat.
const WACHT = 'wieetsjaf-beheer-onderweg';
// Het eigen adres vragen, ook op een testadres: een ander adres houdt de browser tegen (connect-src 'self' in de CSP).
const STATUS = new URL('../../inhoud-status.json', import.meta.url);
let seintjeTimer = 0;
export function onderweg() {
  try { return JSON.parse(localStorage.getItem(WACHT) || '[]'); } catch { return []; }
}
function zetOnderweg(lijst) { localStorage.setItem(WACHT, JSON.stringify(lijst)); window.dispatchEvent(new CustomEvent('publicatie')); }
/** sleutel '<soort>/<id>', versie = bijgewerkt_op (of null bij verwijderen) */
export function naarDeSite(sleutel, versie, titel) {
  zetOnderweg([...onderweg().filter((o) => o.sleutel !== sleutel), { sleutel, versie, titel, sinds: Date.now() }]);
  clearTimeout(seintjeTimer);
  seintjeTimer = setTimeout(() => functie('publiceer').then((r) => { if (r.direct) localStorage.setItem(`${WACHT}-direct`, '1'); }).catch(() => {}), 1500);
}
export async function controleerOnline() {
  const lijst = onderweg();
  if (!lijst.length) return { klaar: [], wacht: [], status: null };
  let status;
  try {
    const r = await fetch(`${STATUS}?t=${Date.now()}`, { cache: 'no-store' });
    status = await r.json();
  } catch { return { klaar: [], wacht: lijst, status: null }; }
  const klaar = [];
  const wacht = [];
  for (const o of lijst) {
    const online = status.items?.[o.sleutel];
    const isKlaar = o.versie === null ? !online : Boolean(online && Date.parse(online) >= Date.parse(o.versie));
    (isKlaar ? klaar : wacht).push(o);
  }
  // Bijhouden stopt na 2 uur: dan is er iets anders aan de hand (zie Hulp)
  zetOnderweg(wacht.filter((o) => Date.now() - o.sinds < 2 * 3600_000));
  return { klaar, wacht, status };
}
