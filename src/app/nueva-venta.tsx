import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { errorMessage } from '@/api/errors';

import { Icon } from '@/components/Icon';
import { Avatar, Button, Card, Label, Segmented, useText } from '@/components/ui';
import { useStore } from '@/data/store';
import { addDays, addMonths, addPaydays, formatShort, nextPayday, type LocalDate } from '@/domain/dates';
import { formatMoney, parseMoney } from '@/domain/money';
import { dueDate, FREQUENCY_EVERY, FREQUENCY_LABEL, saleTotal, type Frequency, type SaleItem } from '@/domain/sales';
import type { StockItem } from '@/domain/trips';
import { makeStyles, radius, space, useColors } from '@/theme';

type FirstDue = '0' | '1' | '2';

/** Frequencies offered when selling. Quincena first: it's when her customers get paid. */
const FREQUENCIES: Frequency[] = ['WEEKLY', 'SEMI_MONTHLY', 'MONTHLY'];

/** Three choices for the first payment. For quincena they are the next three paydays. */
function firstDueOptions(frequency: Frequency, today: LocalDate): LocalDate[] {
  if (frequency === 'SEMI_MONTHLY') {
    const first = nextPayday(today);
    return [first, addPaydays(first, 1), addPaydays(first, 2)];
  }
  return [addDays(today, 7), addDays(today, 14), addMonths(today, 1)];
}

type Draft = { garment: string; size: string; color: string; price: string; quantity: string; stockItemId?: string };

const emptyDraft: Draft = { garment: '', size: '', color: '', price: '', quantity: '1' };

