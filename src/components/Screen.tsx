import { useContext, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StoreContext } from '@/data/store';
import { makeStyles, space, useColors } from '@/theme';

/**
 * Scrollable screen for tab roots (no native header): pads below the status bar.
 * Screens with a native header use contentInsetAdjustmentBehavior instead (SDK 58 headers
 * are transparent on iOS 26 and content would otherwise slide under them).
 * Pull to refresh reloads from the server in server mode.
 */
export function Screen({ children, withHeader = false }: { children: ReactNode; withHeader?: boolean }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const colors = useColors();
  // Pull to refresh when the data comes from the server (e.g. she also used another phone).
  const store = useContext(StoreContext);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = () => {
    if (!store) return;
    setRefreshing(true);
    store.refresh().catch(() => undefined).finally(() => setRefreshing(false));
  };
  return (
    <ScrollView
      style={styles.scroll}
      refreshControl={store?.mode === 'server'
        ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />
        : undefined}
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
