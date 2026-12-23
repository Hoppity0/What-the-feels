import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Note } from '../data/types';

const CHANNEL = 'notes';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Asked for only when someone sets their first reminder. */
export async function askToRemind(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Notes for later',
      importance: Notifications.AndroidImportance.DEFAULT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
  }
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  if (!now.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
}

/** Local notifications only: nothing about a reminder is sent to any server. */
export async function setReminder(note: Note, showText: boolean) {
  await clearReminder(note.id);
  if (!note.remindAt || note.doneAt) return;
  const date = new Date(note.remindAt);
  if (date.getTime() <= Date.now()) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier: note.id,
    content: {
      title: 'What The Feels',
      body: showText ? note.text.slice(0, 160) : 'You left yourself a note.',
      data: { noteId: note.id },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
  });
}

export const clearReminder = (id: string) => Notifications.cancelScheduledNotificationAsync(id);

export async function clearAllReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}

export function onReminderTap(open: (noteId: string) => void) {
  const read = (r: Notifications.NotificationResponse | null) => {
    const id = r?.notification.request.content.data?.noteId;
    if (typeof id === 'string') open(id);
  };
  read(Notifications.getLastNotificationResponse());
  const sub = Notifications.addNotificationResponseReceivedListener(read);
  return () => sub.remove();
}
