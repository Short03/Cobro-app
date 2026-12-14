import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { errorMessage } from '@/api/errors';

import { Icon } from '@/components/Icon';
import { OrdersAndNotes } from '@/components/OrdersAndNotes';
import { Screen } from '@/components/Screen';
import { openWhatsApp, shareReminder } from '@/components/share';
import { Avatar, Badge, Button, Card, Divider, ProgressBar, SectionHeader, toneForStatus, useText } from '@/components/ui';
import { useStore, type SaleView } from '@/data/store';
import { formatRelative, formatShort } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { formatPhone } from '@/domain/phone';
import { FREQUENCY_EVERY, METHOD_LABEL, type Payment } from '@/domain/sales';
import { makeStyles, space, useColors } from '@/theme';

const STATUS_LABEL = { PENDING: 'AL DÍA', OVERDUE: 'ATRASADA', PAID: 'PAGADA' } as const;

export default function CustomerScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { customers, sales, payments, voidedPayments, voidPayment, today, agenda, features, account } = useStore();
  const [voiding, setVoiding] = useState<string | null>(null);
  const customer = customers.find((c) => c.id === id);
  if (!customer) return null;

  const mine = sales.filter((s) => s.customer.id === id);
  const active = mine.filter((s) => s.state.status !== 'PAID');
  const paidOff = mine.filter((s) => s.state.status === 'PAID');
  const overdue = active.filter((s) => s.state.status === 'OVERDUE');
  const worst = overdue.sort((a, b) => b.state.daysOverdue - a.state.daysOverdue)[0];
  const balance = active.reduce((sum, s) => sum + s.state.balance, 0);
  const tone = worst ? 'overdue' : active.length ? 'primary' : 'paid';

  // Timeline: payments and sales, newest first.
  const saleIds = new Set(mine.map((s) => s.sale.id));
  const events = [
    ...payments.filter((p) => saleIds.has(p.saleId)).map((p) => ({
      key: p.id, date: p.date, title: `Te pagó · ${METHOD_LABEL[p.method]}`, amount: `−${formatMoney(p.amount)}`,
      kind: 'payment' as const, payment: p,
    })),
    // Voided payments stay visible: if she says "I did pay you", the history shows what happened.
    ...voidedPayments.filter((p) => saleIds.has(p.saleId)).map((p) => ({
      key: p.id, date: p.date, title: `Pago anulado · ${METHOD_LABEL[p.method]}`, amount: formatMoney(p.amount),
      kind: 'voided' as const, payment: p,
    })),
    ...mine.map((s) => ({
      key: `sale-${s.sale.id}`, date: s.sale.createdAt,
      title: `Le vendiste ${s.sale.items.length} ${s.sale.items.length === 1 ? 'prenda' : 'prendas'}`,
      amount: formatMoney(s.state.total), kind: 'sale' as const, payment: null,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date) || (a.kind === 'sale' ? 1 : b.kind === 'sale' ? -1 : 0));

  function confirmVoid(payment: Payment) {
    if (voiding) return;
    Alert.alert(
      '¿Anular este pago?',
      `${formatMoney(payment.amount)} del ${formatShort(payment.date)}. Ya no cuenta y la deuda vuelve a subir. Se queda en movimientos como anulado.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Anular pago', style: 'destructive',
          onPress: async () => {
            setVoiding(payment.id);
            try {
              await voidPayment(payment.id);
            } catch (error) {
              Alert.alert('No se anuló el pago', errorMessage(error));
            } finally {
              setVoiding(null);
            }
          },
        },
      ],
    );
  }

  const openPayment = (view: SaleView) => router.push({ pathname: '/abono/[saleId]', params: { saleId: view.sale.id } });

  return (
    <>
      <Stack.Screen options={{
        title: customer.name,
        headerRight: () => (
          <Pressable accessibilityRole="button" accessibilityLabel={`Editar a ${customer.name}`} hitSlop={10}
            onPress={() => router.push({ pathname: '/editar-clienta/[id]', params: { id: customer.id } })}>
            <Text style={styles.headerAction}>Editar</Text>
          </Pressable>
        ),
      }} />
      <Screen withHeader>
        <View style={styles.profile}>
          <Avatar name={customer.name} tone={tone} size={72} />
          <Text style={styles.name}>{customer.name}</Text>
          {agenda.some((a) => a.movedAt && a.customerId === customer.id) && (
            <View style={styles.fromAgenda} accessible accessibilityLabel="Pasado de agenda a clienta">
              <View style={styles.agendaDot} />
              <Text style={styles.fromAgendaText}>Pasado de agenda a clienta</Text>
            </View>
          )}
          <Text style={text.small}>
            {active.length ? `Te debe ${formatMoney(balance)}` : 'No te debe nada'}
          </Text>
          {customer.phone ? (
            <Pressable accessibilityRole="link" accessibilityLabel={`Abrir WhatsApp de ${customer.name}`} hitSlop={8}
              onPress={() => openWhatsApp(customer.phone!).catch(() => Alert.alert('No se pudo abrir WhatsApp'))}>
              <Text style={styles.addPhone}>WhatsApp {formatPhone(customer.phone)}</Text>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" hitSlop={8}
              onPress={() => router.push({ pathname: '/editar-clienta/[id]', params: { id: customer.id } })}>
              <Text style={styles.addPhone}>+ Agregar su WhatsApp</Text>
            </Pressable>
          )}
          {customer.notes ? <Text style={[text.small, styles.notes]}>{customer.notes}</Text> : null}
          {active[0] && (
            <Button label="Mandarle recordatorio" icon="message" variant="secondary" onPress={() => shareReminder(worst ?? active[0], account.businessName)}
              style={{ marginTop: space.sm, minHeight: 46, borderRadius: 23 }} />
          )}
        </View>

        {worst && (
          <View accessibilityRole="alert" style={styles.alert}>
            <Icon name="alert" size={22} color={colors.overdueStrong} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.alertTitle}>
                Va {worst.state.daysOverdue} {worst.state.daysOverdue === 1 ? 'día' : 'días'} atrasada
              </Text>
              <Text style={styles.alertBody}>
                Te debe {formatMoney(worst.state.amountDueNow)} desde el {formatShort(worst.state.nextDueDate!)}
              </Text>
            </View>
          </View>
        )}

        {features.orders && <OrdersAndNotes customerId={customer.id} firstName={customer.name.split(' ')[0]} />}

        {active.map((view) => (
          <SaleCard key={view.sale.id} view={view} today={today} onPay={() => openPayment(view)} />
        ))}

        {paidOff.length > 0 && (
          <View style={{ gap: space.md }}>
            <SectionHeader title="Ya pagadas" />
            {paidOff.map((view) => <SaleCard key={view.sale.id} view={view} today={today} />)}
          </View>
        )}

        <View>
          <SectionHeader title="Movimientos" />
          {events.some((e) => e.kind === 'payment') && (
            <Text style={[text.small, { marginBottom: space.sm }]}>¿Anotaste mal un pago? Tócalo para anularlo.</Text>
          )}
          <Card padded={false}>
            {events.map((event, i) => {
              const row = (
                <>
                  <View style={[styles.dot, {
                    backgroundColor: event.kind === 'payment' ? colors.paidText : event.kind === 'voided' ? colors.muted : colors.primary,
                  }]} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[text.bodyStrong, event.kind === 'voided' && { color: colors.muted }]}>{event.title}</Text>
                    <Text style={text.small}>
                      {formatRelative(event.date, today)}
                      {event.payment?.voidedOn ? ` · anulado ${formatRelative(event.payment.voidedOn, today)}` : ''}
                      {voiding === event.key ? ' · anulando…' : ''}
                    </Text>
                  </View>
                  <Text style={[
                    text.bodyStrong,
                    event.kind === 'payment' && { color: colors.paidText },
                    event.kind === 'voided' && styles.voidedAmount,
                  ]}>{event.amount}</Text>
                </>
              );
              return (
                <View key={event.key}>
                  {i > 0 && <Divider />}
                  {event.kind === 'payment' ? (
                    <Pressable accessibilityRole="button" accessibilityHint="Abre la opción para anular este pago"
                      disabled={voiding !== null} onPress={() => confirmVoid(event.payment!)}
                      style={({ pressed }) => [styles.event, pressed && { backgroundColor: colors.background }]}>
                      {row}
                    </Pressable>
                  ) : (
                    <View style={styles.event}>{row}</View>
                  )}
                </View>
              );
            })}
          </Card>
        </View>
      </Screen>
    </>
  );
}

function SaleCard({ view, today, onPay }: { view: SaleView; today: string; onPay?: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { deleteSale } = useStore();
  const [deleting, setDeleting] = useState(false);
  const { sale, state } = view;

  function confirmDelete() {
    if (state.paid > 0) {
      Alert.alert('Esta venta ya tiene pagos',
        'Para borrarla, primero anula sus pagos: tócalos en Movimientos, hasta abajo.');
      return;
    }
    Alert.alert('¿Borrar esta venta?', `Venta de ${formatMoney(state.total)} del ${formatShort(sale.createdAt)}. No se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar venta', style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteSale(sale.id);
          } catch (error) {
            setDeleting(false);
            Alert.alert('No se borró la venta', errorMessage(error));
          }
        },
      },
    ]);
  }
  const tone = toneForStatus(state.status, state.nextDueDate === today);
  return (
    <Card style={{ gap: space.lg }}>
      <View style={styles.saleTop}>
        <Text style={text.caps}>VENTA · {formatShort(sale.createdAt).toUpperCase()}</Text>
        <Badge tone={tone} label={STATUS_LABEL[state.status]} />
      </View>
      <View style={{ gap: space.sm }}>
        {sale.items.map((item, i) => (
          <View key={i} style={styles.item}>
            <View style={{ flex: 1 }}>
              <Text style={text.bodyStrong}>{item.garment}{item.quantity > 1 ? ` ×${item.quantity}` : ''}</Text>
              <Text style={text.small}>Talla {item.size} · {item.color}</Text>
            </View>
            <Text style={text.body}>{formatMoney(item.unitPrice * item.quantity)}</Text>
          </View>
        ))}
      </View>
      <View style={styles.totals}>
        <Amount label="Total" value={formatMoney(state.total)} />
        <Amount label="Ya pagó" value={formatMoney(state.paid)} />
        <Amount label="Le falta" value={formatMoney(state.balance)} color={state.status === 'OVERDUE' ? colors.overdueText : undefined} />
      </View>
      <View style={{ gap: 6 }}>
        <ProgressBar height={6} value={state.installmentsPaid / state.installmentCount}
          label={`Lleva ${state.installmentsPaid} de ${state.installmentCount} pagos`} />
        <Text style={text.small}>
          Lleva {state.installmentsPaid} de {state.installmentCount} pagos · {formatMoney(sale.installment)} {FREQUENCY_EVERY[sale.frequency]}
          {state.nextDueDate ? ` · le toca ${formatRelative(state.nextDueDate, today)}` : ''}
        </Text>
      </View>
      {onPay && <Button label="Me pagó" onPress={onPay} />}
      <Pressable accessibilityRole="button" disabled={deleting} onPress={confirmDelete} hitSlop={8}
        style={({ pressed }) => [{ alignSelf: 'center', paddingVertical: 4 }, pressed && { opacity: 0.6 }]}>
        <Text style={styles.deleteSale}>{deleting ? 'Borrando…' : 'Borrar venta'}</Text>
      </Pressable>
    </Card>
  );
}

