// Pantalla de ajustes: idioma, apariencia e información de la app.
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Page, ScreenHeader, SectionLabel } from '../../components/ui';
import { useI18n, type LangPref, type StringKey } from '../../lib/i18n';
import { radius, type IconName } from '../../lib/theme';
import { useColors, useThemePref, useThemedStyles, type Palette, type ThemePref } from '../../lib/theme-context';

const THEMES: { id: ThemePref; label: StringKey; icon: IconName }[] = [
  { id: 'system', label: 'settings.themeAuto', icon: 'phone-portrait-outline' },
  { id: 'light', label: 'settings.themeLight', icon: 'sunny-outline' },
  { id: 'dark', label: 'settings.themeDark', icon: 'moon-outline' },
];

// Los nombres de idioma se muestran en su propio idioma para que cualquiera encuentre el suyo.
const LANGS: { id: LangPref; label: string | null; icon: IconName }[] = [
  { id: 'system', label: null, icon: 'globe-outline' },
  { id: 'es', label: 'Español', icon: 'language-outline' },
  { id: 'en', label: 'English', icon: 'language-outline' },
];

export default function SettingsScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t, pref: langPref, setPref: setLang } = useI18n();
  const { pref, setPref } = useThemePref();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Page>
      <ScreenHeader large menu title={t('settings.title')} />
      <ScrollView contentContainerStyle={styles.pad} showsVerticalScrollIndicator={false}>
        <SectionLabel icon="color-palette-outline">{t('settings.appearance')}</SectionLabel>
        <View style={styles.segment}>
          {THEMES.map((o) => {
            const on = pref === o.id;
            return (
              <Pressable key={o.id} onPress={() => setPref(o.id)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.segItem, on && styles.segOn]}>
                <Ionicons name={o.icon} size={20} color={on ? colors.onAccent : colors.text} />
                <Text style={[styles.segText, on && styles.segTextOn]}>{t(o.label)}</Text>
              </Pressable>
            );
          })}
        </View>

        <SectionLabel icon="language-outline">{t('settings.language')}</SectionLabel>
        <View style={styles.group}>
          {LANGS.map((o, i) => {
            const on = langPref === o.id;
            return (
              <View key={o.id}>
                {i > 0 ? <View style={styles.divider} /> : null}
                <Pressable onPress={() => setLang(o.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={styles.row}>
                  <Ionicons name={o.icon} size={20} color={colors.text} />
                  <Text style={styles.rowLabel}>{o.label ?? t('settings.langAuto')}</Text>
                  {on ? <Ionicons name="checkmark-circle" size={22} color={colors.success} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>

        <SectionLabel icon="information-circle-outline">{t('settings.about')}</SectionLabel>
        <View style={styles.group}>
          <View style={styles.row}>
            <Image source={require('../../../assets/logo/mark.png')} style={styles.logo} />
            <Text style={styles.rowLabel}>NotePlaid</Text>
            <Text style={styles.rowValue}>
              {t('settings.version')} {version}
            </Text>
          </View>
        </View>
        <Text style={styles.footnote}>{t('settings.footnote')}</Text>
      </ScrollView>
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    pad: { paddingBottom: 40 },
    segment: { flexDirection: 'row', gap: 8 },
    segItem: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
      paddingVertical: 14,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    segOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    segText: { fontSize: 13, fontWeight: '600', color: colors.text },
    segTextOn: { color: colors.onAccent },
    group: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 54 },
    rowLabel: { flex: 1, fontSize: 16, color: colors.text },
    rowValue: { fontSize: 14, color: colors.muted },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 32 },
    logo: { width: 28, height: 28, borderRadius: 8 },
    footnote: { fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 12, paddingHorizontal: 4 },
  });
