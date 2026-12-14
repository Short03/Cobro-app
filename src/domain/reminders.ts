import { addDays, type LocalDate } from './dates';
import { formatMoney, type Cents } from './money';
import { computeSale, type Customer, type Payment, type Sale } from './sales';

/** Time of day for the daily reminder, in the phone's local time. */
export interface ReminderTime {
  hour: number;
  minute: number;
}

/** Saved on the phone only: it's a preference of this device, not business data. */
export interface ReminderSettings extends ReminderTime {
  enabled: boolean;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = { enabled: true, hour: 9, minute: 0 };

/** How many days ahead the phone keeps scheduled (iOS allows 64 pending local notifications). */
export const REMINDER_DAYS_AHEAD = 30;

export interface DailyDigest {
  date: LocalDate;
  title: string;
  body: string;
}

/** "9:00 am", "6:30 pm" */
export function formatReminderTime({ hour, minute }: ReminderTime): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
}

/** Moves the time by `minutes`, staying within 6:00 am – 10:00 pm. */
export function shiftReminderTime(time: ReminderTime, minutes: number): ReminderTime {
  const total = Math.min(22 * 60, Math.max(6 * 60, time.hour * 60 + time.minute + minutes));
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

interface Group {
  customerIds: Set<string>;
  amount: Cents;
}

/**
 * What the reminder says on `date`, assuming no more payments arrive before then. When she
 * records a payment the app reschedules, so the text is always based on the latest data.
 */
export function dailyDigest(sales: Sale[], payments: Payment[], customers: Customer[], date: LocalDate): DailyDigest {
  const dueToday: Group = { customerIds: new Set(), amount: 0 };
  const overdue: Group = { customerIds: new Set(), amount: 0 };

  for (const sale of sales) {
    const state = computeSale(sale, payments, date);
    if (state.status === 'PAID') continue;
    const group = state.status === 'OVERDUE' ? overdue : state.nextDueDate === date ? dueToday : null;
    if (!group) continue;
    group.customerIds.add(sale.customerId);
    group.amount += state.amountDueNow;
  }

  const nameOf = (id: string) => customers.find((c) => c.id === id)?.name ?? 'una clienta';
  const describe = (group: Group, one: (name: string) => string, many: (count: number) => string) => {
    const count = group.customerIds.size;
    const who = count === 1 ? one(nameOf([...group.customerIds][0])) : many(count);
    return `${who}: ${formatMoney(group.amount)}`;
  };

  const lines: string[] = [];
  if (dueToday.customerIds.size > 0) {
    lines.push(describe(dueToday, (name) => `Hoy le toca pagar a ${name}`, (n) => `Hoy te toca cobrar a ${n} clientas`));
  }
  if (overdue.customerIds.size > 0) {
    lines.push(describe(overdue, (name) => `${name} está atrasada`, (n) => `${n} clientas están atrasadas`));
  }

  if (lines.length === 0) {
    return { date, title: 'Hoy no tienes cobros', body: 'Nadie te debe pagar hoy. ¡Que tengas buen día!' };
  }
  return { date, title: 'Tus cobros de hoy', body: lines.join('\n') };
}

/** The reminders for today and the next days, one per day. */
export function upcomingDigests(sales: Sale[], payments: Payment[], customers: Customer[], today: LocalDate): DailyDigest[] {
  return Array.from({ length: REMINDER_DAYS_AHEAD }, (_, i) => dailyDigest(sales, payments, customers, addDays(today, i)));
}
