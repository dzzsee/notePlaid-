import { Ionicons } from '@expo/vector-icons';
import { Directory, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Hourglass } from '../../../../../components/Hourglass';
import { SourcePicker } from '../../../../../components/SourcePicker';
import { Card, Chip, EmptyState, Page, PrimaryButton, ScreenHeader, SectionLabel } from '../../../../../components/ui';
import { buildSource, type SourceFile } from '../../../../../lib/files';
import { useI18n, type StringKey } from '../../../../../lib/i18n';
import { useMeetings } from '../../../../../lib/meetings-store';
import { useNotes } from '../../../../../lib/notes-store';
import { startPodcast, usePodcasts, type Length } from '../../../../../lib/podcast/podcast';
import { radius } from '../../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../../lib/theme-context';

export default function PodcastScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t, lang } = useI18n();
  const store = usePodcasts();
  const { activeNotes } = useNotes();
  const { meetings } = useMeetings();
  const [topics, setTopics] = useState('');
  const [files, setFiles] = useState<SourceFile[]>([]);
  const [length, setLength] = useState<Length>('short');

  const create = () => {
    const id = startPodcast(store, buildSource(topics, files), length, lang);
    setTopics('');
    setFiles([]);
    router.push(`/ai/podcast/${id}`);
  };

  // Notes and meetings can be added as sources, like files.
  const addExisting = (name: string, text: string) => setFiles((f) => (f.some((x) => x.name === name) ? f : [...f, { name, text }]));

  const sources = [
    ...activeNotes.slice(0, 6).map((n) => ({
      key: n.id,
      icon: 'document-text-outline' as const,
      name: n.title || t('common.untitled'),
      text: n.checklist ? n.checklist.map((i) => i.text).join('\n') : n.body,
    })),
    ...meetings.slice(0, 4).map((m) => ({ key: m.id, icon: 'mic-outline' as const, name: m.title, text: m.cleanTranscript || m.rawTranscript })),
  ].filter((s) => s.text.trim());

  const confirmDelete = (id: string, title: string) =>
    Alert.alert(t('podcast.deleteTitle'), title, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          try {
            new Directory(Paths.document, `podcasts/${id}`).delete();
          } catch {
            // No audio yet.
          }
          store.remove(id);
        },
      },
    ]);

  return (
    <Page>
      <ScreenHeader title={t('podcast.title')} back />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card style={styles.form}>
          <Text style={styles.intro}>{t('podcast.intro')}</Text>
          <SourcePicker topics={topics} onTopics={setTopics} files={files} onFiles={setFiles} placeholder={t('podcast.placeholder')} />
          {sources.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {sources.map((s) => (
                <Chip key={s.key} label={s.name.slice(0, 24)} icon={s.icon} onPress={() => addExisting(s.name, s.text)} />
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.row}>
            {(['short', 'medium', 'long'] as Length[]).map((l) => (
              <Chip key={l} label={t(`podcast.${l}` as StringKey)} active={length === l} onPress={() => setLength(l)} />
            ))}
          </View>
          <PrimaryButton label={t('podcast.create')} icon="mic" onPress={create} disabled={!topics.trim() && files.length === 0} />
        </Card>

        <SectionLabel icon="headset-outline">{t('podcast.yours')}</SectionLabel>
        {store.items.length === 0 ? <EmptyState icon="headset-outline" title={t('podcast.emptyTitle')} body={t('podcast.emptyBody')} /> : null}
        {store.items.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => router.push(`/ai/podcast/${p.id}`)}
            onLongPress={() => confirmDelete(p.id, p.title)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.8 }]}
          >
            {p.status === 'ready' ? (
              <Ionicons name="play-circle" size={34} color={colors.text} />
            ) : p.status === 'error' ? (
              <Ionicons name="alert-circle" size={30} color={colors.danger} />
            ) : (
              <Hourglass progress={p.progress} size={30} color={colors.text} />
            )}
            <Text style={styles.itemTitle} numberOfLines={2}>
              {p.title}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    pad: { paddingBottom: 48 },
    form: { gap: 10 },
    intro: { fontSize: 14, lineHeight: 20, color: colors.muted },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginBottom: 8,
    },
    itemTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
  });
