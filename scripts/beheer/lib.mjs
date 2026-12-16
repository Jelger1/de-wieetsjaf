// Hulpmiddelen voor de beheerscripts (scripts/beheer/*). Toont nooit sleutels.
// Sleutels komen uit .env in de websitemap, en anders uit ../nieuwsbrief/.env (zelfde Supabase-project).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function leesEnv() {
  const env = {};
  for (const bestand of [path.join(ROOT, '../nieuwsbrief/.env'), path.join(ROOT, '.env')]) {
    if (!fs.existsSync(bestand)) continue;
    for (const regel of fs.readFileSync(bestand, 'utf8').split(/\r?\n/)) {
      const m = regel.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
      if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  for (const k of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_ACCESS_TOKEN']) {
    if (!env[k]) throw new Error(`${k} ontbreekt (in .env of ../nieuwsbrief/.env).`);
  }
  return env;
}

export function supabase(env) {
  const basis = new URL(env.SUPABASE_URL).origin;
  const ref = new URL(basis).hostname.split('.')[0];
  const beheerApi = `https://api.supabase.com/v1/projects/${ref}`;
  const beheerKop = { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}` };
  return {
    basis,
    ref,
    beheerApi,
    beheerKop,
    /** SQL uitvoeren via de Management API (persoonlijk toegangstoken). */
    async sql(query) {
      const r = await fetch(`${beheerApi}/database/query`, {
        method: 'POST', headers: { ...beheerKop, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }),
      });
      const tekst = await r.text();
      if (!r.ok) throw new Error(`SQL mislukt (HTTP ${r.status}): ${tekst.slice(0, 400)}`);
      return JSON.parse(tekst);
    },
    /** REST (PostgREST) met de geheime sleutel. */
    async rest(pad, { method = 'GET', body, prefer } = {}) {
      const r = await fetch(`${basis}/rest/v1/${pad}`, {
        method,
        headers: { apikey: env.SUPABASE_SECRET_KEY, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      const tekst = await r.text();
      if (!r.ok) throw new Error(`REST ${method} ${pad.split('?')[0]} mislukt (HTTP ${r.status}): ${tekst.slice(0, 300)}`);
      return tekst ? JSON.parse(tekst) : null;
    },
    /** Auth-beheer (admin) met de geheime sleutel. */
    async auth(pad, { method = 'GET', body } = {}) {
      const r = await fetch(`${basis}/auth/v1/${pad}`, {
        method,
        headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const tekst = await r.text();
      let json = null;
      try { json = tekst ? JSON.parse(tekst) : null; } catch { /* geen json */ }
      return { ok: r.ok, status: r.status, json, tekst: tekst.slice(0, 300) };
    },
  };
}
