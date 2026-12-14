import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useStore } from '@/data/store';
import { DEFAULT_REMINDER_SETTINGS, upcomingDigests, type ReminderSettings } from '@/domain/reminders';

import {
  cancelReminders, getPermission, requestPermission, scheduleDigests, useOpenedFromReminder, type PermissionState,
} from './scheduler';
import { loadSettings, saveSettings } from './settings';

interface ReminderValue {
  settings: ReminderSettings;
  /** 'denied' means she turned notifications off for the app in iOS Settings. */
  permission: PermissionState;
  update: (changes: Partial<ReminderSettings>) => Promise<void>;
}

const ReminderContext = createContext<ReminderValue | null>(null);

/**
 * Keeps the daily reminder scheduled on the phone: the next days' reminders are recalculated
 * every time the data changes (a sale, a payment, a refresh), so they never need the server.
 */
export function ReminderProvider({ children }: { children: ReactNode }) {
  const { mode, sales, payments, customers, today } = useStore();
  const router = useRouter();
  const [settings, setSettings] = useState<ReminderSettings>(DEFAULT_REMINDER_SETTINGS);
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const saved = await loadSettings();
      // First launch with a real account: ask right away so the reminder works without her
      // having to find the setting. The demo never asks.
      const firstTime = saved === null && mode === 'server';
      const answer = firstTime ? await requestPermission() : await getPermission();
      if (firstTime) await saveSettings(DEFAULT_REMINDER_SETTINGS);
      if (!alive) return;
      setSettings(saved ?? DEFAULT_REMINDER_SETTINGS);
      setPermission(answer);
      setLoaded(true);
    })();
    return () => { alive = false; };
  }, [mode]);

  // She may switch notifications on or off in iOS Settings and come back to the app.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') getPermission().then(setPermission);
    });
    return () => subscription.remove();
  }, []);

  const { enabled, hour, minute } = settings;
  useEffect(() => {
    if (!loaded || mode !== 'server') return;
    if (!enabled || permission !== 'granted') {
      cancelReminders().catch(() => {});
      return;
    }
    // Wait for a quiet second: a refresh can update the data several times in a row.
    const timer = setTimeout(() => {
      const digests = upcomingDigests(sales.map((view) => view.sale), payments, customers, today);
      scheduleDigests(digests, { hour, minute }).catch((error) => console.warn('Could not schedule reminders', error));
    }, 1000);
    return () => clearTimeout(timer);
  }, [loaded, mode, enabled, hour, minute, permission, sales, payments, customers, today]);

  useOpenedFromReminder(useCallback(() => router.navigate('/inicio'), [router]));

  const update = async (changes: Partial<ReminderSettings>) => {
    const next = { ...settings, ...changes };
    setSettings(next);
    await saveSettings(next);
    if (next.enabled && permission !== 'granted') setPermission(await requestPermission());
  };

  return <ReminderContext.Provider value={{ settings, permission, update }}>{children}</ReminderContext.Provider>;
}

export function useReminder(): ReminderValue {
  const value = useContext(ReminderContext);
  if (!value) throw new Error('useReminder must be used inside <ReminderProvider>');
  return value;
}
