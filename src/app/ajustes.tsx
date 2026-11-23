import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, Switch, Text, TextInput, useColorScheme, View } from 'react-native';

import { errorMessage } from '@/api/errors';
import { useSession } from '@/api/session';

import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Badge, Button, Card, Divider, useText } from '@/components/ui';
import { useStore } from '@/data/store';
import { makeStyles, radius, space, useColors } from '@/theme';

export default function SettingsScreen() {
  const { resetDemo, account, mode } = useStore();
  const { signOut, deleteAccount } = useSession();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const colors = useColors();
  const scheme = useColorScheme();
  const text = useText();
  const styles = useStyles();
  const [dailySummary, setDailySummary] = useState(true);
  const [paymentReceived, setPaymentReceived] = useState(true);

  function confirmSignOut() {
    if (mode === 'demo') {
      signOut();
      return;
    }
    Alert.alert('Cerrar sesión', 'Tus datos quedan guardados. Para volver, entra con tu correo y contraseña.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', onPress: () => { signOut(); } },
    ]);
  }

  /** Apple requires deleting the account from inside the app (guideline 5.1.1(v)). */
  async function confirmDelete() {
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteAccount(password);
    } catch (error) {
      setDeleteError(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Screen withHeader>

      <Group title="NEGOCIO">
        <Row label="Nombre" value={account.businessName} />
        <Divider inset={space.lg} />
        <Row label="Moneda" value="MXN" />
        {mode === 'demo' && (
          <>
            <Divider inset={space.lg} />
            <Row label="Mercado Pago"><Badge tone="paid" label="Conectado" /></Row>
          </>
        )}
      </Group>

      <Group title="PANTALLA" footer="Sigue el modo claro u oscuro de tu iPhone (Ajustes → Pantalla y brillo). El oscuro descansa la vista en turnos de noche.">
        <Row label="Modo oscuro" value={scheme === 'dark' ? 'Activado' : 'Automático'} />
      </Group>

      <Group title="AVISOS" footer="Una sola notificación al día, a las 9:00, con quién está atrasada y a quién te toca cobrar.">
        <Row label="Resumen diario" hint="Atrasadas y cobros de hoy">
          <Switch value={dailySummary} onValueChange={setDailySummary} trackColor={{ true: colors.primary }}
            accessibilityLabel="Resumen diario" />
        </Row>
        {mode === 'demo' && (
          <>
            <Divider inset={space.lg} />
            <Row label="Te pagaron" hint="Cuando alguien te paga por link">
              <Switch value={paymentReceived} onValueChange={setPaymentReceived} trackColor={{ true: colors.primary }}
                accessibilityLabel="Te pagaron" />
            </Row>
          </>
        )}
      </Group>

      <Group title="CUENTA" footer="Eliminar la cuenta borra tus clientas, ventas y pagos. No se puede deshacer.">
        <Row label="Correo" value={account.email} />
        <Divider inset={space.lg} />
        <Action icon="logout" label={mode === 'demo' ? 'Salir de la demo' : 'Cerrar sesión'} color={colors.primaryText}
          onPress={confirmSignOut} />
        {mode === 'server' && (
          <>
            <Divider inset={space.lg} />
            {deleting ? (
              <View style={{ padding: space.lg, gap: space.md }}>
                <Text style={text.body}>
                  Se borrarán tu cuenta, tus clientas, ventas y pagos. No se puede deshacer. Escribe tu contraseña para confirmar.
                </Text>
                <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="Contraseña"
                  placeholderTextColor={colors.placeholder} accessibilityLabel="Contraseña" style={styles.input}
                  textContentType="password" autoComplete="current-password" />
                {deleteError && <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 15 }}>{deleteError}</Text>}
                {busy ? <ActivityIndicator color={colors.danger} /> : (
                  <View style={{ flexDirection: 'row', gap: space.md }}>
                    <Button label="Cancelar" variant="secondary" style={{ flex: 1 }}
                      onPress={() => { setDeleting(false); setPassword(''); setDeleteError(null); }} />
                    <Button label="Eliminar todo" variant="danger" style={{ flex: 1 }} disabled={!password}
                      onPress={confirmDelete} />
                  </View>
                )}
              </View>
            ) : (
              <Action icon="trash" label="Eliminar cuenta" color={colors.danger} onPress={() => setDeleting(true)} />
            )}
          </>
        )}
      </Group>

      {resetDemo && (
        <Group title="DEMO" footer="Vuelve a los datos de ejemplo del inicio de la presentación.">
          <Action icon="reset" label="Restablecer datos de ejemplo" color={colors.primaryText}
            onPress={() => Alert.alert('Restablecer datos', 'Se perderán las ventas y pagos anotados en esta demo.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Restablecer', onPress: resetDemo },
            ])} />
        </Group>
      )}
    </Screen>
  );
}

function Group({ title, footer, children }: { title: string; footer?: string; children: ReactNode }) {
  const text = useText();
  return (
    <View style={{ gap: space.sm }}>
      <Text accessibilityRole="header" style={[text.caps, { marginLeft: 4 }]}>{title}</Text>
      <Card padded={false}>{children}</Card>
      {footer && <Text style={[text.small, { marginHorizontal: 4, lineHeight: 19 }]}>{footer}</Text>}
    </View>
  );
}

function Row({ label, value, hint, children }: { label: string; value?: string; hint?: string; children?: ReactNode }) {
  const colors = useColors();
  const text = useText();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={text.body}>{label}</Text>
        {hint && <Text style={text.small}>{hint}</Text>}
      </View>
      {value && <Text style={[text.body, { color: colors.muted }]}>{value}</Text>}
      {children}
    </View>
  );
}

function Action({ icon, label, color, onPress }: { icon: IconName; label: string; color: string; onPress: () => void }) {
  const colors = useColors();
  const text = useText();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.background }]}>
      <Icon name={icon} size={18} color={color} />
      <Text style={[text.body, { color, fontWeight: '600', flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  input: {
    minHeight: 50, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: space.md,
    fontSize: 17, color: colors.ink, backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 54, paddingVertical: 10 },
}));
