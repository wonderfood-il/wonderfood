// GET /api/ack?id=…&t=… – the link in every alert: marks the order / enquiry as handled, which stops the reminders.
import { store, token, same } from '../../_lib/leads.js';
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const page = (title, text, ok) => new Response(`<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4efe6;font:18px/1.6 system-ui,Arial,sans-serif;color:#4a3f37}div{background:#fff;border-radius:18px;padding:32px 28px;max-width:420px;text-align:center;box-shadow:0 20px 50px -25px rgba(0,0,0,.35)}b{display:block;font-size:26px;color:${ok ? '#2f6b45' : '#a4442f'};margin-bottom:8px}a{color:#5b4e45}</style></head>
<body><div><b>${title}</b>${text}<p><a href="/admin/leads.html">לרשימת כל ההזמנות והפניות</a></p></div></body></html>`, { status: ok ? 200 : 400, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), id = u.searchParams.get('id') || '', t = u.searchParams.get('t') || '';
  if (!id || !same(await token(env, id), t)) return page('הקישור לא תקין', 'נסו מהקישור שבהודעה האחרונה.', false);
  const st = store(env), l = await st.get('lead:' + id);
  if (!l) return page('לא נמצא', 'ייתכן שהפנייה נמחקה מהרשימה.', false);
  if (l.status !== 'handled') { l.status = 'handled'; l.handledAt = Date.now(); await st.set('lead:' + id, l); }
  return page('סומן כטופל ✓', `${esc(l.name)} · ${esc(l.phone)}<br>לא יישלחו עוד תזכורות על הפנייה הזו.`, true);
}
