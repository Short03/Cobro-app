import { addDays, addMonths, addPaydays, diffDays, type LocalDate } from './dates';
import type { Cents } from './money';

/**
 * SEMI_MONTHLY = quincena: the 15th and the last day of each month (paydays in Mexico).
 * BIWEEKLY (every 14 days) stays for the backend's enum but isn't offered in the app.
 */
export type Frequency = 'WEEKLY' | 'BIWEEKLY' | 'SEMI_MONTHLY' | 'MONTHLY';
export type SaleStatus = 'PENDING' | 'PAID' | 'OVERDUE';
export type PaymentMethod = 'CASH' | 'TRANSFER' | 'GATEWAY';

export interface Customer {
  id: string;
  name: string;
  /** E.164 ("+528112345678"); see domain/phone.ts. */
  phone?: string;
  notes?: string;
  createdAt: LocalDate;
}

export interface SaleItem {
  garment: string;
  size: string;
  color: string;
  unitPrice: Cents;
  quantity: number;
  /** Garment from a shopping trip (inventory); lets the app compute profit. */
  stockItemId?: string;
}

export interface Sale {
  id: string;
  customerId: string;
  items: SaleItem[];
  installment: Cents;
  frequency: Frequency;
  firstDueDate: LocalDate;
  createdAt: LocalDate;
}

export interface Payment {
  id: string;
  saleId: string;
  amount: Cents;
  method: PaymentMethod;
  date: LocalDate;
  /** Set when the payment was voided ("lo anoté mal"): it stays in the history but doesn't count. */
  voidedOn?: LocalDate;
}

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  WEEKLY: 'Semanal',
  BIWEEKLY: 'Cada 2 semanas',
  SEMI_MONTHLY: 'Quincenal',
  MONTHLY: 'Mensual',
};

/** For sentences: "$300 cada quincena". */
export const FREQUENCY_EVERY: Record<Frequency, string> = {
  WEEKLY: 'cada semana',
  BIWEEKLY: 'cada 2 semanas',
  SEMI_MONTHLY: 'cada quincena',
  MONTHLY: 'cada mes',
};

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
  GATEWAY: 'Mercado Pago',
};

export function saleTotal(sale: Pick<Sale, 'items'>): Cents {
  return sale.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

/** Due date after `periods` installments are paid. Always from the FIRST date (no month-end drift). */
export function dueDate(firstDueDate: LocalDate, frequency: Frequency, periods: number): LocalDate {
  switch (frequency) {
    case 'WEEKLY':
      return addDays(firstDueDate, 7 * periods);
    case 'BIWEEKLY':
      return addDays(firstDueDate, 14 * periods);
    case 'SEMI_MONTHLY':
      // firstDueDate is a payday (15th or month end), so this walks 15 → 30/31 → 15 …
      return addPaydays(firstDueDate, periods);
    case 'MONTHLY':
      return addMonths(firstDueDate, periods);
  }
}

export interface SaleState {
  total: Cents;
  paid: Cents;
  balance: Cents;
  status: SaleStatus;
  nextDueDate: LocalDate | null;
  /** Installments needed in total; the last one may be smaller. */
  installmentCount: number;
  installmentsPaid: number;
  /** > 0 when overdue. */
  daysOverdue: number;
  /** What is owed right now: every installment due up to today that isn't covered. */
  amountDueNow: Cents;
}

/**
 * Same rule as CreditSale.recalculate() in the backend:
 * balance 0 → PAID; otherwise next due = first + floor(paid / installment) periods,
 * OVERDUE if that date is before today.
 */
export function computeSale(sale: Sale, payments: Payment[], today: LocalDate): SaleState {
  const total = saleTotal(sale);
  const paid = payments.filter((p) => p.saleId === sale.id).reduce((sum, p) => sum + p.amount, 0);
  const balance = total - paid;
  const installmentCount = Math.ceil(total / sale.installment);
  const installmentsPaid = Math.floor(paid / sale.installment);

  if (balance <= 0) {
    return { total, paid, balance: 0, status: 'PAID', nextDueDate: null, installmentCount,
      installmentsPaid: installmentCount, daysOverdue: 0, amountDueNow: 0 };
  }

  const nextDueDate = dueDate(sale.firstDueDate, sale.frequency, installmentsPaid);
  const daysOverdue = Math.max(0, diffDays(nextDueDate, today));

  // Installments whose due date is today or earlier, minus what's already paid toward them.
  let dueCount = installmentsPaid;
  while (dueCount < installmentCount && dueDate(sale.firstDueDate, sale.frequency, dueCount) <= today) {
    dueCount++;
  }
  const amountDueNow = Math.min(balance, Math.max(0, dueCount * sale.installment - paid));

  return {
    total, paid, balance, nextDueDate, installmentCount, installmentsPaid, daysOverdue,
    status: daysOverdue > 0 ? 'OVERDUE' : 'PENDING',
    amountDueNow: amountDueNow > 0 ? amountDueNow : Math.min(sale.installment, balance),
  };
}

/** Short description of what was bought: "Blusa de lino, jeans". */
export function saleTitle(sale: Pick<Sale, 'items'>): string {
  const names = sale.items.map((item) => item.garment);
  if (names.length <= 2) {
    return names.map((name, i) => (i === 0 ? name : name.toLowerCase())).join(', ');
  }
  return `${names[0]} y ${names.length - 1} más`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
}
