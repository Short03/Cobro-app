import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { SaleRow } from '@/components/SaleRow';
import { Screen } from '@/components/Screen';
import { Button, Card, Divider, SectionHeader, useText } from '@/components/ui';
import { useStore, type SaleView } from '@/data/store';
import { formatMoney } from '@/domain/money';
import { saleTitle } from '@/domain/sales';
import { space } from '@/theme';

export default function SalesScreen() {
  const router = useRouter();
  const text = useText();
  const { sales, today } = useStore();

  const active = sales
    .filter((s) => s.state.status !== 'PAID')
    .sort((a, b) => (a.state.nextDueDate ?? '').localeCompare(b.state.nextDueDate ?? ''));
  const paid = sales.filter((s) => s.state.status === 'PAID');
  const open = (view: SaleView) => router.push({ pathname: '/clienta/[id]', params: { id: view.customer.id } });

  const list = (views: SaleView[]) => (
    <Card padded={false} style={{ overflow: 'hidden' }}>
      {views.map((view, i) => (
        <View key={view.sale.id}>
          {i > 0 && <Divider inset={70} />}
          <SaleRow view={view} today={today} onPress={() => open(view)}
            detail={view.state.status === 'PAID'
              ? saleTitle(view.sale)
              : `${saleTitle(view.sale)} · debe ${formatMoney(view.state.balance)}`} />
        </View>
      ))}
    </Card>
  );

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={text.title}>Ventas</Text>
        <Button label="Nueva" icon="add" onPress={() => router.push('/nueva-venta')} style={{ minHeight: 46, borderRadius: 23 }} />
      </View>
      <View>
        <SectionHeader title="Me deben" aside={`${active.length} · ${formatMoney(active.reduce((s, v) => s + v.state.balance, 0))}`} />
        {list(active)}
      </View>
      {paid.length > 0 && (
        <View>
          <SectionHeader title="Ya pagaron" aside={String(paid.length)} />
          {list(paid)}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
});
