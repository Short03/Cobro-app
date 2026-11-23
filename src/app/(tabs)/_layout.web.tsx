import { Tabs } from 'expo-router/js-tabs';

import { Icon, type IconName } from '@/components/Icon';
import { useStore } from '@/data/store';
import { useColors } from '@/theme';

/**
 * Web fallback: NativeTabs renders as a floating pill on top of the content in the browser,
 * so the web build uses a classic bottom tab bar. iOS/Android keep the native one (_layout.tsx).
 */
const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Clientas', icon: 'people' },
  { name: 'agenda', title: 'Agenda', icon: 'agenda' },
  { name: 'inicio', title: 'Inicio', icon: 'home' },
  { name: 'ventas', title: 'Ventas', icon: 'tag' },
  { name: 'compras', title: 'Compras', icon: 'bag' },
];

export default function TabsLayout() {
  const colors = useColors();
  const { features } = useStore();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.muted,
        // Default web bar is 48px: on narrow screens the icon stacks over the label and the label gets clipped.
        tabBarStyle: { height: 64, paddingTop: 6, paddingBottom: 8, backgroundColor: colors.surface, borderTopColor: colors.border },
        // The label clips its overflow and is flex-shrunk by the icon, which cut the text; keep its full line.
        tabBarLabelStyle: { fontSize: 11, lineHeight: 15, fontWeight: '600', flexShrink: 0 },
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{
          title: tab.title,
          // Hidden in the paid version (later upgrade), shown in the demo.
          href: tab.name === 'compras' && !features.purchases ? null : undefined,
          tabBarIcon: ({ color, size }) => <Icon name={tab.icon} color={color} size={size} />,
        }} />
      ))}
    </Tabs>
  );
}
