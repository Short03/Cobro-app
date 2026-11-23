import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Label, useText } from '@/components/ui';
import { useStore } from '@/data/store';
import { parseMoney } from '@/domain/money';
import { makeStyles, radius, space, useColors } from '@/theme';

/** Bottom sheet: what a customer asked her to bring. Only "qué" is required. */
export default function NewOrderSheet() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { customerId } = useLocalSearchParams<{ customerId: string }>();
  const { customers, addOrder } = useStore();
  const customer = customers.find((c) => c.id === customerId);

  const [garment, setGarment] = useState('');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [priceText, setPriceText] = useState('');
  const [note, setNote] = useState('');

  if (!customer) return null;
  const firstName = customer.name.split(' ')[0];
  const price = priceText.trim() ? parseMoney(priceText) : null;
  const priceInvalid = priceText.trim() !== '' && price === null;
  const canSave = garment.trim().length > 1 && !priceInvalid;

  function close() {
    if (router.canGoBack()) router.back(); else router.replace({ pathname: '/clienta/[id]', params: { id: customerId } });
  }

  function save() {
    if (!canSave) return;
    addOrder({ customerId, garment: garment.trim(), size: size.trim(), color: color.trim(), price, note: note.trim() });
    close();
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={styles.header}>
        <View style={{ gap: 4, flex: 1 }}>
          <Text accessibilityRole="header" style={styles.title}>¿Qué te encargó {firstName}?</Text>
          <Text style={text.small}>Queda en su ficha y en Clientas como “pedido por traer”.</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={close} style={styles.close}>
          <Icon name="close" size={16} color={colors.inkSoft} />
        </Pressable>
      </View>

      <Field label="Prenda" value={garment} onChange={setGarment} placeholder="Ej. Tenis para correr" autoFocus />
      <View style={styles.row}>
        <Field label="Talla" value={size} onChange={setSize} placeholder="24" />
        <Field label="Color" value={color} onChange={setColor} placeholder="Blanco" />
      </View>
      <Field label="Precio (si ya lo hablaron)" value={priceText} onChange={setPriceText} placeholder="Opcional" numeric
        error={priceInvalid} />
      <Field label="Nota" value={note} onChange={setNote} placeholder="Ej. para antes del 15, marca que le guste" />

      <Button size="lg" label="Guardar pedido" onPress={save} disabled={!canSave} />
    </ScrollView>
  );
}

function Field({ label, value, onChange, placeholder, numeric, error, autoFocus }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string;
  numeric?: boolean; error?: boolean; autoFocus?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={{ flex: 1 }}>
      <Label>{label}</Label>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.placeholder}
        accessibilityLabel={label} keyboardType={numeric ? 'decimal-pad' : 'default'} autoFocus={autoFocus}
        style={[styles.input, error && { borderColor: colors.danger }]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.xl, paddingTop: space.xxl, gap: space.lg, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.neutralSoft, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: space.sm },
  input: {
    height: 50, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: space.md,
    fontSize: 17, color: colors.ink, backgroundColor: colors.surface,
  },
}));
