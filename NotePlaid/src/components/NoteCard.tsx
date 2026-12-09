// Tarjeta de una nota en la lista.
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { shortDate } from '../lib/format';
import { useI18n, type StringKey } from '../lib/i18n';
import { checklistProgress, previewLines } from '../lib/preview';
import { categoryIcon, noteColors, radius } from '../lib/theme';
import type { Note } from '../lib/types';

// Las tarjetas siempre son pastel, así que su tinta es oscura en ambos temas.
const INK = '#111111';
const INK_SOFT = 'rgba(17,17,17,0.62)';

type Props = {
  note: Note;
  onPress: () => void;
  onLongPress?: () => void;
};

export function NoteCard({ note, onPress, onLongPress }: Props) {
  const { t, lang } = useI18n();
  const lines = previewLines(note.body, note.checklist, 7);
  const progress = checklistProgress(note.checklist);
  const title = note.title || t('common.untitled');
  const a11y = [title, note.pinned ? t('home.pinned') : '', note.reminderAt ? t('home.hasReminder') : ''].filter(Boolean).join(', ');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [styles.card, { backgroundColor: noteColors[note.color] }, pressed && styles.pressed]}
    >
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {note.pinned ? <Ionicons name="pin" size={15} color={INK} /> : null}
      </View>

      {lines.length && lines.join('').trim() ? (
        <Text style={styles.body} numberOfLines={7}>
          {lines.join('\n')}
        </Text>
      ) : null}

      {progress ? (
        <View style={styles.progressRow}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }]} />
          </View>
          <Text style={styles.meta}>
            {progress.done}/{progress.total}
          </Text>
        </View>
      ) : null}

      <View style={styles.footer}>
        <Ionicons name={categoryIcon(note.category)} size={13} color={INK_SOFT} />
        <Text style={styles.meta} numberOfLines={1}>
          {t(`category.${note.category}` as StringKey)}
        </Text>
        <View style={{ flex: 1 }} />
        {note.attachments.length ? <Ionicons name="image" size={13} color={INK_SOFT} /> : null}
        {note.reminderAt ? <Ionicons name="notifications" size={13} color={INK_SOFT} /> : null}
        <Text style={styles.meta}>{shortDate(note.updatedAt, lang)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: 14, minHeight: 140, gap: 8 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: INK, letterSpacing: -0.2 },
  body: { fontSize: 13, lineHeight: 18, color: INK, opacity: 0.85 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.1)', overflow: 'hidden' },
  fill: { height: 5, backgroundColor: INK },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 'auto' },
  meta: { fontSize: 11, fontWeight: '600', color: INK_SOFT },
});
