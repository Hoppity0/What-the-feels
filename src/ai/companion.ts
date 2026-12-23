import { core, } from '../data/store';
import { Friendly } from '../data/core';
import { getFeeling } from '../wheel/feelings';

export type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; feelings?: string[] };
export type CompanionReply = { reply: string; feelings: string[]; care: boolean };

const errors: Record<string, string> = {
  'signed-out': 'Sign in again to use the companion.',
  'daily-limit': "That's the limit for today. You can still use the wheel and write, and the companion is back tomorrow.",
};

/** Sends this conversation and nothing else: no entries, no history, no name, no email. */
export async function ask(messages: ChatMessage[]): Promise<CompanionReply> {
  const client = core.client();
  if (!client) throw new Friendly("The companion isn't connected in this build.");
  const { data, error } = await client.functions.invoke('companion', {
    body: { messages: messages.map(({ role, content }) => ({ role, content })) },
  });
  if (error) {
    const code = await (error as { context?: Response }).context?.json?.().then((b) => b.error).catch(() => undefined);
    throw new Friendly(errors[code] ?? "The companion couldn't answer. Your message is still here, so you can try again.");
  }
  return { reply: data.reply, care: !!data.care, feelings: (data.feelings ?? []).filter((f: string) => getFeeling(f)) };
}

export async function report(reply: string, reason: 'harmful' | 'offensive' | 'wrong' | 'other') {
  const { error } = await core.client()!.from('reply_reports').insert({ reply: reply.slice(0, 4000), reason });
  if (error) throw new Friendly("The report wasn't sent. Check your connection and try again.");
}
