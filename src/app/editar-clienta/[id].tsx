import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { errorMessage } from '@/api/errors';
import { Icon } from '@/components/Icon';
import { Button, useText } from '@/components/ui';
import { useStore } from '@/data/store';
import { localPhone, normalizePhone } from '@/domain/phone';
import { makeStyles, radius, space, useColors } from '@/theme';

/** Name, phone and notes of a customer. The phone is what lets reminders open her WhatsApp chat. */
export default function EditCustomerSheet() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { customers, sales, updateCustomer, deleteCustomer } = useStore();
  const customer = customers.find((c) => c.id === id);

  const [name, setName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ? localPhone(customer.phone) : '');
  const [notes, setNotes] = useState(customer?.notes ?? '');
  const [saving, setSaving] = useState(false);
  // Don't flag the phone in red while she's still typing it.
  const [phoneTouched, setPhoneTouched] = useState(false);

  if (!customer) return null;
  const owes = sales.some((s) => s.customer.id === customer.id && s.state.status !== 'PAID');

  const normalized = normalizePhone(phone);
  const phoneInvalid = normalized === 'invalid';
  const showPhoneError = phoneInvalid && phoneTouched;
  const nameValid = name.trim().length > 1;
  const canSave = nameValid && !phoneInvalid && !saving;

  async function save() {
    if (!canSave || normalized === 'invalid') return;
    setSaving(true);
    try {
      await updateCustomer(customer!.id, { name, phone: normalized, notes: notes.trim() || null });
      router.back();
    } catch (error) {
      setSaving(false);
      Alert.alert('No se guardaron los cambios', errorMessage(error));
    }
  }

  function confirmDelete() {
    if (owes) {
      Alert.alert('Todavía te debe', 'Solo se puede borrar una clienta cuando ya no te debe nada.');
      return;
    }
    Alert.alert(
      `¿Borrar a ${customer!.name}?`,
      'Se borran también sus ventas ya pagadas y sus movimientos. No se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar clienta', style: 'destructive',
          onPress: async () => {
            setSaving(true);
            try {
              await deleteCustomer(customer!.id);
              // Her page no longer exists: back to the list.
              router.dismissTo('/');
            } catch (error) {
              setSaving(false);
              Alert.alert('No se borró la clienta', errorMessage(error));
            }
          },
        },
      ],
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>Editar clienta</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={() => router.back()} style={styles.close}>
          <Icon name="close" size={16} color={colors.inkSoft} />
        </Pressable>
      </View>

      <View>
        <Text style={styles.fieldLabel}>Nombre</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Nombre y apellido" placeholderTextColor={colors.placeholder}
          accessibilityLabel="Nombre" autoCorrect={false} style={styles.input} />
      </View>

      <View>
        <Text style={styles.fieldLabel}>WhatsApp</Text>
        <TextInput value={phone} onChangeText={setPhone} onBlur={() => setPhoneTouched(true)} placeholder="10 dígitos, ej. 81 1234 5678" placeholderTextColor={colors.placeholder}
          accessibilityLabel="Teléfono de WhatsApp" keyboardType="phone-pad" textContentType="telephoneNumber"
          style={[styles.input, showPhoneError && { borderColor: colors.danger }]} />
        <Text style={[text.small, { marginTop: space.xs }, showPhoneError && { color: colors.danger }]}>
          {showPhoneError
            ? 'Escribe los 10 dígitos. Si es de otro país, empieza con + y la clave.'
            : 'Con su número, el recordatorio abre directo su chat.'}
        </Text>
      </View>

      <View>
        <Text style={styles.fieldLabel}>Notas</Text>
        <TextInput value={notes} onChangeText={setNotes} placeholder="Algo que quieras recordar de ella" placeholderTextColor={colors.placeholder}
          accessibilityLabel="Notas" multiline maxLength={500} style={[styles.input, styles.notes]} />
      </View>

      <Button size="lg" disabled={!canSave} onPress={save} label={saving ? 'Guardando…' : 'Guardar cambios'} />

      <Pressable accessibilityRole="button" disabled={saving} onPress={confirmDelete} hitSlop={8}
        style={({ pressed }) => [styles.deleteButton, pressed && { opacity: 0.6 }]}>
        <Text style={[styles.deleteText, owes && { color: colors.muted }]}>Borrar clienta</Text>
        {owes && <Text style={text.small}>Solo cuando ya no te deba nada</Text>}
      </Pressable>
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: space.xl, paddingTop: space.xxl, gap: space.xl, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { flex: 1, fontSize: 24, fontWeight: '700', color: colors.ink },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.neutralSoft, alignItems: 'center', justifyContent: 'center' },
  fieldLabel: { fontSize: 15, fontWeight: '600', color: colors.inkSoft, marginBottom: space.sm },
  input: {
    minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: space.md,
    fontSize: 18, color: colors.ink, backgroundColor: colors.surface,
  },
  deleteButton: { alignItems: 'center', gap: 2, paddingVertical: space.sm },
  deleteText: { fontSize: 16, fontWeight: '600', color: colors.danger },
  notes: { minHeight: 96, paddingTop: space.md, textAlignVertical: 'top' },
}));
