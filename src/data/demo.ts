import { addDays, addMonths, addPaydays, nextPayday, previousPayday, type LocalDate } from '@/domain/dates';
import { pesos } from '@/domain/money';
import { dueDate, type Customer, type Frequency, type Payment, type PaymentMethod, type Sale, type SaleItem } from '@/domain/sales';
import type { AgendaEntry } from '@/domain/agenda';
import type { Note, Order } from '@/domain/orders';
import type { StockItem, Trip } from '@/domain/trips';

export interface DemoData {
  customers: Customer[];
  sales: Sale[];
  payments: Payment[];
  voidedPayments: Payment[];
  trips: Trip[];
  stock: StockItem[];
  orders: Order[];
  notes: Note[];
  agenda: AgendaEntry[];
}

/**
 * The garments she usually brings: [name, size, color, cost in USD, sale price in MXN].
 * Prices roughly double the cost, which is what outlet resale leaves.
 */
const CATALOG = [
  ['Chamarra de mezclilla', 'L', 'Azul', 30, 1600],
  ['Vestido midi', 'M', 'Verde olivo', 22, 1200],
  ['Bolsa de piel', 'Única', 'Café', 35, 1800],
  ['Tenis blancos', '24', 'Blanco', 30, 1500],
  ['Jeans', '28', 'Azul', 20, 1000],
  ['Blusa de lino', 'S', 'Blanco', 14, 750],
  ['Sudadera oversize', 'M', 'Gris', 18, 950],
  ['Conjunto deportivo', 'S', 'Negro', 25, 1300],
  ['Lentes de sol', 'Única', 'Negro', 15, 800],
  ['Pijama de satén', 'M', 'Rosa', 16, 850],
  ['Abrigo largo', 'M', 'Camel', 45, 2400],
  ['Sandalias', '24', 'Dorado', 14, 700],
] as const;

/**
 * Demo data at her real scale (≈ $50,000 of stock per restock, orders of $5,000–$10,000),
 * built relative to `today` so the presentation always shows overdue, due-today and upcoming
 * customers no matter which day it runs. Replaced by the API later.
 */
