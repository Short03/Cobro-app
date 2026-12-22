import { useMemo, useReducer, type ReactNode } from 'react';

import { today as getToday, type LocalDate } from '@/domain/dates';
import type { Cents } from '@/domain/money';
import {
  computeSale,
  type Frequency,
  type PaymentMethod,
  type Sale,
  type SaleItem,
} from '@/domain/sales';

import type { AgendaEntry } from '@/domain/agenda';
import type { Order } from '@/domain/orders';
import { computeTrip, type StockItem, type Trip } from '@/domain/trips';

import { buildDemoData, type DemoData } from './demo';
import { StoreContext, type CustomerChanges, type Features, type StoreValue } from './store';

/**
 * The demo shows exactly what a real account gets (same flags as serverStore). App Review
 * rejects features shown in a demo that users cannot use (guidelines 2.1 and 2.3).
 */
const DEMO_FEATURES: Features = { purchases: false, orders: false };

/**
 * In-memory store with sample data at the real business scale. Used to show the app (to other
 * sellers too) without an account, with the same features as a real account. Nothing is saved.
 */
type Action =
  | { type: 'addPayment'; saleId: string; amount: Cents; method: PaymentMethod; date: LocalDate }
  | { type: 'updateCustomer'; customerId: string; changes: CustomerChanges }
  | { type: 'deleteCustomer'; customerId: string }
  | { type: 'deleteSale'; saleId: string }
  | { type: 'deleteAgenda'; entryId: string }
  | { type: 'voidPayment'; paymentId: string; date: LocalDate }
  | { type: 'addSale'; customer: { id: string } | { name: string }; items: SaleItem[];
      installment: Cents; frequency: Frequency; firstDueDate: LocalDate; date: LocalDate;
      /** Delivering a pending order: it gets linked to the new sale. */
      orderId?: string;
      /** Moving an agenda entry to customers: it gets marked and its text becomes a note. */
      agendaId?: string }
  | { type: 'addAgenda'; entry: Pick<AgendaEntry, 'name' | 'customerId' | 'total' | 'text'>; date: LocalDate }
  | { type: 'addOrder'; order: Omit<Order, 'id' | 'createdAt' | 'saleId'>; date: LocalDate }
  | { type: 'removeOrder'; orderId: string }
  | { type: 'addNote'; customerId: string; text: string; date: LocalDate }
  | { type: 'removeNote'; noteId: string }
  | { type: 'addTrip'; trip: Omit<Trip, 'id'>; items: Omit<StockItem, 'id' | 'tripId'>[] }
  | { type: 'reset'; data: DemoData };

let nextId = 1000;
const newId = (prefix: string) => `${prefix}${nextId++}`;

