import { toLocalDate, type LocalDate } from '@/domain/dates';
import type { Cents } from '@/domain/money';
import type { AgendaEntry } from '@/domain/agenda';
import type { Customer, Frequency, Payment, PaymentMethod, Sale } from '@/domain/sales';

/**
 * The server speaks pesos with 2 decimals (BigDecimal) and instants in UTC; the app speaks
 * integer cents and local calendar dates. All conversions live here.
 */
export const toCents = (amount: number): Cents => Math.round(amount * 100);
export const toPesos = (cents: Cents): number => cents / 100;

/** "2026-11-23T03:10:00Z" → "2026-11-22" in Mexico (the phone's zone), not the UTC date. */
export const toLocal = (instant: string): LocalDate => toLocalDate(new Date(instant));

export interface CustomerDto { id: string; fullName: string; phone: string | null; notes: string | null; createdAt: string }
export interface SaleDto {
  id: string; customerId: string; installmentAmount: number; frequency: Frequency; firstDueDate: LocalDate;
  createdAt: string; items: { garment: string; size: string; color: string; unitPrice: number; quantity: number }[];
}
export interface PaymentDto {
  id: string; saleId: string; amount: number; method: PaymentMethod;
  status: 'APPLIED' | 'NEEDS_REVIEW' | 'VOIDED'; paidAt: string; voidedAt: string | null;
}
export interface AgendaDto {
  id: string; name: string; totalAmount: number | null; text: string; customerId: string | null;
  movedAt: string | null; createdAt: string;
}
export interface MeDto { email: string; businessName: string }

export const customerFrom = (dto: CustomerDto): Customer => ({
  id: dto.id, name: dto.fullName, phone: dto.phone ?? undefined, notes: dto.notes ?? undefined, createdAt: toLocal(dto.createdAt),
});

/**
 * Only the inputs of the sale: balance, next due date and status are recomputed on the phone
 * with the same rules as the server (domain/sales.ts mirrors CreditSale.recalculate).
 */
export const saleFrom = (dto: SaleDto): Sale => ({
  id: dto.id,
  customerId: dto.customerId,
  items: dto.items.map((i) => ({ garment: i.garment, size: i.size, color: i.color, unitPrice: toCents(i.unitPrice), quantity: i.quantity })),
  installment: toCents(dto.installmentAmount),
  frequency: dto.frequency,
  firstDueDate: dto.firstDueDate,
  createdAt: toLocal(dto.createdAt),
});

const paymentFrom = (p: PaymentDto): Payment => ({
  id: p.id, saleId: p.saleId, amount: toCents(p.amount), method: p.method, date: toLocal(p.paidAt),
  ...(p.voidedAt && { voidedOn: toLocal(p.voidedAt) }),
});

/** Voided and under-review payments don't count toward the balance, so they're left out. */
export const paymentsFrom = (dtos: PaymentDto[]): Payment[] => dtos.filter((p) => p.status === 'APPLIED').map(paymentFrom);

/** Kept apart so the history can still show them. */
export const voidedPaymentsFrom = (dtos: PaymentDto[]): Payment[] => dtos.filter((p) => p.status === 'VOIDED').map(paymentFrom);

export const agendaFrom = (dto: AgendaDto): AgendaEntry => ({
  id: dto.id, name: dto.name, customerId: dto.customerId,
  total: dto.totalAmount === null ? null : toCents(dto.totalAmount),
  text: dto.text, createdAt: toLocal(dto.createdAt), movedAt: dto.movedAt ? toLocal(dto.movedAt) : null,
});

/** Idempotency key for a payment. Random v4 UUID; uniqueness only matters per sale. */
export function newRequestId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
