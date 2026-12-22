import Constants from 'expo-constants';
import { openBrowserAsync } from 'expo-web-browser';

/** Public pages served by GitHub Pages from `docs/` (also given to App Store Connect). */
export const SUPPORT_URL = 'https://short03.github.io/Cobro-app/';
export const PRIVACY_URL = 'https://short03.github.io/Cobro-app/privacidad.html';

export const APP_VERSION = Constants.expoConfig?.version ?? '';

/**
 * Opens the page inside the app (Safari view): Apple asks for the privacy policy and a way to
 * contact the developer to be easy to reach from the app (guidelines 5.1.1(i) and 1.5).
 */
export function openWebPage(url: string) {
  return openBrowserAsync(url);
}
