import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { SaleStatus } from '@/domain/sales';
import { initials } from '@/domain/sales';
import { makeStyles, radius, shadow, space, useColors, type Palette } from '@/theme';

import { Icon, type IconName } from './Icon';

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const styles = useStyles();
  return <View style={[styles.card, padded && styles.cardPadded, style]}>{children}</View>;
}

export type Tone = 'primary' | 'overdue' | 'paid' | 'neutral';

function tone(colors: Palette, value: Tone): { bg: string; fg: string } {
  switch (value) {
    case 'primary': return { bg: colors.primarySoft, fg: colors.primaryText };
    case 'overdue': return { bg: colors.overdueSoft, fg: colors.overdueText };
    case 'paid': return { bg: colors.paidSoft, fg: colors.paidText };
    case 'neutral': return { bg: colors.neutralSoft, fg: colors.inkSoft };
  }
}

export function toneForStatus(status: SaleStatus, dueToday = false): Tone {
  if (status === 'OVERDUE') return 'overdue';
  if (status === 'PAID') return 'paid';
  return dueToday ? 'primary' : 'neutral';
}

export function Avatar({ name, tone: value = 'neutral', size = 40 }: { name: string; tone?: Tone; size?: number }) {
  const styles = useStyles();
  const { bg, fg } = tone(useColors(), value);
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: size * 0.36 }}>{initials(name)}</Text>
    </View>
  );
}

export function Badge({ label, tone: value }: { label: string; tone: Tone }) {
  const styles = useStyles();
  const { bg, fg } = tone(useColors(), value);
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, height = 8, label }: { value: number; height?: number; label: string }) {
  const styles = useStyles();
  const colors = useColors();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: colors.primary, borderRadius: height / 2 }} />
    </View>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

function buttonColors(colors: Palette, variant: ButtonVariant): { bg: string; fg: string } {
  switch (variant) {
    case 'primary': return { bg: colors.primary, fg: colors.white };
    case 'secondary': return { bg: colors.primarySoft, fg: colors.primaryText };
    case 'ghost': return { bg: 'transparent', fg: colors.primaryText };
    case 'danger': return { bg: 'transparent', fg: colors.danger };
  }
}

export function Button({
  label, onPress, variant = 'primary', icon, disabled, style, size = 'md',
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: 'md' | 'lg';
}) {
  const styles = useStyles();
  const { bg, fg } = buttonColors(useColors(), variant);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, minHeight: size === 'lg' ? 56 : 50, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
        style,
      ]}>
      {icon && <Icon name={icon} size={18} color={fg} />}
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options, value, onChange, label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.segmented}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.segmentSelected]}>
            <Text style={[styles.segmentText, { color: selected ? colors.ink : colors.muted }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionHeader({ title, aside, count, countTone = 'neutral' }: {
  title: string; aside?: string; count?: number; countTone?: Tone;
}) {
  const styles = useStyles();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.row}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
        {count !== undefined && <Badge label={String(count)} tone={countTone} />}
      </View>
      {aside && <Text style={styles.muted}>{aside}</Text>}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const styles = useStyles();
  return <View style={[styles.divider, { marginLeft: inset }]} />;
}

export function Label({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.label}>{children}</Text>;
}

/**
 * Text styles. Sizes sit one step above the iOS defaults: the app is read in short breaks,
 * often tired, so small text costs more than it saves. Dynamic Type still scales them.
 */
export const useText = makeStyles((colors) => ({
  title: { fontSize: 30, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 },
  h3: { fontSize: 19, fontWeight: '700', color: colors.ink },
  body: { fontSize: 17, color: colors.ink },
  bodyStrong: { fontSize: 17, fontWeight: '600', color: colors.ink },
  small: { fontSize: 15, color: colors.muted },
  caps: { fontSize: 13, fontWeight: '700', letterSpacing: 0.7, color: colors.muted },
}));

const useStyles = makeStyles((colors) => ({
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, ...shadow },
  cardPadded: { padding: space.xl },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  badgeText: { fontSize: 13, fontWeight: '700' },
  track: { backgroundColor: colors.track, overflow: 'hidden' },
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
    borderRadius: radius.md, paddingHorizontal: space.lg,
  },
  buttonText: { fontSize: 17, fontWeight: '600' },
  segmented: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: radius.md, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 46, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segmentSelected: { backgroundColor: colors.surface, ...shadow },
  segmentText: { fontSize: 15, fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  muted: { fontSize: 15, color: colors.muted },
  divider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.divider },
  label: { fontSize: 15, fontWeight: '600', color: colors.inkSoft, marginBottom: 6 },
}));
