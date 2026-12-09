// Hoja inferior con los filtros y el orden de la lista de notas.
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n, type StringKey } from '../lib/i18n';
import { DEFAULT_FILTERS, type KindFilter, type RangeFilter, type SearchFilters, type SortOrder } from '../lib/search';
import { noteColors, radius, type IconName } from '../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../lib/theme-context';
import type { NoteColor } from '../lib/types';
import { Chip, SectionLabel } from './ui';

type Props = {
  visible: boolean;
  filters: SearchFilters;
  onChange: (f: SearchFilters) => void;
  onClose: () => void;
};

const COLOR_IDS = Object.keys(noteColors) as NoteColor[];

const kindOptions: { id: KindFilter; label: StringKey; icon: IconName }[] = [
  { id: 'any', label: 'filter.typeAll', icon: 'apps-outline' },
  { id: 'text', label: 'filter.typeText', icon: 'text-outline' },
  { id: 'checklist', label: 'filter.typeChecklist', icon: 'checkbox-outline' },
];
const rangeOptions: { id: RangeFilter; label: StringKey }[] = [
  { id: 'any', label: 'filter.anyTime' },
  { id: '7d', label: 'filter.last7' },
  { id: '30d', label: 'filter.last30' },
  { id: 'month', label: 'filter.thisMonth' },
];
const sortOptions: { id: SortOrder; label: StringKey; icon: IconName }[] = [
  { id: 'recent', label: 'filter.recent', icon: 'time-outline' },
  { id: 'oldest', label: 'filter.oldest', icon: 'hourglass-outline' },
  { id: 'title', label: 'filter.titleAZ', icon: 'text-outline' },
];

export function FilterSheet({ visible, filters, onChange, onClose }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const set = (patch: Partial<SearchFilters>) => onChange({ ...filters, ...patch });
  const toggleColor = (c: NoteColor) =>
    set({ colors: filters.colors.includes(c) ? filters.colors.filter((x) => x !== c) : [...filters.colors, c] });

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.done')} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Pressable onPress={() => onChange(DEFAULT_FILTERS)} accessibilityRole="button" hitSlop={10}>
            <Text style={styles.link}>{t('common.reset')}</Text>
          </Pressable>
          <Text style={styles.heading}>{t('filter.title')}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={10}>
            <Text style={[styles.link, styles.linkStrong]}>{t('common.done')}</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <SectionLabel icon="color-palette-outline">{t('filter.color')}</SectionLabel>
          <View style={styles.row}>
            {COLOR_IDS.map((c) => {
              const on = filters.colors.includes(c);
              return (
                <Pressable
                  key={c}
                  onPress={() => toggleColor(c)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={c}
                  style={[styles.swatch, { backgroundColor: noteColors[c] }, on && styles.swatchOn]}
                >
                  {on ? <Ionicons name="checkmark" size={18} color="#111" /> : null}
                </Pressable>
              );
            })}
          </View>

          <SectionLabel icon="layers-outline">{t('filter.type')}</SectionLabel>
          <View style={styles.row}>
            {kindOptions.map((o) => (
              <Chip key={o.id} label={t(o.label)} icon={o.icon} active={filters.kind === o.id} onPress={() => set({ kind: o.id })} />
            ))}
          </View>

          <SectionLabel icon="calendar-outline">{t('filter.date')}</SectionLabel>
          <View style={styles.row}>
            {rangeOptions.map((o) => (
              <Chip key={o.id} label={t(o.label)} active={filters.range === o.id} onPress={() => set({ range: o.id })} />
            ))}
          </View>

          <SectionLabel icon="swap-vertical-outline">{t('filter.sort')}</SectionLabel>
          <View style={styles.row}>
            {sortOptions.map((o) => (
              <Chip key={o.id} label={t(o.label)} icon={o.icon} active={filters.sort === o.id} onPress={() => set({ sort: o.id })} />
            ))}
          </View>

          <SectionLabel icon="eye-outline">{t('filter.onlyShow')}</SectionLabel>
          <View style={styles.toggles}>
            <ToggleRow
              icon="notifications-outline"
              label={t('filter.withReminder')}
              value={filters.reminderOnly}
              onChange={(reminderOnly) => set({ reminderOnly })}
              colors={colors}
              styles={styles}
            />
            <View style={styles.divider} />
            <ToggleRow
              icon="pin-outline"
              label={t('filter.pinned')}
              value={filters.pinnedOnly}
              onChange={(pinnedOnly) => set({ pinnedOnly })}
              colors={colors}
              styles={styles}
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function ToggleRow({
  icon,
  label,
  value,
  onChange,
  colors,
  styles,
}: {
  icon: IconName;
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  colors: Palette;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={styles.toggleRow}>
      <Ionicons name={icon} size={20} color={colors.text} />
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.border }} />
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '82%' },
    handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginTop: 8 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
    heading: { fontSize: 17, fontWeight: '700', color: colors.text },
    link: { fontSize: 16, color: colors.muted },
    linkStrong: { color: colors.text, fontWeight: '600' },
    body: { paddingHorizontal: 20, paddingBottom: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
    swatch: {
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    swatchOn: { borderWidth: 2.5, borderColor: colors.text },
    toggles: { backgroundColor: colors.background, borderRadius: radius.md, paddingHorizontal: 14 },
    toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 52 },
    toggleLabel: { flex: 1, fontSize: 15, color: colors.text },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  });
