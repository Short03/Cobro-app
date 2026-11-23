import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react';

import { today as getToday, type LocalDate } from '@/domain/dates';
import type { Cents } from '@/domain/money';
import {
  computeSale,
  type Customer,
  type Frequency,
  type Payment,
  type PaymentMethod,
  type Sale,
  type SaleItem,
  type SaleState,
} from '@/domain/sales';

import type { AgendaEntry } from '@/domain/agenda';
import type { Note, Order } from '@/domain/orders';
import { computeTrip, type StockItem, type Trip, type TripState } from '@/domain/trips';

import { buildDemoData, type DemoData } from './demo';

/**
 * In-memory store for the demo. The screens only talk to this hook, so swapping it for API
 * calls later (TanStack Query) doesn't touch the UI.
 */
type Action =
  | { type: 'addPayment'; saleId: string; amount: Cents; method: PaymentMethod; date: LocalDate }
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

interface StoreValue {
  today: LocalDate;
  customers: Customer[];
  payments: Payment[];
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
  addPayment: (saleId: string, amount: Cents, method: PaymentMethod) => void;
  addSale: (input: Omit<Extract<Action, { type: 'addSale' }>, 'type' | 'date'>) => void;
  addTrip: (trip: Omit<Trip, 'id'>, items: Omit<StockItem, 'id' | 'tripId'>[]) => void;
  addAgenda: (entry: Pick<AgendaEntry, 'name' | 'customerId' | 'total' | 'text'>) => void;
  addOrder: (order: Omit<Order, 'id' | 'createdAt' | 'saleId'>) => void;
  removeOrder: (orderId: string) => void;
  addNote: (customerId: string, text: string) => void;
  removeNote: (noteId: string) => void;
  resetDemo: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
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
      sales,
      trips,
      available,
      orders: state.orders.filter((o) => !o.saleId),
      notes: state.notes,
      agenda: [...state.agenda].reverse(),
      addPayment: (saleId, amount, method) => dispatch({ type: 'addPayment', saleId, amount, method, date: today }),
      addSale: (input) => dispatch({ type: 'addSale', ...input, date: today }),
      addTrip: (trip, items) => dispatch({ type: 'addTrip', trip, items }),
      addAgenda: (entry) => dispatch({ type: 'addAgenda', entry, date: today }),
      addOrder: (order) => dispatch({ type: 'addOrder', order, date: today }),
      removeOrder: (orderId) => dispatch({ type: 'removeOrder', orderId }),
      addNote: (customerId, text) => dispatch({ type: 'addNote', customerId, text, date: today }),
      removeNote: (noteId) => dispatch({ type: 'removeNote', noteId }),
      resetDemo: () => dispatch({ type: 'reset', data: buildDemoData(today) }),
    };
  }, [state, today]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside <StoreProvider>');
  return value;
}
