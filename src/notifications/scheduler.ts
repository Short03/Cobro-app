import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import type { DailyDigest, ReminderTime } from '@/domain/reminders';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

const KIND = 'daily-reminder';

// Show the reminder as a banner even if she has the app open at that moment.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const toState = (status: Notifications.PermissionStatus): PermissionState =>
  status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';

export async function getPermission(): Promise<PermissionState> {
  return toState((await Notifications.getPermissionsAsync()).status);
}

/** Shows the iOS "Allow notifications?" prompt the first time; later calls just return the answer. */
export async function requestPermission(): Promise<PermissionState> {
  return toState((await Notifications.requestPermissionsAsync()).status);
}

// Data can change several times in a row (refresh, then a payment): run one reschedule at a time
// so a "cancel all" never wipes reminders that a newer call already scheduled.
let queue: Promise<void> = Promise.resolve();
function serially(task: () => Promise<void>): Promise<void> {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

/** Replaces every scheduled reminder with one per digest, at `time` on its date. */
export function scheduleDigests(digests: DailyDigest[], time: ReminderTime): Promise<void> {
  return serially(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = Date.now();
    for (const digest of digests) {
      const [y, m, d] = digest.date.split('-').map(Number);
      const at = new Date(y, m - 1, d, time.hour, time.minute);
      if (at.getTime() <= now) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: digest.title, body: digest.body, sound: 'default', data: { kind: KIND } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
      });
    }
  });
}

export function cancelReminders(): Promise<void> {
  return serially(() => Notifications.cancelAllScheduledNotificationsAsync());
}

/** Calls `onOpen` when the app was opened by tapping a daily reminder. */
export function useOpenedFromReminder(onOpen: () => void) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (response?.notification.request.content.data?.kind !== KIND) return;
    Notifications.clearLastNotificationResponse();
    onOpen();
  }, [response, onOpen]);
}
