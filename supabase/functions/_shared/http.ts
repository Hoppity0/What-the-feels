import { createClient } from 'npm:@supabase/supabase-js@2';

/** Only our own website may call these from a browser. Phones don't send an origin. */
const ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://wtfeels.com,https://www.wtfeels.com,http://localhost:8081').split(',');

export const cors = (req: Request) => {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
};

export const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'content-type': 'application/json' } });

/** New-style keys arrive as JSON keyed by name. Older projects have one plain key. */
const key = (many: string, one: string): string => {
  try { return JSON.parse(Deno.env.get(many)!).default; } catch { return Deno.env.get(one)!; }
};
const options = { auth: { persistSession: false, autoRefreshToken: false } };

export const admin = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, key('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), options);

/** Checks who is calling, and returns a client that can only see that person's rows. */
export async function signedIn(req: Request) {
  const authorization = req.headers.get('Authorization') ?? '';
  const client = createClient(Deno.env.get('SUPABASE_URL')!, key('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), {
    ...options, global: { headers: { Authorization: authorization } },
  });
  const { data, error } = await client.auth.getUser(authorization.replace(/^Bearer /i, ''));
  return error || !data.user ? null : { user: data.user, client };
}
