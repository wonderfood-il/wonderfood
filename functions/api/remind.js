// /api/remind – called every 30 minutes (GitHub Actions, see .github/workflows/remind.yml).
// Every order / enquiry not yet marked as handled is sent again on WhatsApp once per REMIND_HOURS (default 2),
// only in allowed hours, for up to REMIND_DAYS (default 14). Safe to call any time: it only sends what is due.
import { store, whatsapp, alertText, quiet, siteUrl } from '../../_lib/leads.js';

export async function onRequest({ request, env }) {
  if (quiet(env)) return new Response('quiet');
  const st = store(env), every = (+env.REMIND_HOURS || 2) * 3600e3, maxAge = (+env.REMIND_DAYS || 14) * 864e5, now = Date.now(), origin = siteUrl(env, request);
  let sent = 0;
  for (const key of await st.keys('lead:')) {
    const l = await st.get(key); if (!l || l.status !== 'new' || now - l.created > maxAge) continue;
    if (l.lastAlert && now - l.lastAlert < every) continue;
    const first = !l.lastAlert;
    if (await whatsapp(env, await alertText(env, origin, l, first ? 0 : l.reminders + 1))) {
      if (!first) l.reminders++;
      l.lastAlert = now; await st.set(key, l); sent++;
    }
  }
  return new Response(`sent ${sent}`);
}
