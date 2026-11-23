import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

/** Design tokens from the "Azul clínico" design (see the design canvas). */
const light = {
  background: '#F4F7FB',
  surface: '#FFFFFF',
  ink: '#0F1B2D',
  inkSoft: '#33415A',
  muted: '#516074',
  placeholder: '#94A0B2',
  border: '#E3E9F2',
  borderStrong: '#CBD5E1',
  inputBorder: '#D5DDE8',
  divider: '#EDF1F6',
  track: '#E3E9F2',
  fill: '#E6EBF2',

  primary: '#2563EB',
  primaryText: '#1D4ED8',
  primarySoft: '#E3ECFD',

  overdueSoft: '#FDEBD3',
  overdueText: '#9A4A06',
  overdueStrong: '#7A3A04',

  paidSoft: '#DCF3E8',
  paidText: '#05664A',

  neutralSoft: '#EEF1F5',
  danger: '#B42318',

  /** Agenda → customer mark: bright pink dot, darker pink for text (contrast on white). */
  agenda: '#FF2D87',
  agendaText: '#B0125F',
  agendaSoft: '#FFE4F0',
  white: '#FFFFFF',
};

export type Palette = typeof light;

/**
 * Night-shift palette: no pure black or white (less glare), same meaning per color
 * (amber = late, blue = today, green = paid), text contrast ≥ 4.5:1 on its background.
 */
const dark: Palette = {
  background: '#0B1220',
  surface: '#161F2F',
  ink: '#EDF1F7',
  inkSoft: '#C8D1DE',
  muted: '#9AA7BA',
  placeholder: '#5F6E85',
  border: '#26324A',
  borderStrong: '#36445E',
  inputBorder: '#33415A',
  divider: '#212C40',
  track: '#26324A',
  fill: '#1F2A3D',

  primary: '#2563EB',
  primaryText: '#8DB4FF',
  primarySoft: '#1B2C4F',

  overdueSoft: '#3A2511',
  overdueText: '#F5B36A',
  overdueStrong: '#FFCB8F',

  paidSoft: '#0F3327',
  paidText: '#62D3A6',

  neutralSoft: '#1F2A3D',
  danger: '#FF8A7E',

  agenda: '#FF4D9D',
  agendaText: '#FF8CC4',
  agendaSoft: '#3A1529',
  white: '#FFFFFF',
};

export const palettes = { light, dark } as const;

/** Follows the phone's light/dark setting (and the browser's on web). */
export function useColors(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/**
 * StyleSheet that depends on the palette: `const useStyles = makeStyles((colors) => ({ ... }))`,
 * then `const styles = useStyles()` inside the component. One sheet per palette, created once.
 */
export function makeStyles<S extends Styles>(
  // Same signature trick as StyleSheet.create, so 'row' / '700' stay literal types.
  factory: (colors: Palette) => S & Styles,
) {
  const cache = new Map<Palette, Readonly<S>>();
  return function useStyles(): Readonly<S> {
    const colors = useColors();
    const cached = cache.get(colors);
    if (cached) return cached;
    const sheet = StyleSheet.create(factory(colors));
    cache.set(colors, sheet);
    return sheet;
  };
}

export const radius = { sm: 10, md: 14, lg: 16, xl: 20, pill: 999 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

export const shadow = {
  shadowColor: '#0F1B2D',
  shadowOpacity: 0.06,
  shadowRadius: 3,
  shadowOffset: { width: 0, height: 1 },
  elevation: 1,
} as const;
