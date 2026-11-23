import type { LocalDate } from './dates';
import type { Cents } from './money';
import type { Customer, Sale, SaleState } from './sales';

/**
 * A purchase of clothes in the US. Bought in dollars and sold in pesos, so it keeps the
 * exchange rate. Where she bought doesn't matter to her (one account), and trip costs
 * (gas, bridge) are deliberately not tracked: she wants profit on the clothes only.
 */
export interface Trip {
  id: string;
  date: LocalDate;
  /** Pesos per dollar, e.g. 18.4. */
  exchangeRate: number;
}

/**
 * A garment bought on a trip, with how many equal pieces she bought ("Sandalias 24 dorado ×3").
 * Each sale line that points to it (stockItemId) takes `quantity` pieces.
 */
export interface StockItem {
  id: string;
  tripId: string;
  garment: string;
  size: string;
  color: string;
  /** Pieces bought. */
  quantity: number;
  /** Price paid per piece, in US cents. */
  costUsd: number;
  /** What she plans to sell each piece for (MXN cents), if she decided. */
  suggestedPrice: Cents | null;
}

/** Pieces of a stock item that went into one sale. */
export interface SoldPieces {
  saleId: string;
  customer: Customer;
  quantity: number;
  /** Price per piece. */
  price: Cents;
  /** Part of these pieces already paid (the sale's payments split by line price). */
  collected: Cents;
  /** Profit if she gets paid in full: (price − cost) × pieces. */
  profit: Cents;
  /** Profit already earned: `profit` × the share of these pieces already paid. */
  earned: Cents;
}

export interface StockItemView {
  item: StockItem;
  /** Cost per piece in pesos: dollars × rate, whole pesos. */
  unitCost: Cents;
  sold: SoldPieces[];
  /** Pieces still to sell. */
  remaining: number;
}

export interface TripState {
  /** What the garments cost in pesos. */
  invested: Cents;
  /** Pieces bought / sold. */
  itemCount: number;
  soldCount: number;
  /** Money already received for this trip's pieces. */
  collected: Cents;
  /** Profit earned so far, proportional to what's been paid. */
  earned: Cents;
  /** Profit once everything sold is paid in full. */
  profitWhenPaid: Cents;
  items: StockItemView[];
}

/** 25.00 USD at 18.40 → $460.00 MXN. */
export function usdToMxn(usdCents: number, rate: number): Cents {
  return Math.round(usdCents * rate);
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

/** "$25 USD", or "$25.50 USD" when there are cents. */
export function formatUsd(usdCents: number): string {
  const value = usd.format(usdCents / 100).replace('.00', '');
  return `${value} USD`;
}

interface SoldRef { sale: Sale; customer: Customer; state: SaleState }

/**
 * Profit is counted as money comes in ("Llevas ganado"): a $1,000 dress that cost $400 and has
 * $250 paid (25%) has earned $150 of its $600. Paid in full, it has earned all $600.
 */
export function computeTrip(trip: Trip, stock: StockItem[], sales: SoldRef[]): TripState {
  const items: StockItemView[] = stock
    .filter((s) => s.tripId === trip.id)
    .map((item) => {
      // Whole pesos: "te costó $480" reads better than $479.63, and the cents don't change decisions.
      const unitCost = Math.round(usdToMxn(item.costUsd, trip.exchangeRate) / 100) * 100;
      const sold: SoldPieces[] = [];
      for (const { sale, customer, state } of sales) {
        for (const line of sale.items) {
          if (line.stockItemId !== item.id) continue;
          const lineTotal = line.unitPrice * line.quantity;
          const paidShare = state.total ? Math.min(1, state.paid / state.total) : 0;
          const profit = lineTotal - unitCost * line.quantity;
          sold.push({
            saleId: sale.id, customer, quantity: line.quantity, price: line.unitPrice,
            collected: Math.round(lineTotal * paidShare), profit, earned: Math.round(profit * paidShare),
          });
        }
      }
      const soldQty = sold.reduce((sum, s) => sum + s.quantity, 0);
      return { item, unitCost, sold, remaining: Math.max(0, item.quantity - soldQty) };
    });

  const all = items.flatMap((v) => v.sold);
  return {
    invested: items.reduce((sum, v) => sum + v.unitCost * v.item.quantity, 0),
    itemCount: items.reduce((sum, v) => sum + v.item.quantity, 0),
    soldCount: all.reduce((sum, s) => sum + s.quantity, 0),
    collected: all.reduce((sum, s) => sum + s.collected, 0),
    earned: all.reduce((sum, s) => sum + s.earned, 0),
    profitWhenPaid: all.reduce((sum, s) => sum + s.profit, 0),
    items,
  };
}
