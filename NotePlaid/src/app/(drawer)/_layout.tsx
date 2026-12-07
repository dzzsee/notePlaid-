import { Drawer } from 'expo-router/drawer';
import { useWindowDimensions } from 'react-native';
import { DrawerContent } from '../../components/DrawerContent';
import { useColors } from '../../lib/theme-context';

export default function DrawerLayout() {
  const colors = useColors();
  const { width } = useWindowDimensions();
  return (
    <Drawer
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        swipeEdgeWidth: 32,
        // 82% of the screen on phones, capped so tablets don't get a huge panel.
        drawerStyle: { backgroundColor: colors.surface, width: Math.min(width * 0.82, 340) },
        overlayColor: 'rgba(0,0,0,0.4)',
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Drawer.Screen name="(tabs)" />
      <Drawer.Screen name="trash" />
      <Drawer.Screen name="settings" />
    </Drawer>
  );
}
