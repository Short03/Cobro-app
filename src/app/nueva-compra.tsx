import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Card, Label, Segmented, useText } from '@/components/ui';
import { useStore } from '@/data/store';
import { addDays } from '@/domain/dates';
import { formatMoney, parseMoney } from '@/domain/money';
import { formatUsd, usdToMxn, type StockItem } from '@/domain/trips';
import { makeStyles, radius, space, useColors } from '@/theme';

type Day = '0' | '1' | '2';
type Draft = Omit<StockItem, 'id' | 'tripId'>;

const emptyDraft = { garment: '', size: '', color: '', cost: '', price: '', quantity: '1' };

export default function NewTripScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { addTrip, today } = useStore();

  const [day, setDay] = useState<Day>('0');
  const [rateText, setRateText] = useState('18.50');
  const [items, setItems] = useState<Draft[]>([]);
  const [draft, setDraft] = useState(emptyDraft);

  const rate = Number(rateText.replace(',', '.'));
  const rateValid = Number.isFinite(rate) && rate > 1 && rate < 100;

  const draftCost = parseMoney(draft.cost);
  const draftPrice = draft.price.trim() ? parseMoney(draft.price) : null;
  const draftQuantity = Number(draft.quantity);
  const draftValid = draft.garment.trim() !== '' && draftCost !== null
    && (draft.price.trim() === '' || draftPrice !== null) && Number.isInteger(draftQuantity) && draftQuantity > 0 && draftQuantity <= 50;

  function addItem() {
    if (!draftValid) return;
    const item: Draft = {
      garment: draft.garment.trim(), size: draft.size.trim() || 'Única', color: draft.color.trim() || '—',
      quantity: draftQuantity, costUsd: draftCost!, suggestedPrice: draftPrice,
    };
    // Equal garments are one stock item with a quantity: adding the same one again adds pieces.
    const same = items.findIndex((x) => sameGarment(x, item));
    setItems(same >= 0
      ? items.map((x, i) => (i === same ? { ...x, quantity: x.quantity + item.quantity } : x))
      : [...items, item]);
    setDraft(emptyDraft);
  }

  const pieces = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalUsd = items.reduce((sum, i) => sum + i.costUsd * i.quantity, 0);
  const totalMxn = rateValid ? usdToMxn(totalUsd, rate) : 0;
  const canSave = rateValid && items.length > 0;

  function save() {
    if (!canSave) return;
    addTrip({ date: addDays(today, -Number(day)), exchangeRate: rate }, items);
    // Opened from a link there is nothing to go back to: land on Compras instead.
    if (router.canGoBack()) router.back(); else router.replace('/compras');
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}>
        <View>
          <Label>¿Cuándo?</Label>
          <Segmented<Day> label="Día de la compra" value={day} onChange={setDay}
            options={[{ value: '0', label: 'Hoy' }, { value: '1', label: 'Ayer' }, { value: '2', label: 'Antier' }]} />
        </View>

        <View>
          <Field label="¿A cómo estaba el dólar?" value={rateText} onChange={setRateText} placeholder="18.50" numeric
            error={rateText !== '' && !rateValid} />
          <Text style={[text.small, { marginTop: 6 }]}>Si no lo sabes, deja el que viene; lo puedes corregir.</Text>
        </View>

        <View style={{ gap: space.md }}>
          <View style={styles.sectionRow}>
            <Text accessibilityRole="header" style={text.h3}>¿Qué compraste?</Text>
            {items.length > 0 && <Text style={text.small}>{pieces} {pieces === 1 ? 'pieza' : 'piezas'} · {formatUsd(totalUsd)}</Text>}
          </View>
          {items.map((item, i) => (
            <Card key={i} style={styles.itemRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={text.bodyStrong}>{item.garment}{item.quantity > 1 ? ` ×${item.quantity}` : ''}</Text>
                <Text style={text.small}>
                  Talla {item.size} · {item.color} · {formatUsd(item.costUsd)}{item.quantity > 1 ? ' c/u' : ''}
                  {item.suggestedPrice ? ` · la vendes en ${formatMoney(item.suggestedPrice)}` : ''}
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${item.garment}`} hitSlop={10}
                onPress={() => setItems(items.filter((_, j) => j !== i))}>
                <Icon name="trash" size={18} color={colors.muted} />
              </Pressable>
            </Card>
          ))}
          <Card style={{ gap: space.md, borderWidth: 1.5, borderColor: items.length ? colors.border : colors.primary }}>
            <Field label="Prenda" value={draft.garment} onChange={(garment) => setDraft({ ...draft, garment })} placeholder="Ej. Blusa de lino" />
            <View style={styles.threeCols}>
              <Field label="Talla" value={draft.size} onChange={(size) => setDraft({ ...draft, size })} placeholder="M" />
              <Field label="Color" value={draft.color} onChange={(color) => setDraft({ ...draft, color })} placeholder="Negro" />
              <Field label="Cuántas" value={draft.quantity} onChange={(quantity) => setDraft({ ...draft, quantity })} placeholder="1" numeric />
            </View>
            <View style={styles.twoCols}>
              <Field label="Costó (dólares)" value={draft.cost} onChange={(cost) => setDraft({ ...draft, cost })} placeholder="$0" numeric />
              <Field label="La vendes en (pesos)" value={draft.price} onChange={(price) => setDraft({ ...draft, price })} placeholder="Opcional" numeric />
            </View>
            {draftCost !== null && rateValid && (
              <Text style={text.small}>Te sale en {formatMoney(usdToMxn(draftCost, rate))} cada una.</Text>
            )}
            <Button label={items.length ? 'Agregar otra' : 'Agregar prenda'} icon="add" variant="secondary"
              disabled={!draftValid} onPress={addItem} />
          </Card>
        </View>

        {items.length > 0 && rateValid && (
          <Text style={styles.summary}>
            {formatUsd(totalUsd)} a ${rate.toFixed(2)} = invertiste {formatMoney(totalMxn)}.
          </Text>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button size="lg" disabled={!canSave} onPress={save}
          label={pieces ? `Guardar compra · ${pieces} ${pieces === 1 ? 'pieza' : 'piezas'}` : 'Guardar compra'} />
      </View>
    </View>
  );
}

function sameGarment(a: Draft, b: Draft): boolean {
  return a.garment.toLowerCase() === b.garment.toLowerCase() && a.size === b.size && a.color === b.color
    && a.costUsd === b.costUsd && a.suggestedPrice === b.suggestedPrice;
}

function Field({ label, value, onChange, placeholder, numeric, error }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; numeric?: boolean; error?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={{ flex: 1 }}>
      <Label>{label}</Label>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.placeholder}
        accessibilityLabel={label} keyboardType={numeric ? 'decimal-pad' : 'default'}
        style={[styles.input, error && { borderColor: colors.danger }]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.xl, gap: 26, paddingBottom: 40 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: 46, paddingHorizontal: space.lg, borderRadius: radius.pill, justifyContent: 'center',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 16, fontWeight: '600', color: colors.ink },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14 },
  twoCols: { flexDirection: 'row', gap: space.sm },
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
