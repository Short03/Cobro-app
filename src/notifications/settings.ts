import * as SecureStore from 'expo-secure-store';

import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '@/domain/reminders';

const KEY = 'donti.dailyReminder';

/** null = never saved (first launch), so the app knows to ask for notification permission. */
export async function loadSettings(): Promise<ReminderSettings | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? { ...DEFAULT_REMINDER_SETTINGS, ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

export async function saveSettings(settings: ReminderSettings): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(settings));
}
