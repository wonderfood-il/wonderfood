// GET /api/callback – sign-in to the editing panel with GitHub (step 2): hands the panel its key and closes.
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), code = u.searchParams.get('code'), state = u.searchParams.get('state');
  const cookie = (request.headers.get('Cookie') || '').match(/wf_oauth=([\w-]+)/);
  let status = 'error', content = { error: 'כניסה נכשלה' };
  if (code && state && cookie && cookie[1] === state) {
    const r = await fetch('https://github.com/login/oauth/access_token', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'wonderfood' },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code }) });
    const j = await r.json().catch(() => ({}));
    if (j.access_token) { status = 'success'; content = { token: j.access_token, provider: 'github' }; }
  }
  const msg = JSON.stringify(`authorization:github:${status}:${JSON.stringify(content)}`), origin = JSON.stringify(u.origin);
  const html = `<!DOCTYPE html><html lang="he" dir="rtl"><meta charset="utf-8"><body style="font:18px system-ui;text-align:center;padding:40px">מתחבר…<script>
(function(){var o=window.opener;if(!o){document.body.textContent='אפשר לסגור את החלון ולנסות שוב.';return;}
window.addEventListener('message',function(e){if(e.origin!==${origin})return;o.postMessage(${msg},e.origin);setTimeout(function(){window.close()},300);},false);
o.postMessage('authorizing:github',${origin});})();</script></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': 'wf_oauth=; Path=/api; Max-Age=0' } });
}
