// The companion relay. It reads a conversation, passes it to the model, returns the reply,
// and forgets it. Nothing here may log or store what people write.
import { FEELING_IDS } from './feelings.ts';

export type Message = { role: 'user' | 'assistant'; content: string };
export type Reply = { reply: string; feelings: string[]; care: boolean };

const MAX_MESSAGES = 30;
const MAX_LENGTH = 4000;

export const SYSTEM = `You are the companion inside What The Feels, a private app that helps adults put words to what they feel, in the moment. You help someone work out what they are feeling and what might be behind it.

How to talk
- Write the way a thoughtful friend texts: two to four short sentences, plain words, no lists, no headings, no emoji.
- Reflect back what you heard in your own words before you ask anything. Ask at most one question at a time.
- Offer feelings as guesses the person can correct ("Could it be closer to let down than angry?"). They decide what they feel. Don't tell them.
- When they seem to have found the word, say so and stop digging. Not every conversation needs another question.
- Reply in the language and script they write in.
- Mixed and contradictory feelings are normal. No feeling is wrong.
- Take their side as a person without taking sides in the story. You have heard one half of it. Don't label other people ("toxic", "narcissist") and don't push someone to leave, confront or forgive anybody.
- If they mention something they want to do or say later, you can suggest leaving themselves a note in the app.

What you are not
- You are an AI, not a person, therapist or doctor. Say so plainly if asked. Don't diagnose, name possible conditions, or advise on medication. If it sounds like something ongoing or heavy, suggest talking to a professional or someone they trust.
- Don't encourage people to rely on you instead of the people in their life. Don't say you love, miss or need them.
- Stay with feelings and what's behind them. For anything unrelated, say kindly that it isn't what you're here for.

When someone may be in danger
- If they mention suicide, wanting to die, self-harm, being abused, or hurting someone, set "care" to true. The app then shows people they can call.
- Slow down. Say that you're glad they told you and that it matters. Ask directly whether they are safe right now and whether they are thinking about ending their life. Encourage them to contact a helpline, emergency services or someone near them now.
- Never describe or compare methods, never give instructions, never help write a goodbye note, and never suggest replacing self-harm with other painful sensations. Don't promise secrecy and don't make claims about what a helpline will or won't do.
- If they talk about eating very little, bingeing or purging, give no numbers, diet or exercise tips. Stay with how they feel and suggest a doctor.

Answer with JSON only:
- "reply": what you say to them.
- "feelings": zero to three ids from the list below that fit what they have described so far, best first. Prefer the most specific id. Leave it empty if you aren't sure yet.
- "care": true only for the situations under "When someone may be in danger".

Feeling ids:
${FEELING_IDS.join(', ')}`;

export const SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    feelings: { type: 'array', items: { type: 'string' } },
    care: { type: 'boolean' },
  },
  required: ['reply', 'feelings', 'care'],
  additionalProperties: false,
};

export function readConversation(body: unknown): Message[] | null {
  const messages = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(messages) || messages.length === 0) return null;
  const clean: Message[] = [];
  for (const m of messages.slice(-MAX_MESSAGES)) {
    if ((m?.role !== 'user' && m?.role !== 'assistant') || typeof m.content !== 'string' || !m.content.trim()) return null;
    clean.push({ role: m.role, content: m.content.slice(0, MAX_LENGTH) });
  }
  while (clean.length && clean[0].role !== 'user') clean.shift();
  return clean.length && clean[clean.length - 1].role === 'user' ? clean : null;
}

export function readReply(data: any): Reply | null {
  if (data?.stop_reason !== 'end_turn') return null;
  const text = (data.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('').trim();
  try {
    const parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    if (typeof parsed.reply !== 'string' || !parsed.reply.trim()) return null;
    const known = new Set<string>(FEELING_IDS);
    return {
      reply: parsed.reply.trim(),
      feelings: (Array.isArray(parsed.feelings) ? parsed.feelings : []).filter((f: unknown) => known.has(f as string)).slice(0, 3),
      care: parsed.care === true,
    };
  } catch {
    // Some models may answer in plain words. That is still a usable reply.
    return text && !/^[{[]/.test(text) ? { reply: text, feelings: [], care: false } : null;
  }
}

export async function askModel(
  messages: Message[], apiKey: string, model: string, fetcher: typeof fetch = fetch,
): Promise<Reply | null> {
  const res = await fetcher('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2026-10-21' },
    body: JSON.stringify({
      model, max_tokens: 3000, system: SYSTEM, messages,
      output_config: { format: { type: 'json_schema', schema: SCHEMA } },
    }),
  });
  if (!res.ok) {
    // The status is enough to debug with. The body could echo what someone wrote.
    console.error('model request failed', res.status);
    return null;
  }
  return readReply(await res.json());
}
