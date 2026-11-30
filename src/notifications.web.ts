/** Web preview only: local notifications are a phone feature. */
export type ReminderSettings = { enabled: boolean; hour: number; minute: number };

let current: ReminderSettings = { enabled: true, hour: 20, minute: 30 };

export async function getReminder(): Promise<ReminderSettings> {
  return current;
}

export async function applyReminder(settings: ReminderSettings): Promise<boolean> {
  current = settings;
  return true;
}
