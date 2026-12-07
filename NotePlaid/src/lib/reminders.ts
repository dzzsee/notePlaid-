import * as Notifications from 'expo-notifications';

// Show reminders as banners even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function scheduleReminder(noteId: string, title: string, at: number): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title: title || 'Reminder',
      body: 'Tap to open your note',
      data: { noteId },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at) },
  });
}

export async function cancelReminder(reminderId: string | null): Promise<void> {
  if (!reminderId) return;
  await Notifications.cancelScheduledNotificationAsync(reminderId).catch(() => undefined);
}

export type ReminderPreset = 'hour' | 'tonight' | 'tomorrow' | 'nextWeek';

/** Labels come from i18n (`preset.<id>`). */
export const reminderPresets: ReminderPreset[] = ['hour', 'tonight', 'tomorrow', 'nextWeek'];

/** Resolves a preset to a timestamp in the future. */
export function presetTime(preset: ReminderPreset, now = new Date()): number {
  const d = new Date(now);
  switch (preset) {
    case 'hour':
      d.setHours(d.getHours() + 1, 0, 0, 0);
      return d.getTime();
    case 'tonight':
      d.setHours(20, 0, 0, 0);
      if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
      return d.getTime();
    case 'tomorrow':
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
      return d.getTime();
    case 'nextWeek':
      d.setDate(d.getDate() + 7);
      d.setHours(9, 0, 0, 0);
      return d.getTime();
  }
}
