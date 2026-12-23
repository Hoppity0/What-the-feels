import { cors, json, signedIn } from '../_shared/http.ts';
import { askModel, readConversation } from './relay.ts';

const MODEL = Deno.env.get('COMPANION_MODEL') ?? 'claude-sonnet-5-6';
const DAILY_LIMIT = Number(Deno.env.get('COMPANION_DAILY_LIMIT') ?? 60);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, { error: 'method' }, 405);

  const who = await signedIn(req);
  if (!who) return json(req, { error: 'signed-out' }, 401);

  const messages = readConversation(await req.json().catch(() => null));
  if (!messages) return json(req, { error: 'bad-request' }, 400);

  const { data: allowed, error } = await who.client.rpc('count_companion_message', { daily_limit: DAILY_LIMIT });
  if (error) return json(req, { error: 'unavailable' }, 503);
  if (!allowed) return json(req, { error: 'daily-limit' }, 429);

  const reply = await askModel(messages, Deno.env.get('ANTHROPIC_API_KEY') ?? '', MODEL).catch(() => null);
  return reply ? json(req, reply) : json(req, { error: 'unavailable' }, 503);
});
