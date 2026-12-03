// /api/leads – the list of all orders / enquiries for admin/leads.html. Needs the ADMIN_KEY password.
import { store, json, same } from '../../_lib/leads.js';
const ok = (env, req) => { const k = env.ADMIN_KEY || ''; return k.length >= 8 && same(k, req.headers.get('x-admin-key')); };

export async function onRequest({ request, env }) {
  if (!env.ADMIN_KEY) return json({ ok: false, error: 'not-configured' }, 501);
  if (!ok(env, request)) { await new Promise(r => setTimeout(r, 800)); return json({ ok: false, error: 'key' }, 401); }
  const st = store(env);
  if (request.method === 'GET') {
    const out = [];
    for (const k of await st.keys('lead:')) { const l = await st.get(k); if (l) out.push(l); }
    out.sort((a, b) => (a.status === 'new' ? 0 : 1) - (b.status === 'new' ? 0 : 1) || b.created - a.created);
    return json({ ok: true, leads: out });
  }
  if (request.method === 'POST') {
    let b; try { b = await request.json(); } catch { return json({ ok: false }, 400); }
    const key = 'lead:' + String(b.id || ''), l = await st.get(key); if (!l) return json({ ok: false, error: 'missing' }, 404);
    if (b.action === 'handled') { l.status = 'handled'; l.handledAt = Date.now(); }
    else if (b.action === 'new') { l.status = 'new'; l.lastAlert = Date.now(); }
    else if (b.action === 'note') l.ownerNote = String(b.text || '').slice(0, 500);
    else if (b.action === 'delete') { await st.del(key); return json({ ok: true }); }
    else return json({ ok: false }, 400);
    await st.set(key, l); return json({ ok: true, lead: l });
  }
  return json({ ok: false }, 405);
}
