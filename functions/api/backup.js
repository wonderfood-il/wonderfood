// POST /api/backup – a full backup copy of every order / enquiry (all its fields), kept in KV.
import { json, limited } from '../../_lib/leads.js';
export async function onRequestPost({ request, env }) {
  if (await limited(env, request, 'bk', 12)) return json({ ok: false, error: 'rate' }, 429);
  let b; try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const form = ['order', 'contact', 'datecheck'].includes(b.form) ? b.form : 'contact';
  const fields = {}; Object.entries(b.fields || {}).slice(0, 30).forEach(([k, v]) => { fields[String(k).slice(0, 40)] = String(v == null ? '' : v).slice(0, 5000); });
  const now = Date.now();
  await env.LEADS.put(`bk:${now}-${Math.random().toString(36).slice(2, 7)}`, JSON.stringify({ form, fields, at: now }));
  return json({ ok: true });
}
