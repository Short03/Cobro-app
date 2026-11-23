/**
 * Calendar dates as 'YYYY-MM-DD' strings (like Java's LocalDate): no time, no time zone,
 * so "due today" never shifts because of UTC conversions.
 */
export type LocalDate = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toLocalDate(date: Date): LocalDate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function today(): LocalDate {
  return toLocalDate(new Date());
}

function parts(date: LocalDate): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

/** Noon avoids DST edge cases when adding days. */
function toDate(date: LocalDate): Date {
  const [y, m, d] = parts(date);
  return new Date(y, m - 1, d, 12);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const result = toDate(date);
  result.setDate(result.getDate() + days);
  return toLocalDate(result);
}

/** Like Java's plusMonths: Jan 31 + 1 month = Feb 28 (clamped, not overflowed into March). */
export function addMonths(date: LocalDate, months: number): LocalDate {
  const [y, m, d] = parts(date);
  const totalMonths = y * 12 + (m - 1) + months;
  const year = Math.floor(totalMonths / 12);
  const month = totalMonths % 12;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return `${year}-${pad(month + 1)}-${pad(Math.min(d, lastDay))}`;
}

export function diffDays(from: LocalDate, to: LocalDate): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "21 nov" */
export function formatShort(date: LocalDate): string {
  const [, m, d] = parts(date);
  return `${d} ${MONTHS[m - 1]}`;
}

/** "Sábado, 21 de noviembre" */
export function formatLong(date: LocalDate): string {
  const [, m, d] = parts(date);
  const weekday = WEEKDAYS[toDate(date).getDay()];
  return `${weekday[0].toUpperCase()}${weekday.slice(1)}, ${d} de ${MONTHS_LONG[m - 1]}`;
}

/** "hoy", "mañana", "martes 24", or "21 nov" when further away. */
export function formatRelative(date: LocalDate, reference: LocalDate): string {
  const days = diffDays(reference, date);
  if (days === 0) return 'hoy';
  if (days === 1) return 'mañana';
  if (days === -1) return 'ayer';
  if (days > 1 && days < 7) return `${WEEKDAYS[toDate(date).getDay()]} ${parts(date)[2]}`;
  return formatShort(date);
}

/*
 * Quincena (semi-monthly payday): the 15th and the last day of every month, which is when
 * most salaried workers in Mexico get paid. Paydays are numbered so stepping is plain addition.
 */
function paydayIndex(date: LocalDate): number {
  const [y, m, d] = parts(date);
  return (y * 12 + (m - 1)) * 2 + (d <= 15 ? 0 : 1);
}

function paydayAt(index: number): LocalDate {
  const totalMonths = Math.floor(index / 2);
  const year = Math.floor(totalMonths / 12);
  const month = totalMonths % 12;
  const day = index % 2 === 0 ? 15 : new Date(year, month + 1, 0).getDate();
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

/** The payday on or after `date`, moved `count` paydays: (Nov 22, 0) → Nov 30, (Nov 22, 1) → Dec 15. */
export function addPaydays(date: LocalDate, count: number): LocalDate {
  return paydayAt(paydayIndex(date) + count);
}

/** First payday strictly after `date`. */
export function nextPayday(date: LocalDate): LocalDate {
  const sameOrNext = addPaydays(date, 0);
  return sameOrNext === date ? addPaydays(date, 1) : sameOrNext;
}

/** Last payday strictly before `date`. */
export function previousPayday(date: LocalDate): LocalDate {
  return addPaydays(date, -1);
}
