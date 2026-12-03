// POST /api/send-order – sends the order PDF to the business WhatsApp (GREEN-API). Needs GREEN_ID and GREEN_TOKEN.
import { json, limited } from '../../_lib/leads.js';
const MAX = 3 * 1024 * 1024;
export async function onRequestPost({ request, env }) {
  const { GREEN_ID, GREEN_TOKEN, GREEN_MEDIA_URL = 'https://media.green-api.com', WA_TO = '972548410444' } = env;
  if (!GREEN_ID || !GREEN_TOKEN) return json({ ok: false, error: 'not-configured' }, 501);
  if (await limited(env, request, 'pdf', 5)) return json({ ok: false, error: 'rate' }, 429);
  let body; try { body = await request.json(); } catch { return json({ ok: false, error: 'json' }, 400); }
  let pdf; try { pdf = Uint8Array.from(atob(String(body.pdf || '')), c => c.charCodeAt(0)); } catch { return json({ ok: false, error: 'pdf' }, 400); }
  if (!pdf.length || pdf.length > MAX || String.fromCharCode(...pdf.slice(0, 4)) !== '%PDF') return json({ ok: false, error: 'pdf' }, 400);
  const fileName = /^WonderFood-[\w-]{4,40}\.pdf$/.test(body.fileName || '') ? body.fileName : 'WonderFood-order.pdf';
  const fd = new FormData();
  fd.append('chatId', `${WA_TO}@c.us`);
  fd.append('caption', String(body.caption || 'הזמנה חדשה מהאתר').slice(0, 1000));
  fd.append('fileName', fileName);
  fd.append('file', new Blob([pdf], { type: 'application/pdf' }), fileName);
  try {
    const r = await fetch(`${GREEN_MEDIA_URL}/waInstance${GREEN_ID}/sendFileByUpload/${GREEN_TOKEN}`, { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.idMessage) return json({ ok: false, error: 'provider', status: r.status }, 502);
    return json({ ok: true });
  } catch { return json({ ok: false, error: 'network' }, 502); }
}
