// Papelera: notas borradas que se pueden restaurar o eliminar para siempre.
import { Ionicons } from '@expo/vector-icons';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { EmptyState, IconButton, Page, ScreenHeader } from '../../components/ui';
import { formatDateTime } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { useNotes } from '../../lib/notes-store';
import { categoryIcon, noteColors, radius } from '../../lib/theme';
import { useColors } from '../../lib/theme-context';

export default function TrashScreen() {
  const colors = useColors();
  const { t } = useI18n();
  const { trashedNotes, restoreNote, deleteForever } = useNotes();

  const confirmDelete = (id: string, title: string) => {
    Alert.alert(t('trash.deleteTitle'), t('trash.deleteBody', { title: title || t('common.untitled') }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteForever(id) },
    ]);
  };

  return (
    <Page>
      <ScreenHeader title={t('trash.title')} menu />
      <FlatList
        data={trashedNotes}
        keyExtractor={(n) => n.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="trash-outline" title={t('trash.emptyTitle')} body={t('trash.emptyBody')} />}
        renderItem={({ item }) => (
          <View style={[styles.item, { backgroundColor: noteColors[item.color] }]}>
            <View style={styles.icon}>
              <Ionicons name={categoryIcon(item.category)} size={18} color="#111" />
            </View>
            <View style={styles.text}>
              <Text style={styles.title} numberOfLines={1}>
                {item.title || t('common.untitled')}
              </Text>
              <Text style={styles.meta}>{t('trash.deleted', { date: formatDateTime(item.deletedAt ?? item.updatedAt) })}</Text>
            </View>
            <IconButton icon="arrow-undo-outline" label={t('common.restore')} onPress={() => restoreNote(item.id)} color="#111" />
            <IconButton icon="trash" label={t('common.delete')} onPress={() => confirmDelete(item.id, item.title)} color={colors.danger} />
          </View>
        )}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 8, paddingBottom: 40, gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.lg, padding: 12 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  title: { fontSize: 15, fontWeight: '700', color: '#111' },
  meta: { fontSize: 12, color: 'rgba(17,17,17,0.6)', marginTop: 2 },
});
