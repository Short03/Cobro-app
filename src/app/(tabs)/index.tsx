import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Avatar, Card, Divider, useText, type Tone } from '@/components/ui';
import { useStore } from '@/data/store';
import { formatRelative } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { makeStyles, radius, space, useColors } from '@/theme';

/** Accent-insensitive search: "sofia" finds "Sofía". */
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export default function CustomersScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { customers, sales, today, orders } = useStore();
  const [query, setQuery] = useState('');

  const rows = customers
    .map((customer) => {
      const mine = sales.filter((s) => s.customer.id === customer.id && s.state.status !== 'PAID');
      const balance = mine.reduce((sum, s) => sum + s.state.balance, 0);
      const overdue = mine.filter((s) => s.state.status === 'OVERDUE');
      const next = mine.map((s) => s.state.nextDueDate!).sort()[0];
      const tone: Tone = overdue.length ? 'overdue' : next === today ? 'primary' : balance ? 'neutral' : 'paid';
      const status = overdue.length
        ? `Atrasada ${Math.max(...overdue.map((s) => s.state.daysOverdue))} días`
        : next === today ? 'Le toca pagar hoy' : next ? `Paga ${formatRelative(next, today)}` : 'No debe nada';
      const pending = orders.filter((o) => o.customerId === customer.id).length;
      return { customer, balance, tone, status, pending, rank: overdue.length ? 0 : next ? 1 : 2 };
    })
    .filter((row) => normalize(row.customer.name).includes(normalize(query.trim())))
    .sort((a, b) => a.rank - b.rank || a.customer.name.localeCompare(b.customer.name));

  return (
    <Screen>
      <Text style={text.title}>Clientas</Text>
      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Buscar clienta" placeholderTextColor={colors.placeholder} accessibilityLabel="Buscar clienta"
          style={styles.searchInput} clearButtonMode="while-editing" autoCorrect={false} />
      </View>
      <Card padded={false} style={{ overflow: 'hidden' }}>
        {rows.length === 0 && (
          <Text style={[text.small, { padding: space.xl, textAlign: 'center', lineHeight: 21 }]}>
            {customers.length === 0
              ? 'Aún no tienes clientas. Se agregan solas al guardar tu primera venta.'
              : 'Sin resultados'}
          </Text>
        )}
        {rows.map((row, i) => (
          <View key={row.customer.id}>
            {i > 0 && <Divider inset={70} />}
            <Pressable accessibilityRole="button" accessibilityLabel={`${row.customer.name}, ${row.status}`}
              onPress={() => router.push({ pathname: '/clienta/[id]', params: { id: row.customer.id } })}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.background }]}>
              <Avatar name={row.customer.name} tone={row.tone} size={42} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={text.bodyStrong}>{row.customer.name}</Text>
                <Text style={[text.small, row.tone === 'overdue' && { color: colors.overdueText, fontWeight: '600' }]}>{row.status}</Text>
                {row.pending > 0 && (
                  <Text style={[text.small, { color: colors.primaryText, fontWeight: '600' }]}>
                    {row.pending} {row.pending === 1 ? 'pedido' : 'pedidos'} por traer
                  </Text>
                )}
              </View>
              <Text style={[text.bodyStrong, !row.balance && { color: colors.paidText }]}>
                {row.balance ? formatMoney(row.balance) : 'Al día'}
              </Text>
              <Icon name="chevronRight" size={14} color={colors.muted} />
            </Pressable>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  search: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 48, paddingHorizontal: space.md,
    borderRadius: radius.md, backgroundColor: colors.fill,
  },
  searchInput: { flex: 1, fontSize: 17, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 68, paddingVertical: space.md },
}));
