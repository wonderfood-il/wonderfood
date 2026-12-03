// GET /api/auth – sign-in to the editing panel with GitHub (step 1). Needs GITHUB_CLIENT_ID.
export async function onRequestGet({ request, env }) {
  if (!env.GITHUB_CLIENT_ID) return new Response('GITHUB_CLIENT_ID is missing', { status: 501 });
  const state = crypto.randomUUID();
  const u = new URL('https://github.com/login/oauth/authorize');
  u.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  u.searchParams.set('redirect_uri', new URL('/api/callback', request.url).href);
  u.searchParams.set('scope', 'repo,user');
  u.searchParams.set('state', state);
  return new Response(null, { status: 302, headers: { Location: u.href, 'Set-Cookie': `wf_oauth=${state}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
}
