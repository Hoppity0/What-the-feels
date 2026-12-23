export const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** Local calendar day, so an entry at 1 a.m. lands on the day the person thinks it did. */
export const dayKey = (d: Date | string) => {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export function dayName(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  if (days === 0) return 'Today';
  if (days === -1) return 'Yesterday';
  if (days === 1) return 'Tomorrow';
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
}

const at = (days: number, hour: number, from: Date) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + days, hour);

/** Quick choices for a reminder. Any that have already passed are left out. */
export function reminderChoices(now = new Date()): { label: string; date: Date }[] {
  const toSaturday = (6 - now.getDay() + 7) % 7;
  return [
    { label: 'Tonight', date: at(0, 20, now) },
    { label: 'Tomorrow morning', date: at(1, 9, now) },
    { label: toSaturday === 0 || now.getDay() === 0 ? 'Next Saturday' : 'Saturday', date: at(toSaturday === 0 ? 7 : toSaturday, 11, now) },
    { label: 'In a week', date: at(7, 19, now) },
  ].filter((c) => c.date.getTime() > now.getTime() + 15 * 60000);
}
