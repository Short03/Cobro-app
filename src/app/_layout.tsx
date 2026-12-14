import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ActivityIndicator, Text, useColorScheme, View } from 'react-native';

import { SessionProvider, useSession, type SessionStatus } from '@/api/session';
import { Button } from '@/components/ui';
import { DemoStoreProvider } from '@/data/demoStore';
import { ServerStoreProvider } from '@/data/serverStore';
import { ReminderProvider } from '@/notifications/ReminderProvider';
import { palettes } from '@/theme';

export default function RootLayout() {
  return (
    <SessionProvider>
      <App />
    </SessionProvider>
  );
}

/** Real data when signed in, sample data in demo mode, no store on the sign-in screen. */
function DataFor({ status, children }: { status: SessionStatus; children: ReactNode }) {
  if (status === 'signedIn') return <ServerStoreProvider><ReminderProvider>{children}</ReminderProvider></ServerStoreProvider>;
  if (status === 'demo') return <DemoStoreProvider><ReminderProvider>{children}</ReminderProvider></DemoStoreProvider>;
  return children;
}

function App() {
  const { status, retry } = useSession();
  // Light or dark follows the phone (Settings → Display); useful on night shifts.
  const dark = useColorScheme() === 'dark';
  const colors = dark ? palettes.dark : palettes.light;
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, background: colors.background, card: colors.surface, primary: colors.primary, text: colors.ink, border: colors.border },
  };

  if (status === 'loading' || status === 'offline') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.background }}>
        {status === 'loading'
          ? <ActivityIndicator color={colors.primary} size="large" />
          : (
            <>
              <Text style={{ fontSize: 17, color: colors.ink, textAlign: 'center' }}>No hay conexión. Revisa tu internet.</Text>
              <Button label="Reintentar" icon="reset" onPress={retry} />
            </>
          )}
      </View>
    );
  }
  const inApp = status === 'signedIn' || status === 'demo';

  return (
    <DataFor status={status}>
      <ThemeProvider value={theme}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerTintColor: colors.primaryText, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Protected guard={!inApp}>
            <Stack.Screen name="entrar" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Protected guard={inApp}>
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
          <Stack.Screen
            name="editar-clienta/[id]"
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
          </Stack.Protected>
        </Stack>
      </ThemeProvider>
    </DataFor>
  );
}
