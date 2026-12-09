// Historial de versiones de una nota, con opción de restaurar.
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, EmptyState, Page, PrimaryButton, ScreenHeader } from '../../../../../components/ui';
import { formatDateTime } from '../../../../../lib/format';
import { useI18n } from '../../../../../lib/i18n';
import { useNotes } from '../../../../../lib/notes-store';
import { previewLines } from '../../../../../lib/preview';
import { useColors, useThemedStyles, type Palette } from '../../../../../lib/theme-context';

export default function HistoryScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getNote, restoreVersion } = useNotes();
  const note = getNote(id);

  if (!note) {
    return (
      <Page edges={['top', 'bottom']}>
        <ScreenHeader title={t('history.title')} back />
        <EmptyState icon="alert-circle-outline" title={t('history.gone')} />
      </Page>
    );
  }

  const confirmRestore = (versionId: string, savedAt: number) => {
    Alert.alert(t('history.restoreTitle'), t('history.restoreBody', { date: formatDateTime(savedAt) }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.restore'),
        onPress: () => {
          restoreVersion(id, versionId);
          router.back();
        },
      },
    ]);
  };

  return (
    <Page edges={['top', 'bottom']}>
      <ScreenHeader title={t('history.title')} subtitle={note.title || t('common.untitled')} back />
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        <Card style={styles.current}>
          <View style={styles.labelRow}>
            <Ionicons name="radio-button-on" size={14} color={colors.success} />
            <Text style={styles.label}>{t('history.current', { date: formatDateTime(note.updatedAt) })}</Text>
          </View>
          <Text style={styles.itemTitle}>{note.title || t('common.untitled')}</Text>
          <Text style={styles.preview} numberOfLines={4}>
            {previewLines(note.body, note.checklist, 4).join('\n') || ' '}
          </Text>
        </Card>

        {note.versions.length === 0 ? (
          <EmptyState icon="git-branch-outline" title={t('history.title')} body={t('history.none')} />
        ) : (
          note.versions.map((v) => (
            <View key={v.id} style={styles.timelineRow}>
              <View style={styles.rail}>
                <View style={styles.railDot} />
                <View style={styles.railLine} />
              </View>
              <Card style={styles.version}>
                <View style={styles.labelRow}>
                  <Ionicons name="time-outline" size={14} color={colors.muted} />
                  <Text style={styles.label}>{formatDateTime(v.savedAt)}</Text>
                </View>
                <Text style={styles.itemTitle}>{v.title || t('common.untitled')}</Text>
                <Text style={styles.preview} numberOfLines={3}>
                  {previewLines(v.body, v.checklist, 3).join('\n') || ' '}
                </Text>
                <PrimaryButton label={t('common.restore')} icon="arrow-undo-outline" onPress={() => confirmRestore(v.id, v.savedAt)} style={styles.restore} />
              </Card>
            </View>
          ))
        )}
      </ScrollView>
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    list: { paddingVertical: 8, paddingBottom: 40, gap: 12 },
    current: { borderColor: colors.success, borderWidth: 1.5 },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
    label: { fontSize: 12, fontWeight: '600', color: colors.muted },
    itemTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 4 },
    preview: { fontSize: 14, lineHeight: 20, color: colors.text },
    timelineRow: { flexDirection: 'row', gap: 10 },
    rail: { width: 14, alignItems: 'center', paddingTop: 20 },
    railDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.muted },
    railLine: { flex: 1, width: 2, backgroundColor: colors.border, marginTop: 4 },
    version: { flex: 1 },
    restore: { height: 40, marginTop: 12, alignSelf: 'flex-start' },
  });
