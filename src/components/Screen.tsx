import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, space } from '@/theme';

/**
 * Scrollable screen for tab roots (no native header): pads below the status bar.
 * Screens with a native header use contentInsetAdjustmentBehavior instead (SDK 58 headers
 * are transparent on iOS 26 and content would otherwise slide under them).
 */
export function Screen({ children, withHeader = false }: { children: ReactNode; withHeader?: boolean }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  return (
    <ScrollView
      style={styles.scroll}
      contentInsetAdjustmentBehavior={withHeader ? 'automatic' : 'never'}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={[
        styles.content,
        { paddingTop: withHeader ? space.lg : insets.top + space.lg, paddingBottom: insets.bottom + 96 },
      ]}>
      {children}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  scroll: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: space.xl, gap: 22 },
}));
