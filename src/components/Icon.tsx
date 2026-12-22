import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { useColors } from '@/theme';

/**
 * One name per icon used in the app, mapped to SF Symbols (iOS) and Material Symbols
 * (Android/web). expo-symbols ships in Expo Go, unlike most icon libraries.
 */
const ICONS = {
  add: { ios: 'plus', android: 'add' },
  remove: { ios: 'minus', android: 'remove' },
  message: { ios: 'message.fill', android: 'chat_bubble' },
  close: { ios: 'xmark', android: 'close' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  alert: { ios: 'exclamationmark.circle.fill', android: 'error' },
  check: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  search: { ios: 'magnifyingglass', android: 'search' },
  trash: { ios: 'trash', android: 'delete' },
  reset: { ios: 'arrow.counterclockwise', android: 'restart_alt' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' },
  home: { ios: 'house.fill', android: 'home' },
  people: { ios: 'person.2.fill', android: 'group' },
  tag: { ios: 'tag.fill', android: 'sell' },
  settings: { ios: 'gearshape.fill', android: 'settings' },
  bag: { ios: 'bag.fill', android: 'shopping_bag' },
  agenda: { ios: 'book.closed.fill', android: 'menu_book' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more' },
  chevronUp: { ios: 'chevron.up', android: 'expand_less' },
  box: { ios: 'shippingbox.fill', android: 'inventory_2' },
  note: { ios: 'note.text', android: 'sticky_note_2' },
  help: { ios: 'questionmark.circle', android: 'help' },
  privacy: { ios: 'hand.raised', android: 'privacy_tip' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: ColorValue }) {
  const colors = useColors();
  const symbol = ICONS[name];
  return (
    <SymbolView
      name={{ ios: symbol.ios, android: symbol.android, web: symbol.android }}
      size={size}
      tintColor={color ?? colors.ink}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