function Amount({ label, value, color }: { label: string; value: string; color?: string }) {
  const styles = useStyles();
  const text = useText();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={text.small}>{label}</Text>
      <Text style={[styles.amountValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  profile: { alignItems: 'center', gap: space.sm },
  fromAgenda: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm,
    paddingVertical: 6, paddingHorizontal: space.md, borderRadius: 999, backgroundColor: colors.agendaSoft,
  },
  agendaDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.agenda },
  fromAgendaText: { fontSize: 14, fontWeight: '700', color: colors.agendaText },
  name: { fontSize: 24, fontWeight: '700', color: colors.ink },
  headerAction: { fontSize: 17, fontWeight: '600', color: colors.primaryText },
  addPhone: { fontSize: 15, fontWeight: '600', color: colors.primaryText },
  notes: { textAlign: 'center', fontStyle: 'italic' },
  alert: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg,
    borderRadius: 16, backgroundColor: colors.overdueSoft,
  },
  alertTitle: { fontSize: 16, fontWeight: '700', color: colors.overdueStrong },
  alertBody: { fontSize: 15, color: colors.overdueStrong },
  saleTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  totals: { flexDirection: 'row', gap: space.sm },
  amountValue: { fontSize: 19, fontWeight: '700', color: colors.ink },
  event: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 14 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  deleteSale: { fontSize: 15, fontWeight: '600', color: colors.danger },
  voidedAmount: { color: colors.muted, textDecorationLine: 'line-through' },
}));
