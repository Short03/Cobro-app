import * as SecureStore from 'expo-secure-store';

/**
 * The refresh token lives in the iOS Keychain (Android Keystore), encrypted by the OS and
 * excluded from backups. Never in AsyncStorage, which is a plain file.
 */
// Stored under the app's old placeholder name on purpose: renaming the key would log everyone out.
const KEY = 'hilo.refreshToken';

export const tokenStorage = {
  get: () => SecureStore.getItemAsync(KEY),
  set: (token: string) => SecureStore.setItemAsync(KEY, token),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
