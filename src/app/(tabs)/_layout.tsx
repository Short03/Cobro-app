import { NativeTabs } from 'expo-router/native-tabs';

import { useStore } from '@/data/store';
import { useColors } from '@/theme';

/**
 * Native iOS tab bar (Liquid Glass on iOS 26). Every tab route must be declared here (SDK 58).
 * Clientas is `index`, so the app opens on it. Five tabs max (a sixth hides under "More"),
 * so Ajustes opens from the gear on Inicio.
 */
export default function TabsLayout() {
  const colors = useColors();
  const { features } = useStore();
  return (
    <NativeTabs tintColor={colors.primaryText}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Clientas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="group" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="agenda">
        <NativeTabs.Trigger.Label>Agenda</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'book.closed', selected: 'book.closed.fill' }} md="menu_book" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="inicio">
        <NativeTabs.Trigger.Label>Inicio</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ventas">
        <NativeTabs.Trigger.Label>Ventas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'tag', selected: 'tag.fill' }} md="sell" />
      </NativeTabs.Trigger>
      {/* Purchases and profit are a later upgrade: hidden in the paid version, shown in the demo. */}
      <NativeTabs.Trigger name="compras" hidden={!features.purchases}>
        <NativeTabs.Trigger.Label>Compras</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'bag', selected: 'bag.fill' }} md="shopping_bag" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
