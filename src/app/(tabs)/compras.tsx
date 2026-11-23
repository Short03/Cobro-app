import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Button, Card, Divider, SectionHeader, useText } from '@/components/ui';
import { useStore } from '@/data/store';
import { formatMoney } from '@/domain/money';
import { makeStyles, space, useColors } from '@/theme';

/**
 * One account for the whole business, no per-store breakdown:
 * - Total cobrado: every payment adds here (money actually received).
 * - Total de compras: what she spent on clothes.
 * - Ganancia real: profit proportional to what's been paid — a $1,000 dress that cost $400
 *   with $250 paid has earned $150 of its $600.
 */
export default function PurchasesScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { trips, sales, available } = useStore();

  const spent = trips.reduce((sum, t) => sum + t.state.invested, 0);
  const received = sales.reduce((sum, s) => sum + s.state.paid, 0);
  const owed = sales.reduce((sum, s) => sum + s.state.balance, 0);
  // Whole pesos: a share of each payment leaves cents that only add noise.
  const earned = wholePesos(trips.reduce((sum, t) => sum + t.state.earned, 0));
  const profitWhenPaid = wholePesos(trips.reduce((sum, t) => sum + t.state.profitWhenPaid, 0));
  const piecesLeft = available.reduce((sum, a) => sum + a.remaining, 0);

  // The same garment bought on two trips is shown once; selling takes the oldest stock first.
  const groups = available.reduce<{ key: string; ids: string[]; item: (typeof available)[number]['item']; cost: number; left: number }[]>(
    (list, { item, remaining, unitCost }) => {
      const key = [item.garment, item.size, item.color, item.suggestedPrice].join('|');
      const same = list.find((g) => g.key === key);
      if (same) { same.ids.unshift(item.id); same.left += remaining; }
      else list.push({ key, ids: [item.id], item, cost: unitCost, left: remaining });
      return list;
    }, []);

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={text.title}>Compras</Text>
        <Button label="Compra" icon="add" onPress={() => router.push('/nueva-compra')} style={styles.newButton} />
      </View>

      <Card style={{ gap: space.lg }}>
        <Row label="Total cobrado" hint="Todo lo que ya te pagaron" value={formatMoney(received)} />
        <Divider />
        <Row label="Total de compras" hint="Lo que gastaste en ropa" value={formatMoney(spent)} />
        <Divider />
        <View style={styles.profitRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.profitLabel}>Ganancia real</Text>
            <Text style={text.small}>De lo que ya te pagaron</Text>
          </View>
          <Text style={[styles.profitValue, { color: earned >= 0 ? colors.paidText : colors.danger }]}>
            {earned < 0 ? '− ' : ''}{formatMoney(Math.abs(earned))}
          </Text>
        </View>
        {owed > 0 && (
          <Text style={styles.note}>
            Te deben {formatMoney(owed)}. Con cada pago sube tu ganancia; cuando te paguen todo lo vendido
            habrás ganado {formatMoney(profitWhenPaid)}.
          </Text>
        )}
      </Card>

      <View>
        <SectionHeader title="Por vender" count={piecesLeft} countTone="primary" />
        {available.length === 0 ? (
          <Card style={styles.empty}>
            <Icon name="bag" size={30} />
            <Text style={text.bodyStrong}>Ya vendiste todo</Text>
            <Text style={[text.small, { textAlign: 'center' }]}>Cuando compres ropa, anótala con “Compra” y aparecerá aquí.</Text>
          </Card>
        ) : (
          <Card padded={false} style={{ overflow: 'hidden' }}>
            {groups.map(({ key, ids, item, cost, left }, i) => (
              <View key={key}>
                {i > 0 && <Divider inset={space.lg} />}
                <Pressable accessibilityRole="button" accessibilityLabel={`Vender ${item.garment}`}
                  onPress={() => router.push({ pathname: '/nueva-venta', params: { stockItemId: ids[0] } })}
                  style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.background }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={text.bodyStrong}>{item.garment}{left > 1 ? ` ×${left}` : ''}</Text>
                    <Text style={text.small}>
                      Talla {item.size} · {item.color} · te costó {formatMoney(cost)}{left > 1 ? ' c/u' : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Text style={text.bodyStrong}>{item.suggestedPrice ? formatMoney(item.suggestedPrice) : 'Sin precio'}</Text>
                    <Text style={styles.sell}>Vender</Text>
                  </View>
                </Pressable>
              </View>
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}

const wholePesos = (cents: number) => Math.round(cents / 100) * 100;

function Row({ label, hint, value }: { label: string; hint: string; value: string }) {
  const styles = useStyles();
  const text = useText();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={text.bodyStrong}>{label}</Text>
        <Text style={text.small}>{hint}</Text>
      </View>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  newButton: { minHeight: 46, borderRadius: 23 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowValue: { fontSize: 22, fontWeight: '700', color: colors.ink },
  profitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  profitLabel: { fontSize: 20, fontWeight: '700', color: colors.ink },
  profitValue: { fontSize: 34, fontWeight: '700', letterSpacing: -0.6 },
  note: {
    padding: space.md, borderRadius: 14, backgroundColor: colors.primarySoft,
    color: colors.primaryText, fontSize: 15, lineHeight: 21,
  },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 14, minHeight: 64 },
  sell: { fontSize: 14, fontWeight: '600', color: colors.primaryText },
}));
