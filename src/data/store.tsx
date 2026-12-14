import { createContext, useContext } from 'react';

import type { AgendaEntry } from '@/domain/agenda';
import type { LocalDate } from '@/domain/dates';
import type { Cents } from '@/domain/money';
import type { Note, Order } from '@/domain/orders';
import type { Customer, Frequency, Payment, PaymentMethod, Sale, SaleItem, SaleState } from '@/domain/sales';
import type { StockItem, Trip, TripState } from '@/domain/trips';

/**
 * What every screen uses. Two implementations: the in-memory demo (demoStore.tsx) and the real
 * one backed by fiados-api (serverStore.tsx). Screens don't know which one they're talking to.
 */
export interface AvailableItem {
  item: StockItem;
  trip: Trip;
  /** Pieces left. */
  remaining: number;
  /** Cost per piece in pesos. */
  unitCost: Cents;
}

export interface TripView {
  trip: Trip;
  state: TripState;
}

export interface SaleView {
  sale: Sale;
  customer: Customer;
  state: SaleState;
}

export interface NewSale {
  customer: { id: string } | { name: string };
  items: SaleItem[];
  installment: Cents;
  frequency: Frequency;
  firstDueDate: LocalDate;
  /** Delivering a pending order: it gets linked to the new sale. */
  orderId?: string;
  /** Moving an agenda entry to customers: it gets marked as moved. */
  agendaId?: string;
}

export interface CustomerChanges {
  name: string;
  phone: string | null;
  notes: string | null;
}

export interface Features {
  /** Compras tab: purchases, stock and profit (not in the first paid version). */
  purchases: boolean;
  /** Orders and notes inside each customer (not in the first paid version). */
  orders: boolean;
}

export interface StoreValue {
  mode: 'demo' | 'server';
  features: Features;
  account: { email: string; businessName: string };
  today: LocalDate;
  customers: Customer[];
  /** Payments that count toward balances. */
  payments: Payment[];
  /** Voided payments: history only, never in a balance. */
  voidedPayments: Payment[];
  /** Every sale with its customer and computed balance/status. */
  sales: SaleView[];
  /** Pending orders (not delivered yet), oldest first. */
  orders: Order[];
  notes: Note[];
  /** Agenda entries, newest first. */
  agenda: AgendaEntry[];
  /** Shopping trips, newest first, with cost and profit. */
  trips: TripView[];
  /** Garments with pieces left to sell, newest trip first. */
  available: AvailableItem[];
  /** Reloads everything from the server (pull to refresh). */
  refresh: () => Promise<void>;
  /**
   * Actions resolve once the change is saved (on the server, in server mode) and reject with
   * an ApiError otherwise; screens show errorMessage(error).
   * @param requestId generated once per payment screen, so tapping "Anotar" again after a
   *                  network error can never record the same payment twice
   */
  addPayment: (saleId: string, amount: Cents, method: PaymentMethod, requestId: string) => Promise<void>;
  /** "Lo anoté mal": the payment stops counting and the balance goes back up. */
  voidPayment: (paymentId: string) => Promise<void>;
  /** Full replacement: the form always sends name, phone and notes. Phone already normalized (E.164) or null. */
  updateCustomer: (customerId: string, changes: CustomerChanges) => Promise<void>;
  /** Only when she owes nothing; her sales and payments go with her. Agenda entries stay, unlinked. */
  deleteCustomer: (customerId: string) => Promise<void>;
  /** Only a sale without payments (void them first). */
  deleteSale: (saleId: string) => Promise<void>;
  deleteAgenda: (entryId: string) => Promise<void>;
  addSale: (input: NewSale) => Promise<void>;
  addAgenda: (entry: Pick<AgendaEntry, 'name' | 'customerId' | 'total' | 'text'>) => Promise<void>;
  addTrip: (trip: Omit<Trip, 'id'>, items: Omit<StockItem, 'id' | 'tripId'>[]) => Promise<void>;
  addOrder: (order: Omit<Order, 'id' | 'createdAt' | 'saleId'>) => Promise<void>;
  removeOrder: (orderId: string) => Promise<void>;
  addNote: (customerId: string, text: string) => Promise<void>;
  removeNote: (noteId: string) => Promise<void>;
  /** Demo only. */
  resetDemo?: () => void;
}

export const StoreContext = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside a store provider');
  return value;
}
