import { Ionicons } from '@expo/vector-icons';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Hourglass } from '../../../../../components/Hourglass';
import { EmptyState, IconButton, Page, ScreenHeader } from '../../../../../components/ui';
import { mediaFile } from '../../../../../lib/ai/media';
import { useI18n } from '../../../../../lib/i18n';
import { usePodcasts, type PodcastLine } from '../../../../../lib/podcast/podcast';
import { radius } from '../../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../../lib/theme-context';

const RATES = [1, 1.25, 1.5];

export default function PodcastPlayerScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const podcast = usePodcasts().get(id);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const loaded = useRef(-1);
  const list = useRef<FlatList<PodcastLine>>(null);

  const lines = podcast?.lines ?? [];
  const audio = lines[index]?.audio ?? null;

  // Load the current line and play it. Lines still being voiced start as soon as they arrive.
  useEffect(() => {
    if (!playing || !audio) return;
    if (loaded.current !== index) {
      loaded.current = index;
      player.replace({ uri: mediaFile(audio).uri });
    }
    player.setPlaybackRate(rate);
    player.play();
  }, [playing, audio, index, rate]);

  // Advance when a line finishes.
  useEffect(() => {
    if (!status.didJustFinish || loaded.current !== index) return;
    if (index < lines.length - 1) {
      setIndex(index + 1);
    } else {
      setPlaying(false);
      setIndex(0);
      loaded.current = -1;
    }
  }, [status.didJustFinish]);

  useEffect(() => {
    if (index < lines.length) list.current?.scrollToIndex({ index, viewPosition: 0.4, animated: true });
  }, [index]);

  useFocusEffect(
    useCallback(() => {
      setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
      return () => {
        setPlaying(false);
        try {
          player.pause();
        } catch {
          // Player already released.
        }
      };
    }, [player]),
  );

  const toggle = () => {
    if (playing) player.pause();
    setPlaying(!playing);
  };

  const jump = (to: number) => {
    const next = Math.min(Math.max(to, 0), lines.length - 1);
    loaded.current = -1;
    setIndex(next);
  };

  if (!podcast) {
    return (
      <Page>
        <ScreenHeader title={t('podcast.title')} back />
        <EmptyState icon="alert-circle-outline" title={t('podcast.gone')} />
      </Page>
    );
  }

  const hosts = podcast.lang === 'es' ? { A: 'Isabela', B: 'Diego' } : { A: 'Aria', B: 'Jason' };
  const busy = podcast.status === 'writing' || podcast.status === 'voicing';

  return (
    <Page edges={['top', 'bottom']}>
      <ScreenHeader title={podcast.title} back />
      {busy ? (
        <View style={styles.notice}>
          <Hourglass progress={podcast.progress} size={26} color={colors.text} />
          <Text style={styles.noticeText}>{podcast.status === 'writing' ? t('podcast.writing') : t('podcast.voicing')}</Text>
          <Text style={styles.percent}>{Math.round(podcast.progress * 100)}%</Text>
        </View>
      ) : null}
      {podcast.status === 'error' ? <Text style={styles.error}>{podcast.error}</Text> : null}

      <FlatList
        ref={list}
        data={lines}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.list}
        onScrollToIndexFailed={() => undefined}
        renderItem={({ item, index: i }) => {
          const on = i === index && (playing || index > 0);
          return (
            <Pressable
              onPress={() => {
                jump(i);
                setPlaying(true);
              }}
              disabled={!item.audio}
              accessibilityRole="button"
              style={[styles.line, on && styles.lineOn, !item.audio && { opacity: 0.45 }]}
            >
              <View style={[styles.avatar, { backgroundColor: item.speaker === 'A' ? '#FFD1DC' : '#CFE3FF' }]}>
                <Ionicons name="mic" size={14} color="#111" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.speaker}>{item.speaker === 'B' ? hosts.B : hosts.A}</Text>
                <Text style={styles.text}>{item.text}</Text>
              </View>
            </Pressable>
          );
        }}
      />

      <View style={styles.controls}>
        <Pressable onPress={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])} style={styles.rate} accessibilityRole="button">
          <Text style={styles.rateText}>{rate}×</Text>
        </Pressable>
        <IconButton icon="play-skip-back" label={t('podcast.previous')} onPress={() => jump(index - 1)} size={46} />
        <IconButton icon={playing ? 'pause' : 'play'} label={playing ? t('study.pause') : t('study.start')} onPress={toggle} variant="accent" size={64} disabled={!lines.some((l) => l.audio)} />
        <IconButton icon="play-skip-forward" label={t('podcast.next')} onPress={() => jump(index + 1)} size={46} />
        <Text style={styles.count}>
          {lines.length ? index + 1 : 0}/{lines.length}
        </Text>
      </View>
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    notice: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.subtle, borderRadius: radius.md, padding: 12 },
    noticeText: { flex: 1, fontSize: 14, color: colors.text },
    percent: { fontSize: 13, fontWeight: '700', color: colors.text },
    error: { fontSize: 13, color: colors.danger, marginVertical: 8 },
    list: { paddingVertical: 8, gap: 8 },
    line: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.lg, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surface },
    lineOn: { borderColor: colors.accent },
    avatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    speaker: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 2 },
    text: { fontSize: 15, lineHeight: 22, color: colors.text },
    controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
    rate: { width: 46, height: 34, borderRadius: radius.sm, backgroundColor: colors.subtle, alignItems: 'center', justifyContent: 'center' },
    rateText: { fontSize: 13, fontWeight: '700', color: colors.text },
    count: { width: 46, textAlign: 'right', fontSize: 12, color: colors.muted },
  });
