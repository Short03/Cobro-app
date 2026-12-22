import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorMessage } from '@/api/errors';
import { useSession } from '@/api/session';
import { openWebPage, PRIVACY_URL } from '@/components/links';
import { Button, Card, Label, Segmented, useText } from '@/components/ui';
import { makeStyles, radius, space, useColors } from '@/theme';

type Mode = 'login' | 'register';

/**
 * Sign in / create account. The session then lasts 30 days on this phone without asking again
 * (refresh token in the Keychain), so she types the password rarely.
 */
export default function SignInScreen() {
  const { signIn, register, enterDemo } = useSession();
  const colors = useColors();
  const styles = useStyles();
  const text = useText();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [business, setBusiness] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailValid = /^\S+@\S+\.\S+$/.test(email.trim());
  // Same limits as the server: BCrypt ignores anything past 72 bytes.
  const passwordValid = password.length >= 8 && password.length <= 72;
  const canSubmit = emailValid && passwordValid && (mode === 'login' || business.trim().length > 0) && !busy;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await signIn(email, password);
      else await register(email, password, business);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 32 }]}>
      <View style={{ gap: 6 }}>
        <Text style={styles.brand}>DONTi</Text>
        <Text style={styles.tagline}>{"Don't forget your life"}</Text>
        <Text style={text.small}>Tus ventas fiadas y cobros, en orden.</Text>
      </View>

      <Segmented<Mode>
        label="Entrar o crear cuenta"
        value={mode}
        onChange={(value) => { setMode(value); setError(null); }}
        options={[{ value: 'login', label: 'Entrar' }, { value: 'register', label: 'Crear cuenta' }]}
      />

      <Card style={{ gap: space.lg }}>
        {mode === 'register' && (
          <View>
            <Label>Nombre de tu negocio</Label>
            <TextInput value={business} onChangeText={setBusiness} placeholder="Ej. Ropa de Laredo"
              placeholderTextColor={colors.placeholder} style={styles.input} accessibilityLabel="Nombre de tu negocio" />
          </View>
        )}
        <View>
          <Label>Correo</Label>
          <TextInput value={email} onChangeText={setEmail} placeholder="tu@correo.com" placeholderTextColor={colors.placeholder}
            style={styles.input} accessibilityLabel="Correo" autoCapitalize="none" autoCorrect={false}
            keyboardType="email-address" textContentType="emailAddress" autoComplete="email" />
        </View>
        <View>
          <Label>Contraseña</Label>
          <TextInput value={password} onChangeText={setPassword} placeholder="Mínimo 8 caracteres"
            placeholderTextColor={colors.placeholder} style={styles.input} accessibilityLabel="Contraseña" secureTextEntry
            textContentType={mode === 'login' ? 'password' : 'newPassword'}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            returnKeyType="go" onSubmitEditing={submit} />
        </View>

        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}

        {busy
          ? <ActivityIndicator color={colors.primary} style={{ height: 50 }} />
          : <Button label={mode === 'login' ? 'Entrar' : 'Crear mi cuenta'} size="lg" onPress={submit} disabled={!canSubmit} />}
      </Card>

      <Pressable accessibilityRole="button" onPress={enterDemo} style={styles.demo}>
        <Text style={styles.demoText}>Ver la app con datos de ejemplo</Text>
      </Pressable>

      <Pressable accessibilityRole="link" onPress={() => openWebPage(PRIVACY_URL)} style={styles.privacy}>
        <Text style={styles.privacyText}>Aviso de privacidad</Text>
      </Pressable>
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { paddingHorizontal: space.xl, gap: 24 },
  brand: { fontSize: 44, fontWeight: '800', color: colors.primaryText, letterSpacing: -1 },
  tagline: { fontSize: 15, fontWeight: '600', fontStyle: 'italic', color: colors.primaryText, marginTop: -4 },
  input: {
    minHeight: 50, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: space.md,
    fontSize: 17, color: colors.ink, backgroundColor: colors.surface,
  },
  error: { fontSize: 15, color: colors.danger, lineHeight: 21 },
  demo: { alignSelf: 'center', paddingVertical: space.md, paddingHorizontal: space.lg },
  privacy: { alignSelf: 'center', paddingVertical: space.sm, paddingHorizontal: space.lg },
  privacyText: { fontSize: 14, color: colors.muted, textDecorationLine: 'underline' },
  demoText: { fontSize: 15, fontWeight: '600', color: colors.primaryText },
}));
