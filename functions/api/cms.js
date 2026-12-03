// GET /api/cms – tells the editing panel (/admin) which GitHub repository holds the site (env GITHUB_REPO, e.g. name/wonderfood).
import { json } from '../../_lib/leads.js';
export async function onRequestGet({ env }) { return json({ repo: env.GITHUB_REPO || '', branch: env.GITHUB_BRANCH || 'main' }); }
