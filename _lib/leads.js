// WonderFood – shared helpers for the follow-up list (stored in Cloudflare KV, binding name LEADS) and WhatsApp alerts via GREEN-API.
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export const store = env => {
  const kv = env.LEADS;
  if (!kv) throw new Error('no-kv');
  return {
    get: async k => { const v = await kv.get(k); return v ? JSON.parse(v) : null; },
    set: (k, v) => kv.put(k, JSON.stringify(v)),
    del: k => kv.delete(k),
    keys: async prefix => { const out = []; let cursor; do { const r = await kv.list({ prefix, cursor }); out.push(...r.keys.map(x => x.name)); cursor = r.list_complete ? null : r.cursor; } while (cursor); return out; },
  };
};
const enc = new TextEncoder();
export async function token(env, id) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.ACK_SECRET || env.ADMIN_KEY || 'wonderfood'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(String(id))));
  return [...sig].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}
export const same = (a, b) => { a = String(a || ''); b = String(b || ''); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
export const siteUrl = (env, req) => (env.SITE_URL || (req ? new URL(req.url).origin : '')).replace(/\/$/, '');
export const ackUrl = async (env, origin, id) => `${origin}/api/ack?id=${encodeURIComponent(id)}&t=${await token(env, id)}`;

// Israel time, and the hours when no alert is sent: nights, Shabbat (Friday afternoon to Saturday night) and dates listed in QUIET_DATES
export function ilTime(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), hour: +p.hour, minute: +p.minute, date: `${p.year}-${p.month}-${p.day}` };
}
export function quiet(env, d = new Date()) {
  const t = ilTime(d), h = t.hour + t.minute / 60;
  if (String(env.QUIET_DATES || '').split(',').map(s => s.trim()).filter(Boolean).includes(t.date)) return true;
  if (t.dow === 5 && h >= +(env.SHABBAT_FROM || 14)) return true;
  if (t.dow === 6 && h < +(env.SHABBAT_TO || 21)) return true;
  return h < +(env.DAY_FROM || 8) || h >= +(env.DAY_TO || 22);
}

export async function whatsapp(env, text) {
  const id = env.GREEN_ID, tk = env.GREEN_TOKEN; if (!id || !tk) return false;
  const base = (env.GREEN_API_URL || 'https://api.green-api.com').replace(/\/$/, '');
  const to = [env.WA_TO || '972548410444', ...String(env.ALERT_TO || '').split(',')].map(s => s.replace(/\D/g, '').replace(/^0(?=5)/, '972')).filter(Boolean);
  let ok = false;
  for (const n of [...new Set(to)]) {
    try {
      const r = await fetch(`${base}/waInstance${id}/sendMessage/${tk}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId: `${n}@c.us`, message: text }) });
      const j = await r.json().catch(() => ({})); if (r.ok && j.idMessage) ok = true;
    } catch (e) {}
  }
  return ok;
}

const KIND = { order: 'הזמנה', contact: 'פנייה', datecheck: 'בדיקת תאריך' };
export async function alertText(env, origin, l, n) {
  const k = KIND[l.kind] || 'פנייה';
  const head = n ? `⏰ תזכורת${n > 1 ? ` #${n}` : ''} – עדיין לא סומן שחזרתם ל${k} הזו` : `🔔 ${k} חדשה מהאתר`;
  const lines = [head, '', `👤 ${l.name || ''}`, `📞 ${l.phone || ''}`];
  if (l.menu) lines.push(`🍽️ ${l.menu}`);
  if (l.date) lines.push(`📅 ${l.date}`);
  if (l.guests) lines.push(`👥 ${l.guests}`);
  if (l.note) lines.push(`📝 ${String(l.note).slice(0, 300)}`);
  if (l.orderId) lines.push(`מספר הזמנה: ${l.orderId}`);
  lines.push('', 'אחרי שחזרתם ללקוח – לחצו כאן לאישור, והתזכורות ייפסקו:', await ackUrl(env, origin, l.id));
  return lines.join('\n');
}

// simple per-IP limit, kept in KV for 10 minutes
export async function limited(env, req, name, max) {
  const ip = req.headers.get('CF-Connecting-IP') || 'x', k = `rl:${name}:${ip}`;
  const n = +(await env.LEADS.get(k)) || 0;
  if (n >= max) return true;
  await env.LEADS.put(k, String(n + 1), { expirationTtl: 600 });
  return false;
}
