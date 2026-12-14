/**
 * Phones are stored as E.164 by the server ("+528112345678"), the format WhatsApp links need.
 * Same rule as Customer.normalizePhone in fiados-api: a bare 10-digit number is Mexican (+52),
 * a number starting with "+" keeps its country code.
 */
export function normalizePhone(input: string): string | null | 'invalid' {
  if (input.trim() === '') return null;
  const international = input.trim().startsWith('+');
  const digits = input.replace(/[^0-9]/g, '');
  if (!international && digits.length === 10) return `+52${digits}`;
  if (international && digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return 'invalid';
}

/** What she types and reads: "81 1234 5678" for Mexican numbers, the full number otherwise. */
export function formatPhone(e164: string): string {
  const local = localPhone(e164);
  if (local !== e164) return `${local.slice(0, 2)} ${local.slice(2, 6)} ${local.slice(6)}`;
  return e164;
}

/** "+528112345678" → "8112345678" (to edit it as she typed it). */
export function localPhone(e164: string): string {
  return /^\+52\d{10}$/.test(e164) ? e164.slice(3) : e164;
}
