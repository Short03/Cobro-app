import type { LocalDate } from './dates';
import type { Cents } from './money';

/**
 * A quick note taken in a hurry (between patients, on a break): who, roughly how much, and
 * free text. It isn't a customer or a sale yet; "Pasar a clientes" turns it into a sale later.
 * The entry stays in the agenda afterwards, marked as moved, so she can see what she did.
 */
export interface AgendaEntry {
  id: string;
  /** As she typed it ("Karla de urgencias"), or the linked customer's name. */
  name: string;
  /** Set when she picked an existing customer, or once it was moved to a new one. */
  customerId: string | null;
  total: Cents | null;
  text: string;
  createdAt: LocalDate;
  /** Set when moved to a customer (the sale was saved). */
  movedAt: LocalDate | null;
}
