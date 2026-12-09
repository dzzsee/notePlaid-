// Barra de pestañas inferior: Notas, IA y Recordatorios.
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useI18n } from '../../../lib/i18n';
import type { IconName } from '../../../lib/theme';
import { useColors } from '../../../lib/theme-context';

const icon =
  (on: IconName, off: IconName) =>
  ({ color, size, focused }: { color: string; size: number; focused: boolean }) => (
    <Ionicons name={focused ? on : off} size={size} color={color} />
  );

export default function TabsLayout() {
  const colors = useColors();
  const { t } = useI18n();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: Platform.OS === 'ios' ? 84 : 64,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen
        name="notes"
        options={{ title: t('tab.notes'), tabBarIcon: icon('document-text', 'document-text-outline') as never }}
      />
      <Tabs.Screen name="ai" options={{ title: t('tab.ai'), tabBarIcon: icon('sparkles', 'sparkles-outline') as never }} />
      <Tabs.Screen
        name="reminders"
        options={{ title: t('tab.reminders'), tabBarIcon: icon('notifications', 'notifications-outline') as never }}
      />
    </Tabs>
  );
}
