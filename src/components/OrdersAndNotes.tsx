import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { useStore } from '@/data/store';
import { formatRelative } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { orderTitle, type Order } from '@/domain/orders';
import { makeStyles, radius, space, useColors } from '@/theme';

import { Icon } from './Icon';
import { Button, Card, Divider, SectionHeader, useText } from './ui';

/**
 * What a customer asked her to bring, plus free notes about her. Lives in the customer's
 * page: before a trip she checks each one, and delivering an order turns it into a sale.
 */
export function OrdersAndNotes({ customerId, firstName }: { customerId: string; firstName: string }) {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { orders, notes, today, removeOrder, addNote, removeNote } = useStore();
  const [draft, setDraft] = useState('');

  const mine = orders.filter((o) => o.customerId === customerId);
  const myNotes = notes.filter((n) => n.customerId === customerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  function deliver(order: Order) {
    router.push({ pathname: '/nueva-venta', params: { customerId, orderId: order.id } });
  }

  function confirmRemove(order: Order) {
    Alert.alert('Borrar pedido', `¿Ya no quiere ${order.garment.toLowerCase()}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => removeOrder(order.id) },
    ]);
  }

  function saveNote() {
    if (!draft.trim()) return;
    addNote(customerId, draft);
    setDraft('');
  }

  return (
    <>
      <View>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <SectionHeader title="Pedidos" count={mine.length || undefined} countTone="primary" />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Anotar pedido de ${firstName}`} hitSlop={8}
            onPress={() => router.push({ pathname: '/nuevo-pedido', params: { customerId } })} style={styles.addLink}>
            <Icon name="add" size={16} color={colors.primaryText} />
            <Text style={styles.addLinkText}>Pedido</Text>
          </Pressable>
        </View>
        {mine.length === 0 ? (
          <Card style={styles.empty}>
            <Text style={[text.small, { textAlign: 'center' }]}>
              Cuando {firstName} te encargue algo, anótalo aquí para que no se te olvide en tu próxima compra.
            </Text>
          </Card>
        ) : (
          <Card padded={false} style={{ overflow: 'hidden' }}>
            {mine.map((order, i) => (
              <View key={order.id}>
                {i > 0 && <Divider />}
                <View style={styles.order}>
                  <View style={styles.orderTop}>
                    <View style={styles.orderIcon}><Icon name="box" size={18} color={colors.primaryText} /></View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={text.bodyStrong}>{orderTitle(order)}</Text>
                      {order.note ? <Text style={text.small}>{order.note}</Text> : null}
                      <Text style={text.small}>
                        {order.price ? formatMoney(order.price) : 'Precio por ver'} · te lo pidió {formatRelative(order.createdAt, today)}
                      </Text>
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Borrar pedido ${order.garment}`} hitSlop={10}
                      onPress={() => confirmRemove(order)}>
                      <Icon name="trash" size={18} color={colors.muted} />
                    </Pressable>
                  </View>
                  <Button label="Ya se lo entregué" icon="check" variant="secondary" onPress={() => deliver(order)} />
                </View>
              </View>
            ))}
          </Card>
        )}
      </View>

      <View>
        <SectionHeader title="Notas" />
        <Card style={{ gap: space.md }}>
          {myNotes.map((note) => (
            <View key={note.id} style={styles.note}>
              <Icon name="note" size={18} color={colors.muted} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={text.body}>{note.text}</Text>
                <Text style={text.small}>{formatRelative(note.createdAt, today)}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Borrar nota" hitSlop={10} onPress={() => removeNote(note.id)}>
                <Icon name="close" size={14} color={colors.muted} />
              </Pressable>
            </View>
          ))}
          <View style={styles.noteInputRow}>
            <TextInput value={draft} onChangeText={setDraft} placeholder={`Algo que recordar de ${firstName}…`}
              placeholderTextColor={colors.placeholder} accessibilityLabel="Nueva nota" multiline
              style={styles.noteInput} />
            <Button label="Guardar" onPress={saveNote} disabled={!draft.trim()} style={styles.saveNote} />
          </View>
        </Card>
      </View>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  addLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  addLinkText: { fontSize: 16, fontWeight: '600', color: colors.primaryText },
  empty: { paddingVertical: space.lg },
  order: { padding: space.lg, gap: space.md },
  orderTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  orderIcon: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  noteInputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  noteInput: {
    flex: 1, minHeight: 48, maxHeight: 120, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.inputBorder,
    paddingHorizontal: space.md, paddingVertical: 12, fontSize: 17, color: colors.ink, backgroundColor: colors.surface,
  },
  saveNote: { minHeight: 48 },
}));
