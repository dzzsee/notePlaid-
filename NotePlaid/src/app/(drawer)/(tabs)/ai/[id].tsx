// Detalle de una reunión: transcripción, preguntas a la IA y artefactos (resumen, test, infografía, presentación).
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArtifactView } from '../../../../components/ai/Artifacts';
import { Hourglass, useEstimatedProgress } from '../../../../components/Hourglass';
import { Card, EmptyState, IconButton, Page, PrimaryButton, ScreenHeader } from '../../../../components/ui';
import { askMeeting, generateArtifact } from '../../../../lib/ai/meeting-ai';
import type { ArtifactKind, ChatTurn } from '../../../../lib/ai/types';
import { newIdea, useIdeas } from '../../../../lib/ideas/ideas';
import { formatDateTime } from '../../../../lib/format';
import { useI18n, type StringKey } from '../../../../lib/i18n';
import { useMeetings } from '../../../../lib/meetings-store';
import { radius, type IconName } from '../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../lib/theme-context';

type Tab = 'transcript' | 'ask' | 'create';
const TABS: { id: Tab; label: StringKey; icon: IconName }[] = [
  { id: 'transcript', label: 'meeting.transcript', icon: 'document-text-outline' },
  { id: 'ask', label: 'meeting.ask', icon: 'chatbubbles-outline' },
  { id: 'create', label: 'meeting.create', icon: 'sparkles-outline' },
];
const KINDS: { id: ArtifactKind; icon: IconName; tint: string }[] = [
  { id: 'summary', icon: 'list-outline', tint: '#CFE3FF' },
  { id: 'quiz', icon: 'help-circle-outline', tint: '#FFD1DC' },
  { id: 'infographic', icon: 'bar-chart-outline', tint: '#C9F2D0' },
  { id: 'presentation', icon: 'easel-outline', tint: '#DCCFFF' },
];

