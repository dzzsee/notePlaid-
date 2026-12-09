// Pantalla del modo IA: grabar reuniones y acceder a las herramientas (ideas, matemáticas, estudio, pódcast).
import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useRef } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Waveform } from '../../../../components/ai/Waveform';
import { Hourglass } from '../../../../components/Hourglass';
import { EmptyState, Page, PrimaryButton, ScreenHeader, SectionLabel } from '../../../../components/ui';
import { transcribeChunk } from '../../../../lib/ai/api';
import { cleanTranscript } from '../../../../lib/ai/meeting-ai';
import type { Meeting } from '../../../../lib/ai/types';
import { useMeetingRecorder } from '../../../../lib/ai/use-meeting-recorder';
import { clock, formatDateTime } from '../../../../lib/format';
import { useI18n, type StringKey } from '../../../../lib/i18n';
import { useMeetings } from '../../../../lib/meetings-store';
import { radius, type IconName } from '../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../lib/theme-context';


const STATUS_ICON: Record<Meeting['status'], IconName> = {
  recording: 'radio-button-on',
  processing: 'hourglass-outline',
  ready: 'checkmark-circle',
  error: 'alert-circle',
};

export default function AiModeScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t, lang } = useI18n();
  const { meetings, createMeeting, updateMeeting, appendTranscript, deleteMeeting } = useMeetings();

  // La reunión que se está grabando, el texto en bruto hasta ahora y una cola para transcribir los trozos en orden.
  const activeId = useRef<string | null>(null);
  const rawSoFar = useRef('');
  const queue = useRef<Promise<void>>(Promise.resolve());
  // Los contadores de trozos mueven el progreso del reloj de arena.
  const queued = useRef(0);
  const done = useRef(0);
  const finishing = useRef(false);
  const cancelled = useRef(false);

  // Primera mitad del reloj de arena: los trozos que quedan por transcribir después de Parar.
  const reportTranscribing = (id: string) => {
    if (finishing.current) updateMeeting(id, { progress: 0.5 * (queued.current ? done.current / queued.current : 1) });
  };

  const onChunk = (uri: string) => {
    const id = activeId.current;
    if (!id) return;
    queued.current += 1;
    queue.current = queue.current.then(async () => {
      try {
        const text = cancelled.current ? '' : await transcribeChunk(uri, lang === 'en' ? 'en-GB' : 'es-ES');
        if (text && !cancelled.current) {
          rawSoFar.current = [rawSoFar.current, text].filter(Boolean).join(' ');
          appendTranscript(id, text);
        }
      } catch (e) {
        updateMeeting(id, { error: e instanceof Error ? e.message : 'Transcription failed.' });
      } finally {
        try {
          new File(uri).delete(); // el audio se descarta; lo que guardamos es la transcripción
        } catch {
          // Ya no existe.
        }
        done.current += 1;
        reportTranscribing(id);
      }
    });
  };

  const { recording, elapsedSec, start, stop, getLevel } = useMeetingRecorder({ onChunk });

  const onStart = async () => {
    const id = createMeeting(t('ai.meetingTitle', { date: formatDateTime(Date.now()) }));
    activeId.current = id;
    rawSoFar.current = '';
    queued.current = 0;
    done.current = 0;
    finishing.current = false;
    cancelled.current = false;
    const ok = await start();
    if (!ok) {
      activeId.current = null;
      updateMeeting(id, { status: 'error', error: t('ai.micDenied') });
      Alert.alert(t('ai.micOffTitle'), t('ai.micOffBody'));
    }
  };

  const onStop = async () => {
    const id = activeId.current;
    if (!id) return;
    const duration = await stop();
    finishing.current = true;
    updateMeeting(id, { durationSec: duration, status: 'processing', progress: 0 });
    reportTranscribing(id);
    await queue.current; // todos los trozos transcritos antes de limpiar
    if (cancelled.current) return;
    try {
      // Segunda mitad del reloj de arena: limpieza, trozo a trozo.
      const clean = await cleanTranscript(rawSoFar.current, (d, total) => updateMeeting(id, { progress: 0.5 + 0.5 * (d / total) }));
      if (!cancelled.current) updateMeeting(id, { cleanTranscript: clean, status: 'ready', progress: null });
    } catch {
      if (!cancelled.current) updateMeeting(id, { status: 'ready', progress: null, error: t('ai.cleanFailed') });
    }
    finishing.current = false;
    activeId.current = null;
  };

  // Corta el procesado: lo transcrito hasta ahora se conserva y lo que llegue después se descarta.
  const onCancel = () => {
    const id = activeId.current;
    if (!id) return;
    cancelled.current = true;
    finishing.current = false;
    activeId.current = null;
    updateMeeting(id, { status: 'ready', progress: null });
  };

  const confirmDelete = (m: Meeting) => {
    Alert.alert(t('ai.deleteTitle'), t('ai.deleteBody', { title: m.title }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteMeeting(m.id) },
    ]);
  };

  const statusColor = (s: Meeting['status']) =>
    s === 'error' ? colors.danger : s === 'ready' ? colors.success : s === 'recording' ? colors.danger : colors.muted;

  const header = (
    <View>
      <ScreenHeader large menu title={t('ai.title')} />

      <View style={[styles.hero, recording && styles.heroLive]}>
        <View style={styles.heroTop}>
          <View style={[styles.micCircle, recording && styles.micLive]}>
            <Ionicons name={recording ? 'mic' : 'mic-outline'} size={28} color={recording ? '#FFFFFF' : colors.onAccent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>{recording ? clock(elapsedSec) : t('ai.recordTitle')}</Text>
            <Text style={styles.heroBody}>{recording ? t('ai.recordingHint') : t('ai.recordBody')}</Text>
          </View>
        </View>
        {recording ? <Waveform getLevel={getLevel} active={recording} /> : null}
        {recording ? (
          <PrimaryButton label={t('ai.stop')} icon="stop-circle" tone="danger" onPress={onStop} />
        ) : (
          <PrimaryButton label={t('ai.start')} icon="mic" onPress={onStart} />
        )}
        {!recording && meetings.some((m) => m.status === 'processing') ? (
          <PrimaryButton label={t('ai.cancelProcessing')} icon="close-circle" tone="danger" onPress={onCancel} />
        ) : null}
      </View>

      <SectionLabel icon="construct-outline">{t('ai.tools')}</SectionLabel>
      {([
        { path: '/ai/study', icon: 'school', tint: '#C9F2D0', title: 'study.title', body: 'study.cardBody' },
        { path: '/ai/podcast', icon: 'headset', tint: '#DCCFFF', title: 'podcast.title', body: 'podcast.cardBody' },
        { path: '/ai/ideas', icon: 'bulb', tint: '#FFE7A3', title: 'ideas.title', body: 'ideas.cardBody' },
      ] as const).map((tool) => (
        <Pressable key={tool.path} onPress={() => router.push(tool.path)} style={({ pressed }) => [styles.tool, styles.toolGap, pressed && { opacity: 0.8 }]} accessibilityRole="button">
          <View style={[styles.toolIcon, { backgroundColor: tool.tint }]}>
            <Ionicons name={tool.icon} size={22} color="#111" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.toolTitle}>{t(tool.title)}</Text>
            <Text style={styles.toolBody}>{t(tool.body)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      ))}
      <Pressable onPress={() => router.push('/ai/math')} style={({ pressed }) => [styles.tool, pressed && { opacity: 0.8 }]} accessibilityRole="button">
        <View style={styles.toolIcon}>
          <Ionicons name="calculator" size={22} color="#111" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.toolTitle}>{t('ai.mathTitle')}</Text>
          <Text style={styles.toolBody}>{t('ai.mathBody')}</Text>
        </View>
        <Ionicons name="camera-outline" size={18} color={colors.muted} />
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>

      <SectionLabel icon="people-outline">{t('ai.meetings')}</SectionLabel>
    </View>
  );

  return (
    <Page>
      <FlatList
        data={meetings}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState icon="mic-off-outline" title={t('ai.noMeetingsTitle')} body={t('ai.noMeetingsBody')} />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/ai/${item.id}`)}
            onLongPress={() => confirmDelete(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${t(`ai.status.${item.status}` as StringKey)}`}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.rowIcon}>
              <Ionicons name="document-text-outline" size={20} color={colors.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <View style={styles.rowMeta}>
                <Ionicons name="time-outline" size={12} color={colors.muted} />
                <Text style={styles.rowMetaText}>{clock(item.durationSec)}</Text>
                {item.artifacts.length ? (
                  <>
                    <Ionicons name="sparkles-outline" size={12} color={colors.muted} />
                    <Text style={styles.rowMetaText}>{item.artifacts.length}</Text>
                  </>
                ) : null}
              </View>
            </View>
            <View style={styles.status}>
              {item.status === 'processing' ? (
                <Hourglass progress={item.progress ?? 0} size={16} color={statusColor(item.status)} />
              ) : (
                <Ionicons name={STATUS_ICON[item.status]} size={14} color={statusColor(item.status)} />
              )}
              <Text style={[styles.statusText, { color: statusColor(item.status) }]}>
                {t(`ai.status.${item.status}` as StringKey)}
                {item.status === 'processing' && item.progress !== null ? ` ${Math.round(item.progress * 100)}%` : ''}
              </Text>
            </View>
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
    tool: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
    },
    toolIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFF1B8', alignItems: 'center', justifyContent: 'center' },
    toolGap: { marginBottom: 8 },
    toolTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
    toolBody: { fontSize: 13, color: colors.muted, marginTop: 2 },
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
    rowMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
    rowMetaText: { fontSize: 12, color: colors.muted, marginRight: 6 },
    status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statusText: { fontSize: 12, fontWeight: '600' },
  });
