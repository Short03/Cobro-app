import { Linking, Share } from 'react-native';

import type { SaleView } from '@/data/store';
import { formatShort } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { saleTitle } from '@/domain/sales';

/** Opens her WhatsApp chat (wa.me works with or without the app; without it, it opens in Safari). */
export function openWhatsApp(phone: string, message?: string) {
  const digits = phone.replace(/[^0-9]/g, '');
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return Linking.openURL(`https://wa.me/${digits}${query}`);
}

/**
 * Friendly payment reminder. With her phone saved it opens her WhatsApp chat with the message
 * written; without it, the iOS share sheet so the seller picks the contact herself.
 */
export async function shareReminder({ customer, sale, state }: SaleView, businessName: string) {
  const firstName = customer.name.split(' ')[0];
  const when = state.status === 'OVERDUE' && state.nextDueDate
    ? `tocaba el ${formatShort(state.nextDueDate)}`
    : state.nextDueDate ? `te toca el ${formatShort(state.nextDueDate)}` : '';
  const message =
    `Hola ${firstName}, soy de ${businessName} 😊. ` +
    `Te recuerdo tu pago de ${formatMoney(state.amountDueNow)} de ${saleTitle(sale).toLowerCase()}, ${when}. ` +
    `Te faltan ${formatMoney(state.balance)} en total. ¡Gracias!`;
  if (customer.phone) {
    try {
      await openWhatsApp(customer.phone, message);
      return;
    } catch {
      // Couldn't open the link: fall back to the share sheet.
    }
  }
  await Share.share({ message });
}
