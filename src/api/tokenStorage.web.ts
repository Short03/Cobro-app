/**
 * Web build (development preview only): there is no Keychain in the browser, so the token goes
 * to localStorage. The real app is iOS/Android, which use tokenStorage.ts.
 */
// Stored under the app's old placeholder name on purpose: renaming the key would log everyone out.
const KEY = 'hilo.refreshToken';

export const tokenStorage = {
  get: async () => {
    try { return localStorage.getItem(KEY); } catch { return null; }
  },
  set: async (token: string) => {
    try { localStorage.setItem(KEY, token); } catch { /* private mode */ }
  },
  clear: async () => {
    try { localStorage.removeItem(KEY); } catch { /* private mode */ }
  },
};
