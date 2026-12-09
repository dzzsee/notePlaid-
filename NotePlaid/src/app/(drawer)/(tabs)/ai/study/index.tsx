// Crear una rutina de estudio Pomodoro a partir de tu material, y ver las ya creadas.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Hourglass, useEstimatedProgress } from '../../../../../components/Hourglass';
import { SourcePicker } from '../../../../../components/SourcePicker';
import { Card, Chip, EmptyState, Page, PrimaryButton, ScreenHeader, SectionLabel } from '../../../../../components/ui';
import { buildSource, type SourceFile } from '../../../../../lib/files';
import { useI18n } from '../../../../../lib/i18n';
import { startPodcast, usePodcasts } from '../../../../../lib/podcast/podcast';
import { useLibrarySources } from '../../../../../lib/sources';
import { createStudyPlan, useStudyPlans } from '../../../../../lib/study/study';
import { radius } from '../../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../../lib/theme-context';

export default function StudyScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t, lang } = useI18n();
  const { items, add, remove } = useStudyPlans();
  const podcasts = usePodcasts();
  const sources = useLibrarySources();
  const [topics, setTopics] = useState('');
  const [files, setFiles] = useState<SourceFile[]>([]);
  const [blocks, setBlocks] = useState(4);
  const [focus, setFocus] = useState(25);
  const [withPodcast, setWithPodcast] = useState(false);
  const [busy, setBusy] = useState(false);
  const progress = useEstimatedProgress(busy, 60000);

  const create = async () => {
    setBusy(true);
    try {
      const created = await createStudyPlan(buildSource(topics, files), blocks, focus, lang);
      // Un pódcast corto por bloque, que se genera en segundo plano mientras el estudiante estudia.
      const plan = withPodcast
        ? {
            ...created,
            blocks: created.blocks.map((b) => ({ ...b, podcastId: startPodcast(podcasts, `${b.title}\n\n${b.material}`, 'short', lang) })),
          }
        : created;
      add(plan);
      setTopics('');
      setFiles([]);
      router.push(`/ai/study/${plan.id}`);
    } catch (e) {
      Alert.alert(t('study.failed'), e instanceof Error ? e.message : t('common.tryAgain'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = (id: string, title: string) =>
    Alert.alert(t('study.deleteTitle'), title, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => remove(id) },
    ]);

  return (
    <Page>
      <ScreenHeader title={t('study.title')} back />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card style={styles.form}>
          <Text style={styles.intro}>{t('study.intro')}</Text>
          <SourcePicker topics={topics} onTopics={setTopics} files={files} onFiles={setFiles} placeholder={t('study.placeholder')} />
          {sources.length ? (
            <View style={styles.row}>
              {sources.map((s) => (
                <Chip
                  key={s.key}
                  label={s.name.slice(0, 24)}
                  icon={s.icon}
                  onPress={() => setFiles((f) => (f.some((x) => x.name === s.name) ? f : [...f, { name: s.name, text: s.text }]))}
                />
              ))}
            </View>
          ) : null}
          <Text style={styles.label}>{t('study.blocks')}</Text>
          <View style={styles.row}>
            {[2, 4, 6].map((n) => (
              <Chip key={n} label={String(n)} active={blocks === n} onPress={() => setBlocks(n)} />
            ))}
          </View>
          <Text style={styles.label}>{t('study.focus')}</Text>
          <View style={styles.row}>
            {[15, 25, 50].map((n) => (
              <Chip key={n} label={`${n} min`} icon="timer-outline" active={focus === n} onPress={() => setFocus(n)} />
            ))}
          </View>
          <View style={styles.row}>
            <Chip label={t('study.withPodcast')} icon="headset-outline" active={withPodcast} onPress={() => setWithPodcast((v) => !v)} />
          </View>
          {busy ? (
            <View style={styles.busy}>
              <Hourglass progress={progress} size={28} color={colors.text} />
              <Text style={styles.intro}>{t('study.creating')}</Text>
            </View>
          ) : (
            <PrimaryButton label={t('study.create')} icon="sparkles" onPress={create} disabled={!topics.trim() && files.length === 0} />
          )}
        </Card>

        <SectionLabel icon="library-outline">{t('study.yourPlans')}</SectionLabel>
        {items.length === 0 ? <EmptyState icon="school-outline" title={t('study.emptyTitle')} body={t('study.emptyBody')} /> : null}
        {items.map((p) => {
          const done = p.blocks.filter((b) => b.done).length;
          return (
            <Pressable
              key={p.id}
              onPress={() => router.push(`/ai/study/${p.id}`)}
              onLongPress={() => confirmDelete(p.id, p.title)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.plan, pressed && { opacity: 0.8 }]}
            >
              <Ionicons name={p.analysis ? 'ribbon' : 'school-outline'} size={24} color={p.analysis ? colors.success : colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={styles.planTitle} numberOfLines={1}>
                  {p.title}
                </Text>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${(done / p.blocks.length) * 100}%` }]} />
                </View>
              </View>
              <Text style={styles.meta}>{p.analysis ? `${p.analysis.score}%` : `${done}/${p.blocks.length}`}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    pad: { paddingBottom: 48 },
    form: { gap: 10 },
    intro: { fontSize: 14, lineHeight: 20, color: colors.muted },
    label: { fontSize: 13, fontWeight: '600', color: colors.text, marginTop: 4 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    busy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 50 },
    plan: {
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
    planTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 6 },
    track: { height: 5, borderRadius: 3, backgroundColor: colors.subtle, overflow: 'hidden' },
    fill: { height: 5, backgroundColor: colors.success },
    meta: { fontSize: 13, fontWeight: '700', color: colors.muted },
  });
