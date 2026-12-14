import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { SaleRow } from '@/components/SaleRow';
import { Screen } from '@/components/Screen';
import { shareReminder } from '@/components/share';
import { Avatar, Badge, Button, Card, Divider, ProgressBar, SectionHeader, useText } from '@/components/ui';
import { useStore, type SaleView } from '@/data/store';
import { addDays, formatLong } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { saleTitle } from '@/domain/sales';
import { makeStyles, space, useColors } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const { sales, today, account } = useStore();

  const active = sales.filter((s) => s.state.status !== 'PAID');
  const sold = sales.reduce((sum, s) => sum + s.state.total, 0);
  const collected = sales.reduce((sum, s) => sum + s.state.paid, 0);
  const outstanding = sold - collected;

  const overdue = active
    .filter((s) => s.state.status === 'OVERDUE')
    .sort((a, b) => b.state.daysOverdue - a.state.daysOverdue);
  const dueToday = active.filter((s) => s.state.nextDueDate === today);
  const weekEnd = addDays(today, 7);
  const thisWeek = active
    .filter((s) => s.state.nextDueDate! > today && s.state.nextDueDate! <= weekEnd)
    .sort((a, b) => a.state.nextDueDate!.localeCompare(b.state.nextDueDate!));
  const later = active
    .filter((s) => s.state.nextDueDate! > weekEnd)
    .sort((a, b) => a.state.nextDueDate!.localeCompare(b.state.nextDueDate!));

  const sum = (list: SaleView[]) => list.reduce((total, s) => total + s.state.amountDueNow, 0);
  const openCustomer = (view: SaleView) =>
    router.push({ pathname: '/clienta/[id]', params: { id: view.customer.id } });
  const openPayment = (view: SaleView) =>
    router.push({ pathname: '/abono/[saleId]', params: { saleId: view.sale.id } });

  const [hero, ...restToday] = dueToday;

  const list = (views: SaleView[], onPress = openCustomer) => (
    <Card padded={false} style={{ overflow: 'hidden' }}>
      {views.map((view, i) => (
        <View key={view.sale.id}>
          {i > 0 && <Divider inset={70} />}
          <SaleRow view={view} today={today} onPress={() => onPress(view)} />
        </View>
      ))}
    </Card>
  );

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ gap: 2, flex: 1 }}>
          <Text style={text.title}>DONTi</Text>
          <Text style={styles.date}>{formatLong(today)}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" hitSlop={6} onPress={() => router.push('/ajustes')}
          style={({ pressed }) => [styles.gear, pressed && { opacity: 0.6 }]}>
          <Icon name="settings" size={22} color={colors.inkSoft} />
        </Pressable>
        <Button label="Venta" icon="add" onPress={() => router.push('/nueva-venta')} style={styles.newSale} />
      </View>

      <Card style={{ gap: space.md }}>
        <Text style={text.caps}>ME DEBEN</Text>
        <Text style={styles.bigAmount}>{formatMoney(outstanding)}</Text>
        <ProgressBar value={sold ? collected / sold : 0} label="Cuánto te han pagado" />
        <Text style={text.small}>Ya te pagaron {formatMoney(collected)} de {formatMoney(sold)}</Text>
        <View style={styles.chips}>
          {overdue.length > 0 && (
            <Badge tone="overdue" label={`${overdue.length} ${overdue.length === 1 ? 'atrasada' : 'atrasadas'} · ${formatMoney(sum(overdue))}`} />
          )}
          {dueToday.length > 0 && <Badge tone="primary" label={`Hoy · ${formatMoney(sum(dueToday))}`} />}
        </View>
      </Card>

      {overdue.length > 0 && (
        <View>
          <SectionHeader title="Atrasadas" count={overdue.length} countTone="overdue" />
          {list(overdue)}
        </View>
      )}

      <View>
        <SectionHeader
          title="Cobrar hoy"
          aside={dueToday.length ? `${dueToday.length} ${dueToday.length === 1 ? 'clienta' : 'clientas'} · ${formatMoney(sum(dueToday))}` : undefined}
        />
        {hero ? (
          <View style={{ gap: space.md }}>
            <Card style={{ gap: space.lg }}>
              <View style={styles.heroTop}>
                <Avatar name={hero.customer.name} tone="primary" size={46} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={text.h3}>{hero.customer.name}</Text>
                  <Text style={text.small} numberOfLines={1}>{saleTitle(hero.sale)}</Text>
                </View>
                <Badge tone="primary" label="HOY" />
              </View>
              <View style={styles.heroAmounts}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={text.small}>Le toca pagar</Text>
                  <Text style={styles.heroAmount}>{formatMoney(hero.state.amountDueNow)}</Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={text.small}>Debe en total</Text>
                  <Text style={[styles.heroAmount, { color: colors.inkSoft }]}>{formatMoney(hero.state.balance)}</Text>
                </View>
              </View>
              <View style={{ gap: 6 }}>
                <ProgressBar
                  height={6}
                  value={hero.state.installmentsPaid / hero.state.installmentCount}
                  label={`Lleva ${hero.state.installmentsPaid} de ${hero.state.installmentCount} pagos`}
                />
                <Text style={text.small}>Lleva {hero.state.installmentsPaid} de {hero.state.installmentCount} pagos</Text>
              </View>
              <View style={styles.heroActions}>
                <Button label="Me pagó" onPress={() => openPayment(hero)} style={{ flex: 1 }} />
                <Button label="Recordarle" icon="message" variant="secondary" onPress={() => shareReminder(hero, account.businessName)} />
              </View>
            </Card>
            {restToday.length > 0 && list(restToday, openPayment)}
          </View>
        ) : (
          <Card style={styles.empty}>
            <Icon name="check" size={30} color={colors.paidText} />
            <Text style={text.bodyStrong}>Hoy no te toca cobrar</Text>
            <Text style={[text.small, { textAlign: 'center' }]}>Aquí verás a quién te toca cobrar cada día.</Text>
          </Card>
        )}
      </View>

      {thisWeek.length > 0 && (
        <View>
          <SectionHeader title="Esta semana" aside={formatMoney(sum(thisWeek))} />
          {list(thisWeek)}
        </View>
      )}

      {later.length > 0 && (
        <View>
          <SectionHeader title="Más adelante" aside={formatMoney(sum(later))} />
          {list(later)}
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  date: { fontSize: 15, color: colors.muted },
  newSale: { minHeight: 46, borderRadius: 23 },
  gear: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  bigAmount: { fontSize: 42, fontWeight: '700', letterSpacing: -0.8, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  heroAmounts: { flexDirection: 'row', gap: space.md },
  heroAmount: { fontSize: 30, fontWeight: '700', color: colors.ink },
  heroActions: { flexDirection: 'row', gap: 10 },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl },
}));