export default function NewSaleScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { customers, addSale, today, available, orders, agenda, features } = useStore();
  // Coming from "Vender" on a trip: that garment starts selected.
  // Coming from "Ya se lo entregué" on an order: customer and garment come filled in.
  // Coming from "Pasar a clientes" in the agenda: customer (existing or new) comes filled in.
  const params = useLocalSearchParams<{ stockItemId?: string; customerId?: string; orderId?: string; agendaId?: string }>();
  const fromAgenda = agenda.find((a) => a.id === params.agendaId && !a.movedAt);
  const fromTrip = available.find((a) => a.item.id === params.stockItemId);
  const order = orders.find((o) => o.id === params.orderId);

  const [customerId, setCustomerId] = useState<string | 'new' | null>(
    order?.customerId ?? (fromAgenda ? fromAgenda.customerId ?? 'new' : null) ?? params.customerId ?? null);
  const [newName, setNewName] = useState(fromAgenda && !fromAgenda.customerId ? fromAgenda.name : '');
  const [items, setItems] = useState<SaleItem[]>(() => {
    if (order?.price) {
      return [{ garment: order.garment, size: order.size || 'Única', color: order.color || '—', unitPrice: order.price, quantity: 1 }];
    }
    return fromTrip?.item.suggestedPrice ? [lineFromStock(fromTrip.item, fromTrip.item.suggestedPrice)] : [];
  });
  const [draft, setDraft] = useState<Draft>(() => {
    if (order && !order.price) return { ...emptyDraft, garment: order.garment, size: order.size, color: order.color };
    return fromTrip && !fromTrip.item.suggestedPrice ? draftFromStock(fromTrip.item) : emptyDraft;
  });
  const [frequency, setFrequency] = useState<Frequency>('SEMI_MONTHLY');
  const [installmentText, setInstallmentText] = useState('');
  const [saving, setSaving] = useState(false);
  const [firstDue, setFirstDue] = useState<FirstDue>('0');

  const draftPrice = parseMoney(draft.price);
  // From a trip, the draft takes one piece; tapping the garment again adds more.
  const draftQuantity = draft.stockItemId ? 1 : Number(draft.quantity);
  // Pieces of each stock item already in this sale.
  const usedPieces = (stockItemId: string) =>
    items.filter((i) => i.stockItemId === stockItemId).reduce((sum, i) => sum + i.quantity, 0)
    + (draft.stockItemId === stockItemId ? 1 : 0);
  // Equal garments are one choice even if bought on different trips; pieces come from the oldest stock first.
  const stockChoices = [...available].reverse().reduce<StockChoice[]>((list, a) => {
    const left = a.remaining - usedPieces(a.item.id);
    if (left <= 0) return list;
    const key = garmentKey(a.item, a.item.suggestedPrice);
    const same = list.find((c) => c.key === key);
    if (same) { same.stock.push(a.item); same.left += left; }
    else list.push({ key, item: a.item, stock: [a.item], left });
    return list;
  }, []);

  function pickStock(choice: StockChoice) {
    const item = choice.stock[0];
    const existing = items.findIndex((i) => i.stockItemId === item.id);
    if (existing >= 0) {
      // Same garment again: one more piece on the same line ("Sandalias ×2").
      setItems(items.map((i, j) => (j === existing ? { ...i, quantity: i.quantity + 1 } : i)));
    } else if (item.suggestedPrice) {
      setItems([...items, lineFromStock(item, item.suggestedPrice)]);
    } else {
      setDraft(draftFromStock(item));
    }
  }

  // Lines shown grouped: two pieces from different trips still read "Vestido midi ×2".
  const shown = items.reduce<{ key: string; item: SaleItem; quantity: number; last: number }[]>((list, item, index) => {
    const key = garmentKey(item, item.unitPrice);
    const same = list.find((g) => g.key === key);
    if (same) { same.quantity += item.quantity; same.last = index; }
    else list.push({ key, item, quantity: item.quantity, last: index });
    return list;
  }, []);

  /** Removes one piece of a grouped line. */
  function removePiece(index: number) {
    const line = items[index];
    setItems(line.quantity > 1
      ? items.map((i, j) => (j === index ? { ...i, quantity: i.quantity - 1 } : i))
      : items.filter((_, j) => j !== index));
  }
  const draftValid = draft.garment.trim() !== '' && draftPrice !== null && Number.isInteger(draftQuantity) && draftQuantity > 0;

  const draftItem: SaleItem | null = draftValid ? {
    garment: draft.garment.trim(), size: draft.size.trim() || 'Única', color: draft.color.trim() || '—',
    unitPrice: draftPrice!, quantity: draftQuantity, stockItemId: draft.stockItemId,
  } : null;
  // Half-typed garment (name without price, or price without name): don't drop it silently.
  const draftStarted = draft.garment.trim() !== '' || draft.price.trim() !== '';
  const draftIncomplete = draftStarted && !draftValid;
  // A complete garment still in the form counts, even if "Agregar prenda" wasn't tapped.
  const saleItems = draftItem ? [...items, draftItem] : items;

  function addItem() {
    if (!draftItem) return;
    setItems([...items, draftItem]);
    setDraft(emptyDraft);
  }

  const total = saleTotal({ items: saleItems });
  const pieces = saleItems.reduce((sum, i) => sum + i.quantity, 0);
  const installment = parseMoney(installmentText);
  const firstDues = firstDueOptions(frequency, today);
  const firstDueDate = firstDues[Number(firstDue)];

  function changeFrequency(value: Frequency) {
    setFrequency(value);
    setFirstDue(value === 'SEMI_MONTHLY' ? '0' : '1');
  }
  const count = installment && total ? Math.ceil(total / installment) : 0;
  const lastDue = count ? dueDate(firstDueDate, frequency, count - 1) : null;

  const customerValid = (customerId !== null && customerId !== 'new') || (customerId === 'new' && newName.trim().length > 1);
  const installmentValid = installment !== null && installment <= total;
  const canSave = customerValid && saleItems.length > 0 && !draftIncomplete && installmentValid;

  async function save() {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await addSale({
        customer: customerId === 'new' ? { name: newName } : { id: customerId! },
        items: saleItems, installment: installment!, frequency, firstDueDate, orderId: order?.id, agendaId: fromAgenda?.id,
      });
    } catch (error) {
      setSaving(false);
      Alert.alert('No se guardó la venta', errorMessage(error));
      return;
    }
    // From the agenda she lands on Clientas, where the new customer now is.
    if (fromAgenda) router.dismissTo('/');
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}>
        {fromAgenda && (
          <View style={styles.agendaNote}>
            <View style={styles.agendaTop}>
              <View style={styles.agendaDot} />
              <Text style={styles.agendaTitle}>De tu agenda{fromAgenda.total !== null ? ` · total ${formatMoney(fromAgenda.total)}` : ''}</Text>
            </View>
            {fromAgenda.text !== '' && <Text style={styles.agendaText}>{fromAgenda.text}</Text>}
            <Text style={text.small}>Elige las prendas y el plan. {features.orders
              ? 'La anotación se guarda como nota de la clienta.'
              : 'La anotación se queda en tu agenda, ligada a la clienta.'}</Text>
          </View>
        )}
        <View>
          <Label>¿A quién le vendiste?</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.customers}>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: customerId === 'new' }}
              onPress={() => setCustomerId('new')}
              style={[styles.customerChip, customerId === 'new' && styles.customerChipOn]}>
              <Icon name="add" size={16} color={customerId === 'new' ? colors.white : colors.primaryText} />
              <Text style={[styles.customerChipText, customerId === 'new' && { color: colors.white }]}>Nueva</Text>
            </Pressable>
            {customers.map((customer) => {
              const on = customer.id === customerId;
              return (
                <Pressable key={customer.id} accessibilityRole="button" accessibilityState={{ selected: on }}
                  onPress={() => setCustomerId(customer.id)}
                  style={[styles.customerChip, on && styles.customerChipOn]}>
                  <Avatar name={customer.name} size={24} tone={on ? 'primary' : 'neutral'} />
                  <Text style={[styles.customerChipText, on && { color: colors.white }]}>{customer.name.split(' ')[0]}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {customerId === 'new' && (
            <TextInput value={newName} onChangeText={setNewName} placeholder="Nombre y apellido" placeholderTextColor={colors.placeholder} autoFocus
              accessibilityLabel="Nombre de la nueva clienta" style={[styles.input, { marginTop: space.sm }]} />
          )}
        </View>

        <View style={{ gap: space.md }}>
          <View style={styles.sectionRow}>
            <Text accessibilityRole="header" style={text.h3}>¿Qué le vendiste?</Text>
            {saleItems.length > 0 && <Text style={text.small}>{pieces} {pieces === 1 ? 'pieza' : 'piezas'} · {formatMoney(total)}</Text>}
          </View>
          {shown.map(({ key, item, quantity, last }) => (
            <Card key={key} style={styles.itemRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={text.bodyStrong}>{item.garment}{quantity > 1 ? ` ×${quantity}` : ''}</Text>
                <Text style={text.small}>Talla {item.size} · {item.color}{quantity > 1 ? ` · ${formatMoney(item.unitPrice)} c/u` : ''}</Text>
              </View>
              <Text style={text.bodyStrong}>{formatMoney(item.unitPrice * quantity)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={quantity > 1 ? `Quitar un ${item.garment}` : `Quitar ${item.garment}`}
                hitSlop={10} onPress={() => removePiece(last)}>
                <Icon name="trash" size={18} color={colors.muted} />
              </Pressable>
            </Card>
          ))}
          {stockChoices.length > 0 && (
            <View style={{ gap: space.sm }}>
              <Label>De tus compras</Label>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.customers}>
                {stockChoices.map((choice) => (
                  <Pressable key={choice.key} accessibilityRole="button"
                    accessibilityLabel={`Agregar ${choice.item.garment} talla ${choice.item.size}`}
                    onPress={() => pickStock(choice)} style={styles.stockChip}>
                    <Text style={styles.stockName} numberOfLines={1}>{choice.item.garment}</Text>
                    <Text style={text.small} numberOfLines={1}>
                      {choice.item.size} · {choice.item.suggestedPrice ? formatMoney(choice.item.suggestedPrice) : 'pon precio'}
                    </Text>
                    <Text style={styles.stockLeft}>{choice.left === 1 ? 'Queda 1' : `Quedan ${choice.left}`}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
          <Card style={{ gap: space.md, borderWidth: 1.5, borderColor: items.length ? colors.border : colors.primary }}>
            {draft.stockItemId && (
              <View style={styles.linked}>
                <Icon name="bag" size={16} color={colors.primaryText} />
                <Text style={styles.linkedText}>De tus compras · solo falta el precio</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Quitar prenda de compras" hitSlop={10}
                  onPress={() => setDraft(emptyDraft)}>
                  <Icon name="close" size={14} color={colors.primaryText} />
                </Pressable>
              </View>
            )}
            <Field label="Prenda" value={draft.garment} onChange={(garment) => setDraft({ ...draft, garment })} placeholder="Ej. Vestido midi" />
            <View style={styles.threeCols}>
              <Field label="Talla" value={draft.size} onChange={(size) => setDraft({ ...draft, size })} placeholder="M" />
              <Field label="Color" value={draft.color} onChange={(color) => setDraft({ ...draft, color })} placeholder="Negro" />
              <Field label="Precio" value={draft.price} onChange={(price) => setDraft({ ...draft, price })} placeholder="$0" numeric />
            </View>
            <Button label={items.length ? 'Agregar otra prenda' : 'Agregar prenda'} icon="add" variant="secondary"
              disabled={!draftValid} onPress={addItem} />
            {draftIncomplete && (
              <Text style={[text.small, { color: colors.danger }]}>
                {draft.garment.trim() === '' ? 'Falta el nombre de la prenda.' : 'Falta el precio de la prenda.'} O bórrala para guardar sin ella.
              </Text>
            )}
          </Card>
        </View>

        <View style={{ gap: space.md }}>
          <Text accessibilityRole="header" style={text.h3}>¿Cómo te va a pagar?</Text>
          <Segmented<Frequency>
            label="Cada cuándo paga"
            value={frequency}
            onChange={changeFrequency}
            options={FREQUENCIES.map((value) => ({ value, label: FREQUENCY_LABEL[value] }))}
          />
          {frequency === 'SEMI_MONTHLY' && (
            <Text style={text.small}>Los días 15 y último de cada mes, cuando les pagan.</Text>
          )}
          <Field label={`¿Cuánto ${FREQUENCY_EVERY[frequency]}?`} value={installmentText}
            onChange={setInstallmentText} placeholder="$0" numeric />
          {installment !== null && total > 0 && installment > total && (
            <Text style={[text.small, { color: colors.danger }]}>No puede ser más que el total de la venta.</Text>
          )}
          <View>
            <Label>Primer pago</Label>
            <Segmented<FirstDue>
              label="Primer pago"
              value={firstDue}
              onChange={setFirstDue}
              options={firstDues.map((date, i) => ({ value: String(i) as FirstDue, label: formatShort(date) }))}
            />
          </View>
          {count > 0 && lastDue && installmentValid && (
            <Text style={styles.summary}>
              {count} {count === 1 ? 'pago' : 'pagos'} de {formatMoney(installment!)}
              {total % installment! !== 0 ? ` (el último de ${formatMoney(total % installment!)})` : ''}. Termina de pagar el {formatShort(lastDue)}.
            </Text>
          )}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button size="lg" disabled={!canSave || saving} onPress={save}
          label={saving ? 'Guardando…' : total ? `Guardar venta de ${formatMoney(total)}` : 'Guardar venta'} />
      </View>
    </View>
  );
}

type StockChoice = { key: string; item: StockItem; stock: StockItem[]; left: number };

function garmentKey(x: { garment: string; size: string; color: string }, price: number | null): string {
  return [x.garment.toLowerCase(), x.size, x.color, price].join('|');
}

function lineFromStock(item: StockItem, price: number): SaleItem {
  return { garment: item.garment, size: item.size, color: item.color, unitPrice: price, quantity: 1, stockItemId: item.id };
}

function draftFromStock(item: StockItem): Draft {
  return { garment: item.garment, size: item.size, color: item.color, price: '', quantity: '1', stockItemId: item.id };
}

function Field({ label, value, onChange, placeholder, numeric }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; numeric?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={{ flex: 1 }}>
      <Label>{label}</Label>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.placeholder} accessibilityLabel={label}
        keyboardType={numeric ? 'decimal-pad' : 'default'} style={styles.input} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.xl, gap: 26, paddingBottom: 40 },
  customers: { gap: space.sm, paddingVertical: 2 },
  customerChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46, paddingHorizontal: space.md,
    borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  customerChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  stockChip: {
    width: 150, minHeight: 58, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, gap: 2,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, justifyContent: 'center',
  },
  stockName: { fontSize: 15, fontWeight: '600', color: colors.ink },
  agendaNote: { gap: 6, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.agendaSoft },
  agendaTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  agendaDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.agenda },
  agendaTitle: { fontSize: 15, fontWeight: '700', color: colors.agendaText },
  agendaText: { fontSize: 16, lineHeight: 22, color: colors.ink },
  stockLeft: { fontSize: 13, fontWeight: '600', color: colors.primaryText },
  linked: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, paddingHorizontal: space.md,
    borderRadius: radius.sm, backgroundColor: colors.primarySoft,
  },
  linkedText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.primaryText },
  customerChipText: { fontSize: 16, fontWeight: '600', color: colors.ink },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14 },
  threeCols: { flexDirection: 'row', gap: space.sm },
  input: {
    height: 50, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: space.md,
    fontSize: 17, color: colors.ink, backgroundColor: colors.surface,
  },
  summary: {
    padding: space.md, borderRadius: radius.md, backgroundColor: colors.primarySoft,
    color: colors.primaryText, fontSize: 15, lineHeight: 21,
  },
  footer: { padding: space.xl, paddingBottom: 34, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
}));
