// Lista de recordatorios, separados en próximos y pasados.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { EmptyState, IconButton, Page, ScreenHeader, SectionLabel } from '../../../../components/ui';
import { formatReminder } from '../../../../lib/format';
import { useI18n } from '../../../../lib/i18n';
import { useNotes } from '../../../../lib/notes-store';
import { cancelReminder } from '../../../../lib/reminders';
import { categoryIcon, noteColors, radius } from '../../../../lib/theme';
import type { Note } from '../../../../lib/types';

export default function RemindersScreen() {
  const { t, lang } = useI18n();
  const { activeNotes, updateNote } = useNotes();

  const sections = useMemo(() => {
    const now = Date.now();
    const withReminder = activeNotes.filter((n) => n.reminderAt !== null);
    const upcoming = withReminder.filter((n) => (n.reminderAt ?? 0) >= now).sort((a, b) => (a.reminderAt ?? 0) - (b.reminderAt ?? 0));
    const past = withReminder.filter((n) => (n.reminderAt ?? 0) < now).sort((a, b) => (b.reminderAt ?? 0) - (a.reminderAt ?? 0));
    return [
      { key: 'upcoming', title: t('reminders.upcoming'), data: upcoming },
      { key: 'past', title: t('reminders.past'), data: past },
    ].filter((s) => s.data.length > 0);
  }, [activeNotes, t]);

  const clear = async (note: Note) => {
    await cancelReminder(note.reminderId);
    updateNote(note.id, { reminderAt: null, reminderId: null });
  };

  const upcomingCount = sections.find((s) => s.key === 'upcoming')?.data.length ?? 0;

  return (
    <Page>
      <ScreenHeader large menu title={t('reminders.title')} subtitle={upcomingCount ? `${upcomingCount} · ${t('reminders.upcoming')}` : undefined} />
      <SectionList
        sections={sections}
        keyExtractor={(n) => n.id}
        contentContainerStyle={styles.list}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<EmptyState icon="notifications-off-outline" title={t('reminders.emptyTitle')} body={t('reminders.emptyBody')} />}
        renderSectionHeader={({ section }) => (
          <SectionLabel icon={section.key === 'upcoming' ? 'alarm-outline' : 'checkmark-done-outline'}>{section.title}</SectionLabel>
        )}
        renderItem={({ item, section }) => (
          <Pressable
            onPress={() => router.push(`/notes/note/${item.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${item.title || t('common.untitled')}, ${formatReminder(item.reminderAt ?? 0, lang)}`}
            style={({ pressed }) => [styles.card, { backgroundColor: noteColors[item.color] }, section.key === 'past' && styles.past, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.icon}>
              <Ionicons name={categoryIcon(item.category)} size={18} color="#111" />
            </View>
            <View style={styles.text}>
              <Text style={styles.title} numberOfLines={1}>
                {item.title || t('common.untitled')}
              </Text>
              <View style={styles.whenRow}>
                <Ionicons name="time-outline" size={13} color="rgba(17,17,17,0.65)" />
                <Text style={styles.when}>{formatReminder(item.reminderAt ?? 0, lang)}</Text>
              </View>
            </View>
            <IconButton icon="close" label={t('reminders.clear')} onPress={() => clear(item)} color="#111" size={36} />
          </Pressable>
        )}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.lg, padding: 12, marginBottom: 10 },
  past: { opacity: 0.6 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  title: { fontSize: 15, fontWeight: '700', color: '#111' },
  whenRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  when: { fontSize: 12, fontWeight: '600', color: 'rgba(17,17,17,0.65)' },
});
