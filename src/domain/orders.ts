import type { LocalDate } from './dates';
import type { Cents } from './money';

/**
 * Something a customer asked her to bring ("unos tenis blancos talla 24"). It stays pending
 * until she delivers it, which turns it into a sale (`saleId` is then set).
 */
export interface Order {
  id: string;
  customerId: string;
  garment: string;
  size: string;
  color: string;
  /** Agreed or approximate price, if they talked about it. */
  price: Cents | null;
  /** "Que sea marca Levi's", "para el 15", … */
  note: string;
  createdAt: LocalDate;
  /** Set when delivered: the sale it became. */
  saleId: string | null;
}

/** Free note about a customer ("le gusta el color rojo", "paga los viernes"). */
export interface Note {
  id: string;
  customerId: string;
  text: string;
  createdAt: LocalDate;
}

/** "Tenis blancos · talla 24 · blanco" without the empty parts. */
export function orderTitle(order: Pick<Order, 'garment' | 'size' | 'color'>): string {
  return [order.garment, order.size && `talla ${order.size}`, order.color].filter(Boolean).join(' · ');
}
