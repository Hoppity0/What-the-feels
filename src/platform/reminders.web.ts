import type { Note } from '../data/types';
export const askToRemind = async () => true;
export const setReminder = async (_: Note, __: boolean) => {};
export const clearReminder = async (_: string) => {};
export const clearAllReminders = async () => {};
export const onReminderTap = (_: (noteId: string) => void) => () => {};
