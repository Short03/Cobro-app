import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '@/domain/reminders';

/** Web build (development preview only): same as settings.ts but in localStorage. */
const KEY = 'donti.dailyReminder';

export async function loadSettings(): Promise<ReminderSettings | null> {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_REMINDER_SETTINGS, ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

export async function saveSettings(settings: ReminderSettings): Promise<void> {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}
