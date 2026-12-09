// Contenido del menú lateral.
import { Ionicons } from '@expo/vector-icons';
import { DrawerContentScrollView, type DrawerContentComponentProps } from 'expo-router/drawer';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n, type StringKey } from '../lib/i18n';
import { useMeetings } from '../lib/meetings-store';
import { useNotes } from '../lib/notes-store';
import { categories, noteColors, radius, type IconName } from '../lib/theme';
import { useColors, useThemePref, useThemedStyles, type Palette } from '../lib/theme-context';
import type { NoteColor } from '../lib/types';

// Cada categoría tiene un color de nota para que su punto coincida con las tarjetas que suele tener.
const CATEGORY_TINT: Record<string, NoteColor> = { general: 'blue', shopping: 'purple', lecture: 'pink', grocery: 'yellow' };

type Row = { key: string; icon: IconName; label: StringKey; path: string; count?: number; active: boolean };

/** Menú lateral: biblioteca, herramientas de IA, categorías y ajustes de la app. */
export function DrawerContent(props: DrawerContentComponentProps) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { pref, cyclePref } = useThemePref();
  const { activeNotes, trashedNotes } = useNotes();
  const { meetings } = useMeetings();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ category?: string }>();

  const go = (path: string, query?: Record<string, string>) => {
    props.navigation.closeDrawer();
    router.navigate({ pathname: path, params: query } as never);
  };

  const onNotes = pathname === '/notes' || pathname === '/';
  const remindersCount = activeNotes.filter((n) => n.reminderAt && n.reminderAt > Date.now()).length;

  const library: Row[] = [
    { key: 'all', icon: 'documents-outline', label: 'drawer.allNotes', path: '/notes', count: activeNotes.length, active: onNotes && !params.category },
    { key: 'reminders', icon: 'notifications-outline', label: 'drawer.reminders', path: '/reminders', count: remindersCount, active: pathname.startsWith('/reminders') },
  ];
  const tools: Row[] = [
    { key: 'ai', icon: 'sparkles-outline', label: 'drawer.aiMode', path: '/ai', count: meetings.length, active: pathname === '/ai' || /^\/ai\/(?!math|study|podcast)/.test(pathname) },
    { key: 'study', icon: 'school-outline', label: 'study.title', path: '/ai/study', active: pathname.startsWith('/ai/study') },
    { key: 'podcast', icon: 'headset-outline', label: 'podcast.title', path: '/ai/podcast', active: pathname.startsWith('/ai/podcast') },
    { key: 'math', icon: 'calculator-outline', label: 'drawer.math', path: '/ai/math', active: pathname === '/ai/math' },
  ];
  const app: Row[] = [
    { key: 'trash', icon: 'trash-outline', label: 'drawer.trash', path: '/trash', count: trashedNotes.length, active: pathname === '/trash' },
    { key: 'settings', icon: 'settings-outline', label: 'drawer.settings', path: '/settings', active: pathname === '/settings' },
  ];

  const renderRow = (row: Row) => (
    <Pressable
      key={row.key}
      onPress={() => go(row.path)}
      accessibilityRole="button"
      accessibilityState={{ selected: row.active }}
      style={({ pressed }) => [styles.row, row.active && styles.rowActive, pressed && styles.rowPressed]}
    >
      <Ionicons name={row.icon} size={20} color={row.active ? colors.onAccent : colors.text} />
      <Text style={[styles.rowLabel, row.active && styles.rowLabelActive]}>{t(row.label)}</Text>
      {row.count ? <Text style={[styles.count, row.active && styles.countActive]}>{row.count}</Text> : null}
    </Pressable>
  );

  const themeIcon: IconName = pref === 'system' ? 'phone-portrait-outline' : pref === 'light' ? 'sunny-outline' : 'moon-outline';
  const themeLabel = t(pref === 'system' ? 'settings.themeAuto' : pref === 'light' ? 'settings.themeLight' : 'settings.themeDark');

  return (
    <View style={styles.root}>
      <DrawerContentScrollView {...props} contentContainerStyle={[styles.container, { paddingTop: insets.top + 12 }]}>
        <View style={styles.brand}>
          <Image source={require('../../assets/logo/mark.png')} style={styles.brandMark} />
          <View>
            <Text style={styles.brandText}>NotePlaid</Text>
            <Text style={styles.brandSub}>
              {activeNotes.length === 1 ? t('common.note') : t('common.notes', { n: activeNotes.length })}
            </Text>
          </View>
        </View>

        <Text style={styles.section}>{t('drawer.library')}</Text>
        {library.map(renderRow)}

        <Text style={styles.section}>{t('drawer.tools')}</Text>
        {tools.map(renderRow)}

        <Text style={styles.section}>{t('drawer.categories')}</Text>
        {categories.map((c) => {
          const active = onNotes && params.category === c.id;
          const count = activeNotes.filter((n) => n.category === c.id).length;
          return (
            <Pressable
              key={c.id}
              onPress={() => go('/notes', { category: c.id })}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.row, active && styles.rowActive, pressed && styles.rowPressed]}
            >
              <View style={[styles.dot, { backgroundColor: noteColors[CATEGORY_TINT[c.id]] }]}>
                <Ionicons name={c.icon} size={13} color="#111" />
              </View>
              <Text style={[styles.rowLabel, active && styles.rowLabelActive]}>{t(`category.${c.id}` as StringKey)}</Text>
              {count ? <Text style={[styles.count, active && styles.countActive]}>{count}</Text> : null}
            </Pressable>
          );
        })}

        <Text style={styles.section}>{t('drawer.app')}</Text>
        {app.map(renderRow)}
      </DrawerContentScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable onPress={cyclePref} accessibilityRole="button" accessibilityLabel={`${t('drawer.theme')}: ${themeLabel}`} style={styles.themeBtn}>
          <Ionicons name={themeIcon} size={18} color={colors.text} />
          <Text style={styles.themeText}>
            {t('drawer.theme')} · {themeLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.surface },
    container: { paddingHorizontal: 12, paddingBottom: 16 },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingBottom: 16 },
    brandMark: { width: 44, height: 44, borderRadius: 12 },
    brandText: { fontSize: 22, fontWeight: '700', color: colors.text, letterSpacing: -0.3 },
    brandSub: { fontSize: 13, color: colors.muted, marginTop: 1 },
    section: {
      paddingHorizontal: 10,
      marginTop: 18,
      marginBottom: 6,
      fontSize: 11,
      fontWeight: '600',
      color: colors.muted,
      textTransform: 'uppercase',
      letterSpacing: 0.7,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      height: 46,
      paddingHorizontal: 12,
      borderRadius: radius.md,
    },
    rowActive: { backgroundColor: colors.accent },
    rowPressed: { backgroundColor: colors.subtle },
    rowLabel: { flex: 1, fontSize: 15, fontWeight: '500', color: colors.text },
    rowLabelActive: { color: colors.onAccent, fontWeight: '600' },
    count: {
      minWidth: 24,
      textAlign: 'center',
      fontSize: 12,
      fontWeight: '600',
      color: colors.muted,
      backgroundColor: colors.subtle,
      borderRadius: 10,
      paddingHorizontal: 6,
      paddingVertical: 2,
      overflow: 'hidden',
    },
    countActive: { color: colors.accent, backgroundColor: colors.onAccent },
    dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    footer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingHorizontal: 20, paddingTop: 12 },
    themeBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 40 },
    themeText: { fontSize: 14, color: colors.text },
  });
