import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { errorMessage } from '@/api/errors';
import { newRequestId } from '@/api/mappers';
import { Icon } from '@/components/Icon';
import { shareReminder } from '@/components/share';
import { Button, Segmented, useText } from '@/components/ui';
import { useStore } from '@/data/store';
import { formatShort } from '@/domain/dates';
import { formatMoney, parseMoney, type Cents } from '@/domain/money';
import { computeSale, type PaymentMethod } from '@/domain/sales';
import { makeStyles, radius, space, useColors } from '@/theme';

type Method = PaymentMethod | 'LINK';

export default function RegisterPaymentSheet() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { saleId } = useLocalSearchParams<{ saleId: string }>();
  const { sales, payments, today, addPayment, mode, account } = useStore();
  const view = sales.find((s) => s.sale.id === saleId);

  const [selected, setSelected] = useState<'due' | 'double' | 'all' | 'custom'>('due');
  const [custom, setCustom] = useState('');
  const [method, setMethod] = useState<Method>('CASH');
  const [saving, setSaving] = useState(false);
  // One id per time the sheet opens: tapping "Anotar" again after a network error resends the
  // same id, and the server returns the first payment instead of recording a second one.
  const [requestId] = useState(newRequestId);

  if (!view) return null;
  const { sale, customer, state } = view;

  const options: { key: 'due' | 'double' | 'all'; amount: Cents; hint: string }[] = [
    { key: 'due', amount: Math.min(state.amountDueNow, state.balance), hint: state.amountDueNow > sale.installment ? 'Lo atrasado' : 'Lo que le toca' },
    { key: 'double', amount: Math.min(state.amountDueNow + sale.installment, state.balance), hint: 'Un pago más' },
    { key: 'all', amount: state.balance, hint: 'Todo' },
  ];
  // Hide duplicates (e.g. when one installment already settles the balance).
  const visible = options.filter((o, i) => options.findIndex((x) => x.amount === o.amount) === i);

  const customAmount = parseMoney(custom);
  const amount: Cents | null = selected === 'custom' ? customAmount : options.find((o) => o.key === selected)!.amount;
  const tooMuch = amount !== null && amount > state.balance;
  const valid = amount !== null && !tooMuch;

  // Preview with the same rule the backend uses.
  const preview = valid
    ? computeSale(sale, [...payments, { id: 'preview', saleId: sale.id, amount, method: 'CASH', date: today }], today)
    : null;

  function confirm() {
    if (!valid || amount === null) return;
    if (method === 'LINK') {
      shareReminder(view!, account.businessName).finally(() => {
        Alert.alert(
          'Link enviado',
          'El pago se anotará solo cuando Mercado Pago lo confirme. (Disponible al conectar el sistema de pagos.)',
          [{ text: 'Entendido', onPress: () => router.back() }],
        );
      });
      return;
    }
    setSaving(true);
    addPayment(sale.id, amount, method, requestId)
      .then(() => router.back())
      .catch((error) => {
        setSaving(false);
        Alert.alert('No se anotó el pago', errorMessage(error));
      });
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={styles.header}>
        <View style={{ gap: 4, flex: 1 }}>
          <Text accessibilityRole="header" style={styles.title}>¿Cuánto te pagó {customer.name.split(' ')[0]}?</Text>
          <Text style={text.small}>Te debe {formatMoney(state.balance)} en total</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={() => router.back()} style={styles.close}>
          <Icon name="close" size={16} color={colors.inkSoft} />
        </Pressable>
      </View>

      <View style={styles.amountBox}>
        <Text style={[styles.amount, tooMuch && { color: colors.danger }]}>{amount !== null ? formatMoney(amount) : '$0'}</Text>
        {tooMuch && <Text style={[text.small, { color: colors.danger }]}>Es más de lo que debe ({formatMoney(state.balance)})</Text>}
      </View>

      <View style={styles.quick}>
        {visible.map((option) => {
          const on = selected === option.key;
          return (
            <Pressable key={option.key} accessibilityRole="button" accessibilityState={{ selected: on }}
              onPress={() => setSelected(option.key)}
              style={[styles.quickOption, on && styles.quickOptionOn]}>
              <Text style={[styles.quickAmount, on && { color: colors.white }]}>{formatMoney(option.amount)}</Text>
              <Text style={[styles.quickHint, on && { color: colors.white }]}>{option.hint}</Text>
            </Pressable>
          );
        })}
      </View>

      <View>
        <Text style={styles.fieldLabel}>Otra cantidad</Text>
        <TextInput
          value={custom}
          onChangeText={(value) => { setCustom(value); setSelected('custom'); }}
          onFocus={() => setSelected('custom')}
          placeholder="$0"
          placeholderTextColor={colors.placeholder}
          keyboardType="decimal-pad"
          accessibilityLabel="Otra cantidad"
          style={[styles.input, selected === 'custom' && { borderColor: colors.primary }]}
        />
      </View>

      <View>
        <Text style={styles.fieldLabel}>¿Cómo te pagó?</Text>
        <Segmented<Method>
          label="Cómo te pagó"
          value={method}
          onChange={setMethod}
          options={[
            { value: 'CASH', label: 'Efectivo' },
            { value: 'TRANSFER', label: 'Transferencia' },
            // Mercado Pago links are a later upgrade; the demo still shows the idea.
            ...(mode === 'demo' ? [{ value: 'LINK' as const, label: 'Mandar link' }] : []),
          ]}
        />
        {method === 'LINK' && (
          <Text style={styles.note}>
            Le mandas por WhatsApp un link de Mercado Pago. El pago se anota solo cuando ella pague.
          </Text>
        )}
      </View>

      <View style={styles.preview}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={text.small}>Le quedará debiendo</Text>
          <Text style={styles.previewValue}>
            {preview ? (preview.status === 'PAID' ? 'Nada 🎉' : formatMoney(preview.balance)) : '—'}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={text.small}>Siguiente pago</Text>
          <Text style={styles.previewValue}>{preview?.nextDueDate ? formatShort(preview.nextDueDate) : '—'}</Text>
        </View>
      </View>

      <Button
        size="lg"
        disabled={!valid || saving}
        onPress={confirm}
        label={saving ? 'Anotando…' : valid ? `${method === 'LINK' ? 'Mandar link de' : 'Anotar'} ${formatMoney(amount!)}` : 'Escribe cuánto te pagó'}
      />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.xl, paddingTop: space.xxl, gap: space.xl, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.neutralSoft, alignItems: 'center', justifyContent: 'center' },
  amountBox: { alignItems: 'center', gap: 2 },
  amount: { fontSize: 52, fontWeight: '700', letterSpacing: -1, color: colors.ink },
  quick: { flexDirection: 'row', gap: space.sm },
  quickOption: {
    flex: 1, minHeight: 60, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.borderStrong,
    alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4,
  },
  quickOptionOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  quickAmount: { fontSize: 17, fontWeight: '700', color: colors.ink },
  quickHint: { fontSize: 13, fontWeight: '500', color: colors.muted },
  fieldLabel: { fontSize: 15, fontWeight: '600', color: colors.inkSoft, marginBottom: space.sm },
  input: {
    height: 52, borderRadius: radius.md, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: space.md,
    fontSize: 18, color: colors.ink, backgroundColor: colors.surface,
  },
  note: {
    marginTop: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.primarySoft,
    color: colors.primaryText, fontSize: 15, lineHeight: 21,
  },
  preview: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.background },
  previewValue: { fontSize: 20, fontWeight: '700', color: colors.ink },
}));
