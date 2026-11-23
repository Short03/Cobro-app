import { Pressable, Text, View } from 'react-native';

import type { SaleView } from '@/data/store';
import { formatRelative, formatShort } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { saleTitle } from '@/domain/sales';
import { makeStyles, space, useColors } from '@/theme';

import { Avatar, toneForStatus } from './ui';

/** One customer/sale line: avatar, name, what and when, amount due. */
export function SaleRow({ view, today, onPress, detail }: {
  view: SaleView;
  today: string;
  onPress: () => void;
  /** Overrides the default subtitle. */
  detail?: string;
}) {
  const colors = useColors();
  const styles = useStyles();
  const { sale, customer, state } = view;
  const dueToday = state.nextDueDate === today;
  const tone = toneForStatus(state.status, dueToday);

  let when = '';
  let whenColor: string = colors.muted;
  if (state.status === 'OVERDUE') {
    when = `${state.daysOverdue} ${state.daysOverdue === 1 ? 'día' : 'días'} tarde`;
    whenColor = colors.overdueText;
  } else if (state.status === 'PAID') {
    when = 'pagó todo';
    whenColor = colors.paidText;
  } else if (state.nextDueDate) {
    when = formatRelative(state.nextDueDate, today);
    if (dueToday) whenColor = colors.primaryText;
  }

  const subtitle = detail ?? `${saleTitle(sale)}${state.nextDueDate ? ` · ${formatShort(state.nextDueDate)}` : ''}`;
  const amount = state.status === 'PAID' ? state.total : state.amountDueNow;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${customer.name}, ${formatMoney(amount)}, ${when}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.background }]}>
      <Avatar name={customer.name} tone={tone} size={42} />
      <View style={styles.middle}>
        <Text style={styles.name} numberOfLines={1}>{customer.name}</Text>
        <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
      </View>
      <View style={styles.right}>
        <Text style={styles.amount}>{formatMoney(amount)}</Text>
        <Text style={[styles.when, { color: whenColor }]}>{when}</Text>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 68, paddingVertical: space.md },
  middle: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 17, fontWeight: '600', color: colors.ink },
  subtitle: { fontSize: 14, color: colors.muted },
  right: { alignItems: 'flex-end', gap: 2 },
  amount: { fontSize: 17, fontWeight: '700', color: colors.ink },
  when: { fontSize: 13, fontWeight: '600' },
}));
