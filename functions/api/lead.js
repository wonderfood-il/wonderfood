// POST /api/lead – every order / enquiry / date check is recorded here, and the business gets a WhatsApp alert.
import { store, json, whatsapp, alertText, quiet, limited, siteUrl } from '../../_lib/leads.js';
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

export async function onRequestPost({ request, env }) {
  if (await limited(env, request, 'lead', 8)) return json({ ok: false, error: 'rate' }, 429);
  let b; try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  if (b.website) return json({ ok: true });
  const kind = ['order', 'contact', 'datecheck'].includes(b.kind) ? b.kind : 'contact';
  const phone = clip(b.phone, 30), now = Date.now();
  if (!clip(b.name, 80) || phone.replace(/\D/g, '').length < 9) return json({ ok: false, error: 'fields' }, 400);
  const id = /^[\w-]{4,40}$/.test(b.id || '') ? `${kind}-${b.id}` : `${kind}-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const st = store(env);
  if (await st.get('lead:' + id)) return json({ ok: true, id });
  const lead = { id, kind, orderId: clip(b.id, 40), name: clip(b.name, 80), phone, email: clip(b.email, 120), menu: clip(b.menu, 80), date: clip(b.date, 40), guests: clip(b.guests, 20), note: clip(b.note, 1200), created: now, status: 'new', reminders: 0, lastAlert: 0 };
  if (!quiet(env) && await whatsapp(env, await alertText(env, siteUrl(env, request), lead, 0))) lead.lastAlert = now;
  await st.set('lead:' + id, lead);
  return json({ ok: true, id });
}
