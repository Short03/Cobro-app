import type { DailyDigest, ReminderTime } from '@/domain/reminders';

/**
 * Web build (development preview only): browsers can't schedule notifications for future days,
 * so reminders are a no-op here. The real app is iOS, which uses scheduler.ts.
 */
export type PermissionState = 'granted' | 'denied' | 'undetermined';

export const getPermission = async (): Promise<PermissionState> => 'undetermined';
export const requestPermission = async (): Promise<PermissionState> => 'undetermined';
export const scheduleDigests = async (_digests: DailyDigest[], _time: ReminderTime) => {};
export const cancelReminders = async () => {};
export const useOpenedFromReminder = (_onOpen: () => void) => {};
