// Pantalla principal: lista de notas con búsqueda, filtros, categorías y calendario.
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoryChips } from '../../../../components/CategoryChips';
import { FilterSheet } from '../../../../components/FilterSheet';
import { MonthGrid } from '../../../../components/MonthGrid';
import { NoteCard } from '../../../../components/NoteCard';
import { TemplateSheet } from '../../../../components/TemplateSheet';
import { EmptyState, IconButton, ScreenHeader } from '../../../../components/ui';
import { WeekStrip } from '../../../../components/WeekStrip';
import { dayKey, fullDate, greetingKey, monthLabel, sameDay } from '../../../../lib/format';
import { useI18n } from '../../../../lib/i18n';
import { useNotes } from '../../../../lib/notes-store';
import { useResponsive, type Responsive } from '../../../../lib/responsive';
import { DEFAULT_FILTERS, activeFilterCount, searchNotes, type SearchFilters } from '../../../../lib/search';
import { templates, type NoteTemplate } from '../../../../lib/templates';
import { categories, radius } from '../../../../lib/theme';
import { useColors, type Palette } from '../../../../lib/theme-context';
import type { CategoryId } from '../../../../lib/types';

export default function HomeScreen() {
  const colors = useColors();
  const r = useResponsive();
  const styles = useMemo(() => makeStyles(colors, r), [colors, r]);
  const { t, lang } = useI18n();
  const { ready, activeNotes, updateNote, trashNote, createNote } = useNotes();
  const params = useLocalSearchParams<{ category?: string }>();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);

  const visible = useMemo(
    () => searchNotes({ notes: activeNotes, query, category, day: selectedDay, filters }),
    [activeNotes, category, selectedDay, query, filters],
  );
  const filterCount = activeFilterCount(filters);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: activeNotes.length };
    activeNotes.forEach((n) => (c[n.category] = (c[n.category] ?? 0) + 1));
    return c;
  }, [activeNotes]);

  // Días con un recordatorio activo, marcados con puntos en el calendario.
  const reminderDays = useMemo(() => {
    const keys = new Set<string>();
    activeNotes.forEach((n) => n.reminderAt && keys.add(dayKey(new Date(n.reminderAt))));
    return keys;
  }, [activeNotes]);

  // Los enlaces de categoría del menú llegan como ?category=…; "Todas las notas" llega sin él.
  useEffect(() => {
    const c = params.category;
    setCategory(c && categories.some((x) => x.id === c) ? (c as CategoryId) : 'all');
  }, [params.category]);

  const pickDay = (d: Date) => setSelectedDay((prev) => (prev && sameDay(prev, d) ? null : d));

  const onLongPress = (id: string, pinned: boolean, title: string) => {
    Alert.alert(title || t('common.untitled'), undefined, [
      { text: pinned ? t('home.unpin') : t('home.pin'), onPress: () => updateNote(id, { pinned: !pinned }) },
      { text: t('home.moveToTrash'), style: 'destructive', onPress: () => trashNote(id) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const onPickTemplate = (tpl: NoteTemplate) => {
    setTemplateOpen(false);
    const id = createNote(tpl.build(new Date(), lang, t));
    router.push(`/notes/note/${id}`);
  };

  const today = new Date();
  const notesLabel = activeNotes.length === 1 ? t('common.note') : t('common.notes', { n: activeNotes.length });

  const header = (
    <View>
      <ScreenHeader
        large
        menu
        title={t(greetingKey(today))}
        subtitle={`${fullDate(today, lang)} · ${notesLabel}`}
        right={
          <IconButton
            icon={expanded ? 'calendar' : 'calendar-outline'}
            label={expanded ? t('home.showWeek') : t('home.showMonth')}
            onPress={() => setExpanded((v) => !v)}
          />
        }
      />

      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('home.search')}
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            returnKeyType="search"
            accessibilityLabel={t('home.search')}
          />
          {query ? <IconButton icon="close-circle" variant="plain" size={28} label={t('common.clear')} onPress={() => setQuery('')} color={colors.muted} /> : null}
        </View>
        <IconButton
          icon="options-outline"
          label={filterCount ? t('home.filtersActive', { n: filterCount }) : t('home.filters')}
          onPress={() => setSheetOpen(true)}
          variant={filterCount ? 'accent' : 'subtle'}
          size={46}
          badge={filterCount || undefined}
        />
      </View>

      <Pressable onPress={() => setExpanded((v) => !v)} style={styles.monthRow} accessibilityRole="button">
        <Text style={styles.month}>{monthLabel(selectedDay ?? today, lang)}</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
      </Pressable>

      {expanded ? (
        <View style={styles.monthGrid}>
          <MonthGrid selected={selectedDay ?? today} onSelect={pickDay} marked={reminderDays} />
        </View>
      ) : (
        <WeekStrip selected={selectedDay ?? today} onSelect={pickDay} marked={reminderDays} />
      )}

      <CategoryChips value={category} onChange={setCategory} counts={counts} />
      <View style={{ height: 12 }} />
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={ready ? visible : []}
        keyExtractor={(n) => n.id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        ListEmptyComponent={
          ready ? (
            selectedDay ? (
              <EmptyState icon="calendar-clear-outline" title={t('home.emptyDayTitle')} body={t('home.emptyDayBody')} />
            ) : (
              <EmptyState icon="document-text-outline" title={t('home.emptyTitle')} body={t('home.emptyBody')} />
            )
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={styles.cell}>
            <NoteCard
              note={item}
              onPress={() => router.push(`/notes/note/${item.id}`)}
              onLongPress={() => onLongPress(item.id, item.pinned, item.title)}
            />
          </View>
        )}
      />

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.95 }] }]}
        onPress={() => setTemplateOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('home.newNote')}
      >
        <Ionicons name="add" size={30} color={colors.onAccent} />
      </Pressable>

      <FilterSheet visible={sheetOpen} filters={filters} onChange={setFilters} onClose={() => setSheetOpen(false)} />
      <TemplateSheet visible={templateOpen} templates={templates} onPick={onPickTemplate} onClose={() => setTemplateOpen(false)} />
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette, r: Responsive) =>
  StyleSheet.create({
    safe: { flex: 1, width: '100%', maxWidth: r.contentWidth, alignSelf: 'center', backgroundColor: colors.background },
    list: { paddingHorizontal: r.gutter, paddingBottom: 120 },
    searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
    search: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      height: 46,
      paddingHorizontal: 14,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: 0 },
    monthRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18, alignSelf: 'flex-start' },
    month: { fontSize: 15, fontWeight: '700', color: colors.text },
    monthGrid: { marginVertical: 10 },
    column: { gap: r.scale(12) },
    cell: { flex: 1, marginBottom: r.scale(12) },
    fab: {
      position: 'absolute',
      right: r.gutter,
      bottom: 24,
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.22,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 8,
    },
  });