export function buildDemoData(today: LocalDate): DemoData {
  const customers: Customer[] = [];
  const sales: Sale[] = [];
  const payments: Payment[] = [];
  const trips: Trip[] = [];
  const stock: StockItem[] = [];
  // Only what a real account can record: Mercado Pago is not connected yet.
  const methods: PaymentMethod[] = ['CASH', 'TRANSFER'];

  function trip(date: LocalDate, exchangeRate: number): string {
    const id = `t${trips.length + 1}`;
    trips.push({ id, date, exchangeRate });
    return id;
  }

  /** Buys one piece of catalog garment `n` on a trip; equal pieces share one stock item. */
  function buy(tripId: string, n: number): string {
    const [garment, size, color, usd, price] = CATALOG[n];
    const same = stock.find((s) => s.tripId === tripId && s.garment === garment);
    if (same) {
      same.quantity++;
      return same.id;
    }
    const id = `i${stock.length + 1}`;
    stock.push({ id, tripId, garment, size, color, quantity: 1, costUsd: usd * 100, suggestedPrice: pesos(price) });
    return id;
  }

  /** Sale lines for catalog garments bought on `tripId` (each one becomes a sold stock item). */
  function lines(tripId: string, garments: number[]): SaleItem[] {
    return garments.map((n) => {
      const stockItemId = buy(tripId, n);
      const [garment, size, color, , price] = CATALOG[n];
      return { garment, size, color, unitPrice: pesos(price), quantity: 1, stockItemId };
    });
  }

  function add(name: string, items: SaleItem[], installment: number, frequency: Frequency,
    firstDueDate: LocalDate, installmentsPaid: number) {
    const customerId = `c${customers.length + 1}`;
    const saleId = `s${sales.length + 1}`;
    const createdAt = addDays(firstDueDate, frequency === 'MONTHLY' ? -30 : -7);
    customers.push({ id: customerId, name, phone: undefined, createdAt });
    sales.push({ id: saleId, customerId, items, installment: pesos(installment), frequency, firstDueDate, createdAt });
    for (let k = 0; k < installmentsPaid; k++) {
      payments.push({
        id: `p${payments.length + 1}`,
        saleId,
        amount: pesos(installment),
        method: methods[(customers.length + k) % methods.length],
        date: dueDate(firstDueDate, frequency, k),
      });
    }
  }

  // Two restocks: a big one months ago (sold out but a few) and a recent one (mostly unsold).
  const older = trip(addDays(today, -190), 18.4);
  const recent = trip(addDays(today, -40), 18.6);

  // ── Still paying ─────────────────────────────────────────────────────────────
  // Overdue 7 days: $6,750 monthly $1,700, 1 paid.
  add('Carmen Díaz', lines(older, [10, 0, 2, 6]), 1700, 'MONTHLY', addMonths(addDays(today, -7), -1), 1);
  // Quincena, overdue since the last payday: $8,100 at $900, 3 paid.
  add('Sofía Mendoza', lines(older, [1, 3, 7, 4, 8, 5, 11, 9]), 900, 'SEMI_MONTHLY', addPaydays(previousPayday(today), -3), 3);
  // Due today: $9,450 weekly $900, 6 paid.
  add('Ana López', lines(older, [10, 2, 0, 3, 7, 9]), 900, 'WEEKLY', addDays(today, -42), 6);
  // Due today: $5,400 weekly $600, 4 paid.
  add('María Torres', lines(recent, [1, 4, 6, 5, 11, 8]), 600, 'WEEKLY', addDays(today, -28), 4);
  // Due in 3 days: $6,450 weekly $650, 4 paid.
  add('Lupita Ruiz', lines(recent, [3, 0, 7, 1, 9]), 650, 'WEEKLY', addDays(today, -25), 4);
  // Quincena, due next payday: $9,600 at $1,200, 4 paid.
  add('Elena García', lines(older, [10, 2, 3, 0, 7, 4]), 1200, 'SEMI_MONTHLY', addPaydays(nextPayday(today), -4), 4);
  // Due in 10 days: $7,900 monthly $1,600, 2 paid.
  add('Gabriela Ortiz', lines(older, [2, 10, 1, 6, 5, 8]), 1600, 'MONTHLY', addMonths(addDays(today, 10), -2), 2);

  // ── Already paid everything (that money is in "Total cobrado") ──────────────
  add('Rosa Jiménez', lines(older, [0, 1, 5, 9, 11]), 850, 'WEEKLY', addDays(today, -60), 6);
  add('Patricia Reyes', lines(older, [10, 2, 3, 7]), 1400, 'SEMI_MONTHLY', addPaydays(previousPayday(today), -4), 5);
  add('Daniela Castro', lines(older, [0, 3, 4, 6, 8, 5]), 2200, 'MONTHLY', addMonths(today, -3), 3);
  add('Fernanda Vega', lines(older, [2, 10, 7, 1, 9, 11, 4]), 1850, 'WEEKLY', addDays(today, -70), 5);
  add('Claudia Herrera', lines(older, [3, 0, 1, 6, 5]), 1500, 'SEMI_MONTHLY', addPaydays(previousPayday(today), -6), 4);
  add('Mónica Salas', lines(older, [10, 0, 2, 7, 4, 8]), 2225, 'MONTHLY', addMonths(today, -5), 4);

  // ── Still to sell: a few left from the old restock, most of the new one ───────
  for (const n of [1, 5, 9, 11]) buy(older, n);
  for (let round = 0; round < 2; round++) {
    for (let n = 0; n < CATALOG.length; n++) buy(recent, n);
  }
  // The pieces that sell best, a third one each (brings the restock to ≈ $50,000).
  for (const n of [10, 2, 0, 3, 7, 1, 4]) buy(recent, n);

  // ── Orders and notes (customers c1 Carmen, c2 Sofía, c3 Ana, c4 María) ────────
  const orders: Order[] = [
    { id: 'o1', customerId: 'c1', garment: 'Tenis para correr', size: '24', color: 'Blanco', price: pesos(1800),
      note: 'Para su cumpleaños, antes del 15', createdAt: addDays(today, -5), saleId: null },
    { id: 'o2', customerId: 'c3', garment: 'Bolsa tipo tote', size: '', color: 'Negro', price: null,
      note: 'Grande, que le quepa la lap', createdAt: addDays(today, -3), saleId: null },
    { id: 'o3', customerId: 'c4', garment: 'Filipina quirúrgica', size: 'M', color: 'Azul marino', price: pesos(650),
      note: 'Son 2 piezas', createdAt: addDays(today, -1), saleId: null },
  ];
  const notes: Note[] = [
    { id: 'n1', customerId: 'c1', text: 'Le pagan en quincena aunque su plan es mensual', createdAt: addDays(today, -20) },
    { id: 'n2', customerId: 'c2', text: 'Turno de noche: escribirle en la tarde', createdAt: addDays(today, -30) },
    // Moved from the agenda (entry a1): its text became her note.
    { id: 'n3', customerId: 'c7', text: 'Compañera de pediatría. Quiere bolsa café y chamarra L, paga cada mes',
      createdAt: sales.find((s) => s.customerId === 'c7')!.createdAt },
  ];

  // ── Agenda: quick notes taken at work (c7 Gabriela came from here) ───────────
  const gabrielaSale = sales.find((s) => s.customerId === 'c7')!.createdAt;
  const agenda: AgendaEntry[] = [
    { id: 'a1', name: 'Gabriela Ortiz', customerId: 'c7', total: pesos(7900), createdAt: addDays(gabrielaSale, -2),
      text: 'Compañera de pediatría. Quiere bolsa café y chamarra L, paga cada mes', movedAt: gabrielaSale },
    { id: 'a2', name: 'Karla de urgencias', customerId: null, total: pesos(2300),
      text: 'Le gustó el conjunto deportivo negro talla S y unos jeans 28. Me paga en quincena', createdAt: addDays(today, -2), movedAt: null },
    { id: 'a3', name: 'Sofía Mendoza', customerId: 'c2', total: pesos(950),
      text: 'Quiere otra sudadera gris M para su hermana', createdAt: addDays(today, -1), movedAt: null },
  ];

  return { customers, sales, payments, voidedPayments: [], trips, stock, orders, notes, agenda };
}
