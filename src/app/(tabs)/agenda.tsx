import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { errorMessage } from '@/api/errors';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Avatar, Button, Card, Label, SectionHeader, useText } from '@/components/ui';
import { useStore } from '@/data/store';
import type { AgendaEntry } from '@/domain/agenda';
import { formatRelative } from '@/domain/dates';
import { formatMoney, parseMoney } from '@/domain/money';
import { makeStyles, radius, space, useColors } from '@/theme';

/** Accent-insensitive: "sofia" finds "Sofía". */
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

/**
 * Quick notes taken in a hurry. Saved as blocks; each one can later be moved to customers,
 * which opens Nueva venta filled in. Moved entries stay here with a pink mark.
 */
export default function AgendaScreen() {
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { agenda, customers, addAgenda } = useStore();

  const [name, setName] = useState('');
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [totalText, setTotalText] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const total = totalText.trim() ? parseMoney(totalText) : null;
  const totalInvalid = totalText.trim() !== '' && total === null;
  const canSave = name.trim().length > 1 && !totalInvalid;

  // Existing customers that match what she's typing (not once she picked one).
  const query = normalize(name);
  const suggestions = !customerId && query.length >= 2
    ? customers.filter((c) => normalize(c.name).includes(query)).slice(0, 4)
    : [];

  async function save() {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await addAgenda({ name: name.trim(), customerId, total, text: note.trim() });
      setName(''); setCustomerId(null); setTotalText(''); setNote('');
    } catch (error) {
      // What she typed stays in the form, so nothing is lost.
      Alert.alert('No se guardó la nota', errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const pending = agenda.filter((a) => !a.movedAt).length;

  return (
    <Screen>
      <Text style={text.title}>Agenda</Text>

      <Card style={{ gap: space.lg }}>
        <View>
          <Label>Nombre de la clienta</Label>
          <TextInput value={name} placeholder="Ej. Karla de urgencias" placeholderTextColor={colors.placeholder}
            accessibilityLabel="Nombre de la clienta" style={styles.input} autoCorrect={false}
            onChangeText={(value) => { setName(value); setCustomerId(null); }} />
          {customerId && (
            <View style={styles.linked}>
              <Icon name="check" size={16} color={colors.paidText} />
              <Text style={styles.linkedText}>Ya es tu clienta</Text>
            </View>
          )}
          {suggestions.length > 0 && (
            <View style={styles.suggestions}>
              {suggestions.map((c) => (
                <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`Elegir a ${c.name}`}
                  onPress={() => { setName(c.name); setCustomerId(c.id); }} style={styles.suggestion}>
                  <Avatar name={c.name} size={24} />
                  <Text style={styles.suggestionText}>{c.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View>
          <Label>Total</Label>
          <TextInput value={totalText} onChangeText={setTotalText} placeholder="$0 (opcional)" placeholderTextColor={colors.placeholder}
            keyboardType="decimal-pad" accessibilityLabel="Total"
            style={[styles.input, totalInvalid && { borderColor: colors.danger }]} />
        </View>

        <View>
          <Label>Anotación</Label>
          <TextInput value={note} onChangeText={setNote} multiline textAlignVertical="top"
            placeholder="Lo que te pidió, tallas, cuándo te paga…" placeholderTextColor={colors.placeholder}
            accessibilityLabel="Anotación" style={[styles.input, styles.textArea]} />
        </View>

        <Button label={saving ? 'Guardando…' : 'Guardar en agenda'} icon="agenda" disabled={!canSave || saving} onPress={save} />
      </Card>

      <View style={{ gap: space.md }}>
        <SectionHeader title="Anotaciones" count={pending || undefined} countTone="primary" />
        {agenda.length === 0 ? (
          <Card style={styles.empty}>
            <Icon name="agenda" size={28} color={colors.muted} />
            <Text style={[text.small, { textAlign: 'center' }]}>
              Lo que guardes aparece aquí. Cuando quieras, lo pasas a clientas.
            </Text>
          </Card>
        ) : (
          agenda.map((entry) => <EntryCard key={entry.id} entry={entry} />)
        )}
      </View>
    </Screen>
  );
}

function EntryCard({ entry }: { entry: AgendaEntry }) {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { today, deleteAgenda } = useStore();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const moved = entry.movedAt !== null;

  function confirmDelete() {
    Alert.alert('¿Borrar esta nota?', `La nota de ${entry.name} se borra de tu agenda. Sus ventas y pagos no cambian.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar', style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteAgenda(entry.id);
          } catch (error) {
            setDeleting(false);
            Alert.alert('No se borró la nota', errorMessage(error));
          }
        },
      },
    ]);
  }

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.entryTop}>
        <Avatar name={entry.name} size={44} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={text.bodyStrong} numberOfLines={1}>{entry.name}</Text>
          <Text style={text.small}>{formatRelative(entry.createdAt, today)}</Text>
        </View>
        {entry.total !== null && <Text style={styles.total}>{formatMoney(entry.total)}</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Borrar nota de ${entry.name}`} hitSlop={10}
          disabled={deleting} onPress={confirmDelete} style={({ pressed }) => [{ padding: 4 }, pressed && { opacity: 0.6 }]}>
          <Icon name="trash" size={18} color={colors.muted} />
        </Pressable>
      </View>

      {moved && (
        <View style={styles.movedRow} accessible accessibilityLabel="Pasado de agenda a clienta">
          <View style={styles.dot} />
          <Text style={styles.movedText}>Pasado de agenda a clienta</Text>
        </View>
      )}

      {open && (
        <Text style={styles.detail}>{entry.text || 'Sin anotación.'}</Text>
      )}

      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
          style={({ pressed }) => [styles.detailButton, pressed && { opacity: 0.7 }]}>
          <Text style={styles.detailButtonText}>{open ? 'Ocultar' : 'Detalle'}</Text>
          <Icon name={open ? 'chevronUp' : 'chevronDown'} size={12} color={colors.primaryText} />
        </Pressable>
        {moved && entry.customerId ? (
          <Button label="Ver clienta" variant="secondary" style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/clienta/[id]', params: { id: entry.customerId! } })} />
        ) : moved ? (
          // Her customer was deleted afterwards; the note stays as a record.
          <Text style={[text.small, { flex: 1, textAlign: 'center' }]}>La clienta ya se borró</Text>
        ) : (
          <Button label="Pasar a clientes" style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/nueva-venta', params: { agendaId: entry.id } })} />
        )}
      </View>
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  input: {
    minHeight: 50, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: space.md,
    fontSize: 17, color: colors.ink, backgroundColor: colors.surface,
  },
  textArea: { minHeight: 140, paddingTop: space.md, paddingBottom: space.md, lineHeight: 23 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  suggestion: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.md,
    borderRadius: radius.pill, backgroundColor: colors.primarySoft,
  },
  suggestionText: { fontSize: 15, fontWeight: '600', color: colors.primaryText },
  linked: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.sm },
  linkedText: { fontSize: 14, fontWeight: '600', color: colors.paidText },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  entryTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  total: { fontSize: 19, fontWeight: '700', color: colors.ink },
  movedRow: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start',
    paddingVertical: 6, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.agendaSoft,
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.agenda },
  movedText: { fontSize: 14, fontWeight: '700', color: colors.agendaText },
  detail: {
    padding: space.md, borderRadius: radius.md, backgroundColor: colors.background,
    fontSize: 16, lineHeight: 23, color: colors.ink,
  },
  actions: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  detailButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 50, paddingHorizontal: space.lg,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  detailButtonText: { fontSize: 16, fontWeight: '600', color: colors.primaryText },
}));
