import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getSetting, setSetting } from './db';

export type ReminderSettings = { enabled: boolean; hour: number; minute: number };

const DEFAULT: ReminderSettings = { enabled: false, hour: 20, minute: 0 };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function getReminder(): Promise<ReminderSettings> {
  const raw = await getSetting('reminder');
  if (!raw) return DEFAULT;
  try {
    return { ...DEFAULT, ...JSON.parse(raw) };
  } catch {
    return DEFAULT;
  }
}

export async function applyReminder(settings: ReminderSettings): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (settings.enabled) {
    const perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) {
      await setSetting('reminder', JSON.stringify({ ...settings, enabled: false }));
      return false;
    }
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('daily', {
        name: 'Daily reminder',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Your second for today 🎬',
        body: "Don't lose your streak. It only takes a second.",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: settings.hour,
        minute: settings.minute,
        channelId: 'daily',
      },
    });
  }
  await setSetting('reminder', JSON.stringify(settings));
  return true;
}
