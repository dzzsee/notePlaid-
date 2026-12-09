// Chat sobre una idea: la IA la analiza y se sigue la conversación, también por voz.
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Waveform } from '../../../../../components/ai/Waveform';
import { Hourglass, useEstimatedProgress } from '../../../../../components/Hourglass';
import { EmptyState, IconButton, Page, ScreenHeader } from '../../../../../components/ui';
import type { ChatTurn } from '../../../../../lib/ai/types';
import { reviewIdea, useIdeas } from '../../../../../lib/ideas/ideas';
import { conversationText, speechChunks } from '../../../../../lib/ideas/text';
import { useDictation } from '../../../../../lib/ideas/use-dictation';
import { useI18n } from '../../../../../lib/i18n';
import { useNotes } from '../../../../../lib/notes-store';
import { radius } from '../../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../../lib/theme-context';

export default function IdeaScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t, lang } = useI18n();
  const language = lang === 'en' ? 'en' : 'es';
  // `voice=1` viene del botón de voz de la lista: la primera respuesta también se lee en voz alta.
  const { id, first, voice } = useLocalSearchParams<{ id: string; first?: string; voice?: string }>();
  const { get, update } = useIdeas();
  const { createNote } = useNotes();
  const idea = get(id);

  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [voiceMode, setVoiceMode] = useState(voice === '1');
  const dictation = useDictation(language);
  const { recording, transcribing, getLevel } = dictation;
  const thinkProgress = useEstimatedProgress(thinking || transcribing, 15000);
  // El primer mensaje de la lista se envía una sola vez; si falla, vuelve a la caja de texto.
  const started = useRef(false);

  // Para la lectura en voz alta al salir de la pantalla.
  useEffect(() => () => {
    Speech.stop().catch(() => undefined);
  }, []);

  // El motor de voz tiene un límite de texto, así que las respuestas largas se leen por trozos.
  const speak = (pieces: string[]) => {
    const [head, ...rest] = pieces;
    if (head) Speech.speak(head, { language: language === 'en' ? 'en-GB' : 'es-ES', onDone: () => speak(rest) });
  };

  const ask = async (message: string) => {
    if (!idea || thinking) return;
    const base: ChatTurn[] = idea.turns;
    setThinking(true);
    try {
      const answer = await reviewIdea(base, message, language);
      const now = Date.now();
      update(id, {
        turns: [...base, { role: 'user', content: message, createdAt: now }, { role: 'assistant', content: answer, createdAt: Date.now() }],
      });
      if (voiceMode) speak(speechChunks(answer, Math.min(Speech.maxSpeechInputLength || 3000, 3000)));
    } catch (e) {
      setDraft(message);
      Alert.alert(t('ideas.failed'), e instanceof Error ? e.message : t('common.tryAgain'));
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    if (started.current || !first || !idea || idea.turns.length > 0) return;
    started.current = true;
    ask(String(first));
    // ask lee la idea más reciente de las props en cada render; el ref hace que esto se ejecute una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first, idea]);

  if (!idea) {
    return (
      <Page edges={['top', 'bottom']}>
        <ScreenHeader title={t('ideas.title')} back />
        <EmptyState icon="alert-circle-outline" title={t('ideas.gone')} />
      </Page>
    );
  }

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    ask(text);
  };

  /** Un toque empieza a escuchar y otro lo para: las palabras se transcriben y se envían como mensaje. */
  const toggleVoice = async () => {
    if (transcribing) return;
    if (!recording) {
      // Primero calla a la IA, o el micrófono grabaría su voz.
      await Speech.stop().catch(() => undefined);
      if (!(await dictation.begin())) Alert.alert(t('ai.micOffTitle'), t('ai.micOffBody'));
      return;
    }
    try {
      const said = await dictation.finish();
      if (said) ask(said);
      else Alert.alert(t('ideas.voiceFailed'), t('ideas.voiceEmpty'));
    } catch (e) {
      Alert.alert(t('ideas.voiceFailed'), e instanceof Error ? e.message : t('common.tryAgain'));
    }
  };

  const toggleSpeaking = () => {
    if (voiceMode) Speech.stop().catch(() => undefined);
    setVoiceMode(!voiceMode);
  };

  /** Guarda toda la conversación como nota y la abre. */
  const saveNote = () => {
    if (!idea.turns.length) return;
    const noteId = createNote({ title: idea.title, body: conversationText(idea.turns, t('ideas.you'), t('ideas.ai')) });
    router.push(`/notes/note/${noteId}`);
  };

  return (
    <Page edges={['top', 'bottom']}>
      <ScreenHeader
        title={idea.title || t('common.untitled')}
        back
        right={
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <IconButton icon="document-text-outline" label={t('ideas.saveNote')} onPress={saveNote} size={40} disabled={!idea.turns.length} />
            <IconButton
              icon={voiceMode ? 'volume-high' : 'volume-mute-outline'}
              label={voiceMode ? t('ideas.voiceModeOff') : t('ideas.voiceModeOn')}
              onPress={toggleSpeaking}
              size={40}
              color={voiceMode ? colors.accent : colors.muted}
            />
          </View>
        }
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
        <FlatList
          data={idea.turns}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={styles.pad}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={thinking ? undefined : <EmptyState icon="bulb-outline" title={t('ideas.title')} body={t('ideas.intro')} />}
          ListFooterComponent={
            thinking || transcribing ? (
              <View style={styles.thinking}>
                <Hourglass progress={thinkProgress} size={20} color={colors.text} />
                <Text style={styles.thinkingText}>{transcribing ? t('ideas.transcribing') : t('ideas.thinking')}</Text>
              </View>
            ) : undefined
          }
          renderItem={({ item }) =>
            item.role === 'user' ? (
              <View style={styles.mine}>
                <Text style={styles.mineText} selectable>
                  {item.content}
                </Text>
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
        {recording ? (
          <View style={styles.wave}>
            <Waveform getLevel={getLevel} active={recording} bars={32} height={48} />
          </View>
        ) : null}
        <View style={styles.inputRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={t('ideas.reply')}
            placeholderTextColor={colors.muted}
            style={styles.input}
            editable={!thinking && !recording && !transcribing}
            multiline
          />
          {thinking || transcribing ? (
            <View style={styles.busy}>
              <Hourglass progress={thinkProgress} size={24} color={colors.onAccent} />
            </View>
          ) : (
            <>
              <IconButton
                icon={recording ? 'stop-circle' : 'mic-outline'}
                label={recording ? t('ideas.stopVoice') : t('ideas.voice')}
                onPress={toggleVoice}
                size={46}
                color={recording ? colors.danger : colors.text}
              />
              <IconButton icon="arrow-up" label={t('ideas.reply')} onPress={send} variant="accent" size={46} disabled={!draft.trim() || recording} />
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pad: { paddingBottom: 24, paddingTop: 8, gap: 12 },
    body: { fontSize: 15, lineHeight: 23, color: colors.text },
    mine: { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: colors.accent, borderRadius: 18, borderBottomRightRadius: 6, padding: 12 },
    mineText: { fontSize: 15, lineHeight: 21, color: colors.onAccent },
    theirsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, maxWidth: '94%' },
    aiAvatar: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
    theirs: { flexShrink: 1, backgroundColor: colors.surface, borderRadius: 18, borderBottomLeftRadius: 6, padding: 12, borderWidth: 1, borderColor: colors.border },
    thinking: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.subtle, borderRadius: radius.md, padding: 12 },
    thinkingText: { flex: 1, fontSize: 13, color: colors.text },
    inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingVertical: 8 },
    input: {
      flex: 1,
      minHeight: 46,
      maxHeight: 140,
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
    wave: { paddingHorizontal: 8, paddingTop: 8 },
    busy: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  });
