import { Share } from 'react-native';

import type { SaleView } from '@/data/store';
import { formatShort } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { saleTitle } from '@/domain/sales';

/**
 * Opens the iOS share sheet (WhatsApp, SMS…) with a friendly reminder.
 * The Mercado Pago link is added when the backend is connected.
 */
export async function shareReminder({ customer, sale, state }: SaleView, businessName = 'hilo') {
  const firstName = customer.name.split(' ')[0];
  const when = state.status === 'OVERDUE' && state.nextDueDate
    ? `tocaba el ${formatShort(state.nextDueDate)}`
    : state.nextDueDate ? `te toca el ${formatShort(state.nextDueDate)}` : '';
  const message =
    `Hola ${firstName}, soy de ${businessName} 😊. ` +
    `Te recuerdo tu pago de ${formatMoney(state.amountDueNow)} de ${saleTitle(sale).toLowerCase()}, ${when}. ` +
    `Te faltan ${formatMoney(state.balance)} en total. ¡Gracias!`;
  await Share.share({ message });
}
