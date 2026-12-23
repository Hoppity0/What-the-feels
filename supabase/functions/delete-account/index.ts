import { admin, cors, json, signedIn } from '../_shared/http.ts';

// Used by the app and by the website's deletion page. Every table cascades from the
// account, so removing it removes the backup, the sealed key and the usage counter too.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, { error: 'method' }, 405);

  const who = await signedIn(req);
  if (!who) return json(req, { error: 'signed-out' }, 401);

  const { error } = await admin().auth.admin.deleteUser(who.user.id);
  if (error) {
    console.error('account deletion failed', error.status);
    return json(req, { error: 'unavailable' }, 500);
  }
  return json(req, { deleted: true });
});