export default function MeetingScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getMeeting, addChat, addArtifact, removeArtifact } = useMeetings();
  const { add: addIdea } = useIdeas();
  const meeting = getMeeting(id);

  const [tab, setTab] = useState<Tab>('transcript');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [generating, setGenerating] = useState<ArtifactKind | null>(null);
  // Una petición única no informa de su progreso, así que el reloj de arena se llena según una duración típica.
  const askProgress = useEstimatedProgress(asking, 8000);
  const createProgress = useEstimatedProgress(generating !== null, 30000);

  if (!meeting) {
    return (
      <Page edges={['top', 'bottom']}>
        <ScreenHeader title={t('ai.title')} back />
        <EmptyState icon="alert-circle-outline" title={t('meeting.gone')} />
      </Page>
    );
  }

  const transcriptText = meeting.cleanTranscript || meeting.rawTranscript;

  const send = async () => {
    const q = question.trim();
    if (!q || asking) return;
    if (!transcriptText) {
      Alert.alert(t('meeting.nothingTitle'), t('meeting.nothingBody'));
      return;
    }
    setAsking(true);
    setQuestion('');
    const now = Date.now();
    try {
      const answer = await askMeeting(meeting, q);
      const turns: ChatTurn[] = [
        { role: 'user', content: q, createdAt: now },
        { role: 'assistant', content: answer.trim(), createdAt: Date.now() },
      ];
      addChat(id, turns);
    } catch (e) {
      Alert.alert(t('meeting.questionFailed'), e instanceof Error ? e.message : t('common.tryAgain'));
      setQuestion(q);
    } finally {
      setAsking(false);
    }
  };

  const create = async (kind: ArtifactKind) => {
    if (!transcriptText) {
      Alert.alert(t('meeting.nothingTitle'), t('meeting.nothingBody'));
      return;
    }
    setGenerating(kind);
    try {
      const content = await generateArtifact(meeting, kind);
      addArtifact(id, { kind, title: t(`artifact.${kind}` as StringKey), content });
    } catch (e) {
      Alert.alert(t('meeting.createFailed'), e instanceof Error ? e.message : t('common.tryAgain'));
    } finally {
      setGenerating(null);
    }
  };

  // Abre el chat de Ideas con las palabras de esta reunión, para que la IA comente lo que se dijo.
  const discuss = () => {
    const text = transcriptText.slice(-6000);
    const idea = { ...newIdea(text), title: meeting.title };
    addIdea(idea);
    router.push(`/ai/ideas/${idea.id}?first=${encodeURIComponent(`${t('ideas.fromMeeting')}\n\n${text}`)}`);
  };

  return (
    <Page edges={['top', 'bottom']}>
      <ScreenHeader
        title={meeting.title}
        subtitle={`${formatDateTime(meeting.startedAt)} · ${t('meeting.chunks', { n: meeting.chunksDone })}`}
        back
      />

      <View style={styles.segment}>
        {TABS.map((tb) => {
          const on = tab === tb.id;
          return (
            <Pressable
              key={tb.id}
              onPress={() => setTab(tb.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.segItem, on && styles.segActive]}
            >
              <Ionicons name={tb.icon} size={16} color={on ? colors.onAccent : colors.text} />
              <Text style={[styles.segText, on && styles.segTextActive]}>{t(tb.label)}</Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'transcript' ? (
        <ScrollView contentContainerStyle={styles.pad} showsVerticalScrollIndicator={false}>
          {meeting.status === 'processing' ? (
            <View style={styles.notice}>
              <Hourglass progress={meeting.progress ?? 0} size={22} color={colors.text} />
              <Text style={styles.noticeText}>{t('meeting.cleaning')}</Text>
              <Text style={styles.percent}>{Math.round((meeting.progress ?? 0) * 100)}%</Text>
            </View>
          ) : null}
          {meeting.error ? (
            <View style={[styles.notice, styles.noticeError]}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
              <Text style={[styles.noticeText, { color: colors.danger }]}>{meeting.error}</Text>
            </View>
          ) : null}
          {transcriptText ? (
            <Card>
              <Text style={styles.body} selectable>
                {transcriptText}
              </Text>
            </Card>
          ) : (
            <EmptyState icon="mic-off-outline" title={t('meeting.noSpeech')} />
          )}
          {meeting.cleanTranscript ? (
            <View style={styles.footnoteRow}>
              <Ionicons name="sparkles-outline" size={13} color={colors.muted} />
              <Text style={styles.footnote}>{t('meeting.cleanedNote')}</Text>
            </View>
          ) : null}
          {transcriptText ? <PrimaryButton label={t('meeting.discuss')} icon="bulb-outline" onPress={discuss} /> : null}
        </ScrollView>
      ) : null}

      {tab === 'ask' ? (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
          <FlatList
            data={meeting.chat}
            keyExtractor={(_, i) => String(i)}
            contentContainerStyle={styles.pad}
            ListEmptyComponent={<EmptyState icon="chatbubbles-outline" title={t('meeting.ask')} body={t('meeting.askEmpty')} />}
            renderItem={({ item }) =>
              item.role === 'user' ? (
                <View style={styles.mine}>
                  <Text style={styles.mineText}>{item.content}</Text>
                </View>
              ) : (
                <View style={styles.theirsRow}>
                  <View style={styles.aiAvatar}>
                    <Ionicons name="sparkles" size={14} color={colors.onAccent} />
                  </View>
                  <View style={styles.theirs}>
                    <Text style={styles.body} selectable>
                      {item.content}
                    </Text>
                  </View>
                </View>
              )
            }
          />
          <View style={styles.inputRow}>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              placeholder={t('meeting.askPlaceholder')}
              placeholderTextColor={colors.muted}
              style={styles.input}
              editable={!asking}
              returnKeyType="send"
              onSubmitEditing={send}
              multiline
            />
            {asking ? (
              <View style={styles.sendBusy} accessibilityLabel={t('meeting.send')}>
                <Hourglass progress={askProgress} size={24} color={colors.onAccent} />
              </View>
            ) : (
              <IconButton icon="arrow-up" label={t('meeting.send')} onPress={send} variant="accent" size={46} disabled={!question.trim()} />
            )}
          </View>
        </KeyboardAvoidingView>
      ) : null}

      {tab === 'create' ? (
        <ScrollView contentContainerStyle={styles.pad} showsVerticalScrollIndicator={false}>
          <Text style={styles.intro}>{t('meeting.createIntro')}</Text>
          <View style={styles.kinds}>
            {KINDS.map((k) => (
              <Pressable
                key={k.id}
                onPress={() => create(k.id)}
                disabled={generating !== null}
                accessibilityRole="button"
                style={({ pressed }) => [styles.kind, (pressed || generating === k.id) && { opacity: 0.6 }]}
              >
                <View style={[styles.kindIcon, { backgroundColor: k.tint }]}>
                  {generating === k.id ? <Hourglass progress={createProgress} size={24} color="#111" /> : <Ionicons name={k.icon} size={22} color="#111" />}
                </View>
                <Text style={styles.kindText}>{generating === k.id ? t('meeting.creating') : t(`artifact.${k.id}` as StringKey)}</Text>
              </Pressable>
            ))}
          </View>
          {meeting.artifacts.map((a) => (
            <Card key={a.id} style={styles.artifact}>
              <View style={styles.artifactHead}>
                <Ionicons name={KINDS.find((k) => k.id === a.kind)?.icon ?? 'sparkles-outline'} size={18} color={colors.text} />
                <Text style={styles.artifactTitle} numberOfLines={1}>
                  {(a.content as { title?: string })?.title || t(`artifact.${a.kind}` as StringKey)}
                </Text>
                <IconButton icon="trash-outline" label={t('meeting.deleteItem')} onPress={() => removeArtifact(id, a.id)} size={34} color={colors.danger} />
              </View>
              <ArtifactView artifact={a} />
            </Card>
          ))}
        </ScrollView>
      ) : null}
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pad: { paddingBottom: 40, paddingTop: 8, gap: 12 },
    segment: { flexDirection: 'row', backgroundColor: colors.subtle, borderRadius: radius.md, padding: 4, marginBottom: 4 },
    segItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, borderRadius: 11 },
    segActive: { backgroundColor: colors.accent },
    segText: { fontSize: 13, fontWeight: '600', color: colors.text },
    segTextActive: { color: colors.onAccent },
    notice: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.subtle, borderRadius: radius.md, padding: 12 },
    noticeError: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.danger },
    noticeText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.text },
    percent: { fontSize: 13, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
    sendBusy: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
    body: { fontSize: 15, lineHeight: 23, color: colors.text },
    footnoteRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    footnote: { flex: 1, fontSize: 12, color: colors.muted },
    mine: { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: colors.accent, borderRadius: 18, borderBottomRightRadius: 6, padding: 12 },
    mineText: { fontSize: 15, lineHeight: 21, color: colors.onAccent },
    theirsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, maxWidth: '90%' },
    aiAvatar: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
    theirs: { flexShrink: 1, backgroundColor: colors.surface, borderRadius: 18, borderBottomLeftRadius: 6, padding: 12, borderWidth: 1, borderColor: colors.border },
    inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingVertical: 8 },
    input: {
      flex: 1,
      minHeight: 46,
      maxHeight: 120,
      backgroundColor: colors.surface,
      borderRadius: 23,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 12,
      fontSize: 15,
      color: colors.text,
    },
    intro: { fontSize: 14, lineHeight: 20, color: colors.muted },
    kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    kind: {
      width: '48.5%',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
    },
    kindIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    kindText: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text },
    artifact: { gap: 12 },
    artifactHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    artifactTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  });
