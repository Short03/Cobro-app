import { ApiError } from './client';

/** What she reads when something fails. Codes come from the server (stable keys). */
const MESSAGES: Record<string, string> = {
  'network.offline': 'No hay conexión. Revisa tu internet e inténtalo otra vez.',
  'auth.invalid-credentials': 'El correo o la contraseña no coinciden.',
  'auth.email-taken': 'Ya existe una cuenta con ese correo. Entra con tu contraseña.',
  'auth.too-many-attempts': 'Demasiados intentos con este correo. Espera 15 minutos e inténtalo de nuevo.',
  'auth.registration-closed': 'Por ahora no se pueden crear cuentas nuevas. Si ya tienes una, toca Entrar.',
  'account.password-mismatch': 'La contraseña no es correcta.',
  'validation.failed': 'Revisa los datos: falta algo o no es válido.',
  'payment.not-voidable': 'Ese pago ya estaba anulado. Desliza hacia abajo para actualizar.',
  'payment.gateway-not-voidable': 'Los pagos de Mercado Pago no se anulan desde aquí.',
  'payment.exceeds-balance': 'Ese pago es mayor a lo que debe.',
  'sale.already-paid': 'Esta venta ya está pagada.',
  'sale.has-payments': 'Esta venta ya tiene pagos. Anula los pagos primero.',
  'sale.first-due-date-not-payday': 'Con quincena, el primer pago debe ser el 15 o fin de mes.',
  'customer.has-open-sales': 'Todavía te debe. Solo se puede borrar cuando ya no deba nada.',
  'customer.not-found': 'Esa clienta ya no existe. Desliza hacia abajo para actualizar.',
  'customer.invalid-phone': 'Ese teléfono no es válido. Escribe los 10 dígitos.',
  'agenda.already-moved': 'Esa nota de la agenda ya se pasó a una clienta.',
  'request.concurrent-change': 'Se actualizó al mismo tiempo desde otro lado. Inténtalo otra vez.',
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (MESSAGES[error.code]) return MESSAGES[error.code];
    if (error.status >= 500) return 'El servidor tuvo un problema. Inténtalo en un momento.';
    if (error.status === 404) return 'Ya no existe. Desliza hacia abajo para actualizar.';
  }
  return 'Algo salió mal. Inténtalo otra vez.';
}
