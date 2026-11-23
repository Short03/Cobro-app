/**
 * Money is handled in integer cents. JavaScript numbers are floats (0.1 + 0.2 !== 0.3),
 * so amounts are never stored as pesos with decimals.
 */
export type Cents = number;

export const pesos = (amount: number): Cents => Math.round(amount * 100);

const whole = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2 });

/** "$1,800" or "$1,800.50" when there are cents. */
export function formatMoney(cents: Cents): string {
  return cents % 100 === 0 ? whole.format(cents / 100) : exact.format(cents / 100);
}

/** Parses what the user typed ("1,200.50", "$300") into cents; null if it isn't a positive amount. */
export function parseMoney(input: string): Cents | null {
  const cleaned = input.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = pesos(Number(cleaned));
  return cents > 0 ? cents : null;
}
