import * as SecureStore from 'expo-secure-store';

/**
 * The refresh token lives in the iOS Keychain (Android Keystore), encrypted by the OS and
 * excluded from backups. Never in AsyncStorage, which is a plain file.
 */
const KEY = 'hilo.refreshToken';

export const tokenStorage = {
  get: () => SecureStore.getItemAsync(KEY),
  set: (token: string) => SecureStore.setItemAsync(KEY, token),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
