import { namesOf, questionFor } from '../wheel/feelings';
import type { Item } from './types';

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' });

/** A copy people can actually read, plus the raw data underneath for moving elsewhere. */
export function exportText(items: Item[]): string {
  const entries = items.filter((i) => i.kind === 'entry').sort((a, b) => a.at.localeCompare(b.at));
  const notes = items.filter((i) => i.kind === 'note');
  const lines = ['What The Feels', `Saved ${when(new Date().toISOString())}`, ''];
  for (const e of entries) {
    lines.push(when(e.at), namesOf(e.feelings) + (e.strength ? ` (strength ${e.strength} of 5)` : ''));
    const first = [e.about?.join(', '), e.why].filter(Boolean).join('. ');
    if (first) lines.push(`${questionFor(e.feelings[0])} ${first}`);
    for (const t of e.talk ?? []) lines.push(`${t.ask} ${t.answer}`);
    if (e.journal) lines.push(e.journal);
    lines.push('');
  }
  if (notes.length) lines.push('Notes for later', '');
  for (const n of notes) {
    lines.push(`${n.doneAt ? '[done] ' : ''}${n.text}${n.about ? ` (about ${n.about})` : ''}${n.remindAt ? `, reminder ${when(n.remindAt)}` : ''}`);
  }
  return lines.join('\n') + '\n\n--- data ---\n' + JSON.stringify({ version: 1, entries, notes }, null, 1);
}
