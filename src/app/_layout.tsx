import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { StoreProvider } from '@/data/store';
import { palettes } from '@/theme';

export default function RootLayout() {
  // Light or dark follows the phone (Settings → Display); useful on night shifts.
  const dark = useColorScheme() === 'dark';
  const colors = dark ? palettes.dark : palettes.light;
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, background: colors.background, card: colors.surface, primary: colors.primary, text: colors.ink, border: colors.border },
  };

  return (
    <StoreProvider>
      <ThemeProvider value={theme}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerTintColor: colors.primaryText, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="clienta/[id]" options={{ title: '', headerBackTitle: 'Atrás' }} />
          <Stack.Screen
            name="abono/[saleId]"
            options={{
              presentation: 'formSheet',
              headerShown: false,
              sheetAllowedDetents: [0.9],
              sheetGrabberVisible: true,
              sheetCornerRadius: 24,
              contentStyle: { backgroundColor: colors.surface },
            }}
          />
          <Stack.Screen
            name="nuevo-pedido"
            options={{
              presentation: 'formSheet',
              headerShown: false,
              sheetAllowedDetents: [0.9],
              sheetGrabberVisible: true,
              sheetCornerRadius: 24,
              contentStyle: { backgroundColor: colors.surface },
            }}
          />
          <Stack.Screen name="nueva-venta" options={{ presentation: 'modal', title: 'Nueva venta' }} />
          <Stack.Screen name="ajustes" options={{ title: 'Ajustes', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="nueva-compra" options={{ presentation: 'modal', title: 'Nueva compra' }} />
        </Stack>
      </ThemeProvider>
    </StoreProvider>
  );
}
