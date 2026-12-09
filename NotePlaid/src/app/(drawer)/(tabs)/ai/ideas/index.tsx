// Lista de ideas y caja para empezar una nueva, escrita o por voz.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Waveform } from '../../../../../components/ai/Waveform';
import { EmptyState, Page, PrimaryButton, ScreenHeader, SectionLabel } from '../../../../../components/ui';
import { type Idea, newIdea, useIdeas } from '../../../../../lib/ideas/ideas';
import { useDictation } from '../../../../../lib/ideas/use-dictation';
import { useI18n } from '../../../../../lib/i18n';
import { radius } from '../../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../../lib/theme-context';

export default function IdeasScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t, lang } = useI18n();
  const { items, add, remove } = useIdeas();
  const [draft, setDraft] = useState('');
  const dictation = useDictation(lang === 'en' ? 'en' : 'es');

  // El primer mensaje viaja con la ruta; la pantalla del chat lo envía y muestra la respuesta.
  const start = () => {
    const text = draft.trim();
    if (!text) return;
    const idea = newIdea(text);
    add(idea);
    setDraft('');
    router.push(`/ai/ideas/${idea.id}?first=${encodeURIComponent(text)}`);
  };

  /** Modo voz: dices la idea; la IA responde en el chat y lee su respuesta en voz alta. */
  const talk = async () => {
    if (dictation.transcribing) return;
    if (!dictation.recording) {
      if (!(await dictation.begin())) Alert.alert(t('ai.micOffTitle'), t('ai.micOffBody'));
      return;
    }
    try {
      const said = await dictation.finish();
      if (!said) {
        Alert.alert(t('ideas.voiceFailed'), t('ideas.voiceEmpty'));
        return;
      }
      const idea = newIdea(said);
      add(idea);
      router.push(`/ai/ideas/${idea.id}?first=${encodeURIComponent(said)}&voice=1`);
    } catch (e) {
      Alert.alert(t('ideas.voiceFailed'), e instanceof Error ? e.message : t('common.tryAgain'));
    }
  };

  const confirmDelete = (idea: Idea) => {
    Alert.alert(t('ideas.deleteTitle'), t('ideas.deleteBody', { title: idea.title }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => remove(idea.id) },
    ]);
  };

  const header = (
    <View>
      <ScreenHeader title={t('ideas.title')} back />
      <View style={[styles.hero, dictation.recording && styles.heroLive]}>
        <View style={styles.heroTop}>
          <View style={[styles.micCircle, dictation.recording && styles.micLive]}>
            <Ionicons name={dictation.recording ? 'mic' : 'mic-outline'} size={28} color={dictation.recording ? '#FFFFFF' : colors.onAccent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>{t('ideas.talkTitle')}</Text>
            <Text style={styles.heroBody}>{dictation.transcribing ? t('ideas.transcribing') : t('ideas.talkBody')}</Text>
          </View>
        </View>
        {dictation.recording ? <Waveform getLevel={dictation.getLevel} active={dictation.recording} bars={32} height={48} /> : null}
        <PrimaryButton
          label={dictation.recording ? t('ideas.stopVoice') : t('ideas.talk')}
          icon={dictation.recording ? 'stop-circle' : 'mic'}
          tone={dictation.recording ? 'danger' : 'accent'}
          onPress={talk}
          disabled={dictation.transcribing}
        />
      </View>
      <Text style={styles.intro}>{t('ideas.intro')}</Text>
      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t('ideas.placeholder')}
          placeholderTextColor={colors.muted}
          style={styles.input}
          multiline
        />
        <PrimaryButton label={t('ideas.new')} icon="bulb-outline" onPress={start} disabled={!draft.trim()} />
      </View>
      <SectionLabel icon="bulb-outline">{t('ideas.yours')}</SectionLabel>
    </View>
  );

  return (
    <Page>
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState icon="bulb-outline" title={t('ideas.emptyTitle')} body={t('ideas.emptyBody')} />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/ai/ideas/${item.id}`)}
            onLongPress={() => confirmDelete(item)}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.rowIcon}>
              <Ionicons name="bulb-outline" size={20} color={colors.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title || t('common.untitled')}
              </Text>
              <Text style={styles.rowMeta} numberOfLines={1}>
                {item.turns.length > 1 ? `${Math.ceil(item.turns.length / 2)} · ` : ''}
                {new Date(item.createdAt).toLocaleDateString()}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        )}
      />
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    list: { paddingBottom: 40 },
    hero: { backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 16, marginTop: 8 },
    heroLive: { borderColor: colors.danger, borderWidth: 1.5 },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    micCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
    micLive: { backgroundColor: colors.danger },
    heroTitle: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
    heroBody: { fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 3 },
    intro: { fontSize: 14, lineHeight: 20, color: colors.muted, marginTop: 8, marginBottom: 12 },
    composer: { backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 12 },
    input: { minHeight: 90, fontSize: 15, lineHeight: 21, color: colors.text, textAlignVertical: 'top' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      marginBottom: 8,
    },
    rowIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.subtle, alignItems: 'center', justifyContent: 'center' },
    rowTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    rowMeta: { fontSize: 12, color: colors.muted, marginTop: 3 },
  });