function reducer(state: DemoData, action: Action): DemoData {
  switch (action.type) {
    case 'addPayment':
      return {
        ...state,
        payments: [...state.payments, {
          id: newId('p'), saleId: action.saleId, amount: action.amount, method: action.method, date: action.date,
        }],
      };
    case 'updateCustomer': {
      const { name, phone, notes } = action.changes;
      return {
        ...state,
        customers: state.customers.map((c) => (c.id === action.customerId
          ? { ...c, name: name.trim(), phone: phone ?? undefined, notes: notes ?? undefined }
          : c)),
      };
    }
    case 'deleteCustomer': {
      const gone = new Set(state.sales.filter((s) => s.customerId === action.customerId).map((s) => s.id));
      return {
        ...state,
        customers: state.customers.filter((c) => c.id !== action.customerId),
        sales: state.sales.filter((s) => !gone.has(s.id)),
        payments: state.payments.filter((p) => !gone.has(p.saleId)),
        voidedPayments: state.voidedPayments.filter((p) => !gone.has(p.saleId)),
        orders: state.orders.filter((o) => o.customerId !== action.customerId),
        notes: state.notes.filter((n) => n.customerId !== action.customerId),
        agenda: state.agenda.map((a) => (a.customerId === action.customerId ? { ...a, customerId: null } : a)),
      };
    }
    case 'deleteSale':
      return {
        ...state,
        sales: state.sales.filter((s) => s.id !== action.saleId),
        voidedPayments: state.voidedPayments.filter((p) => p.saleId !== action.saleId),
      };
    case 'deleteAgenda':
      return { ...state, agenda: state.agenda.filter((a) => a.id !== action.entryId) };
    case 'voidPayment': {
      const payment = state.payments.find((p) => p.id === action.paymentId);
      if (!payment) return state;
      return {
        ...state,
        payments: state.payments.filter((p) => p.id !== action.paymentId),
        voidedPayments: [...state.voidedPayments, { ...payment, voidedOn: action.date }],
      };
    }
    case 'addSale': {
      let customers = state.customers;
      let customerId: string;
      if ('id' in action.customer) {
        customerId = action.customer.id;
      } else {
        customerId = newId('c');
        customers = [...customers, { id: customerId, name: action.customer.name.trim(), createdAt: action.date }];
      }
      const sale: Sale = {
        id: newId('s'), customerId, items: action.items, installment: action.installment,
        frequency: action.frequency, firstDueDate: action.firstDueDate, createdAt: action.date,
      };
      const orders = action.orderId
        ? state.orders.map((o) => (o.id === action.orderId ? { ...o, saleId: sale.id } : o))
        : state.orders;
      let { agenda, notes } = state;
      const entry = action.agendaId ? agenda.find((a) => a.id === action.agendaId) : undefined;
      if (entry) {
        agenda = agenda.map((a) => (a.id === entry.id ? { ...a, customerId, movedAt: action.date } : a));
        if (entry.text.trim()) {
          notes = [...notes, { id: newId('n'), customerId, text: entry.text.trim(), createdAt: action.date }];
        }
      }
      return { ...state, customers, sales: [...state.sales, sale], orders, agenda, notes };
    }
    case 'addAgenda':
      return {
        ...state,
        agenda: [...state.agenda, { ...action.entry, id: newId('a'), createdAt: action.date, movedAt: null }],
      };
    case 'addOrder':
      return { ...state, orders: [...state.orders, { ...action.order, id: newId('o'), createdAt: action.date, saleId: null }] };
    case 'removeOrder':
      return { ...state, orders: state.orders.filter((o) => o.id !== action.orderId) };
    case 'addNote':
      return {
        ...state,
        notes: [...state.notes, { id: newId('n'), customerId: action.customerId, text: action.text.trim(), createdAt: action.date }],
      };
    case 'removeNote': {
      return { ...state, notes: state.notes.filter((n) => n.id !== action.noteId) };
    }
    case 'addTrip': {
      const tripId = newId('t');
      const items = action.items.map((item) => ({ ...item, id: newId('i'), tripId }));
      return { ...state, trips: [...state.trips, { ...action.trip, id: tripId }], stock: [...state.stock, ...items] };
    }
    case 'reset':
      return action.data;
  }
}

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const today = getToday();
  const [state, dispatch] = useReducer(reducer, today, buildDemoData);

  const value = useMemo<StoreValue>(() => {
    const byId = new Map(state.customers.map((c) => [c.id, c]));
    const sales = state.sales.map((sale) => ({
      sale,
      customer: byId.get(sale.customerId)!,
      state: computeSale(sale, state.payments, today),
    }));
    const trips = [...state.trips]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((trip) => ({ trip, state: computeTrip(trip, state.stock, sales) }));
    const available = trips.flatMap(({ trip, state: t }) =>
      t.items.filter((v) => v.remaining > 0).map((v) => ({ item: v.item, trip, remaining: v.remaining, unitCost: v.unitCost })));
    return {
      today,
      customers: state.customers,
      payments: state.payments,
      voidedPayments: state.voidedPayments,
      sales,
      trips,
      available: DEMO_FEATURES.purchases ? available : [],
      orders: DEMO_FEATURES.orders ? state.orders.filter((o) => !o.saleId) : [],
      notes: state.notes,
      agenda: [...state.agenda].reverse(),
      mode: 'demo',
      features: DEMO_FEATURES,
      account: { email: 'demo@donti.mx', businessName: 'DONTi (demo)' },
      refresh: async () => {},
      addPayment: async (saleId, amount, method) => dispatch({ type: 'addPayment', saleId, amount, method, date: today }),
      updateCustomer: async (customerId, changes) => dispatch({ type: 'updateCustomer', customerId, changes }),
      deleteCustomer: async (customerId) => dispatch({ type: 'deleteCustomer', customerId }),
      deleteSale: async (saleId) => dispatch({ type: 'deleteSale', saleId }),
      deleteAgenda: async (entryId) => dispatch({ type: 'deleteAgenda', entryId }),
      voidPayment: async (paymentId) => dispatch({ type: 'voidPayment', paymentId, date: today }),
      addSale: async (input) => dispatch({ type: 'addSale', ...input, date: today }),
      addTrip: async (trip, items) => dispatch({ type: 'addTrip', trip, items }),
      addAgenda: async (entry) => dispatch({ type: 'addAgenda', entry, date: today }),
      addOrder: async (order) => dispatch({ type: 'addOrder', order, date: today }),
      removeOrder: async (orderId) => dispatch({ type: 'removeOrder', orderId }),
      addNote: async (customerId, text) => dispatch({ type: 'addNote', customerId, text, date: today }),
      removeNote: async (noteId) => dispatch({ type: 'removeNote', noteId }),
      resetDemo: () => dispatch({ type: 'reset', data: buildDemoData(today) }),
    };
  }, [state, today]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
