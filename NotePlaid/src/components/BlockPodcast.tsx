// Reproductor pequeño del pódcast de un bloque de estudio.
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Hourglass } from './Hourglass';
import { Card, IconButton } from './ui';
import { useI18n } from '../lib/i18n';
import { usePodcasts } from '../lib/podcast/podcast';
import { usePodcastPlayer } from '../lib/podcast/use-podcast-player';
import { useColors, useThemedStyles, type Palette } from '../lib/theme-context';

/** El pódcast hecho para un bloque de estudio. Suena por su cuenta, así que el temporizador Pomodoro sigue corriendo. */
export function BlockPodcast({ id }: { id: string }) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const podcast = usePodcasts().get(id);
  const lines = podcast?.lines ?? [];
  const { index, playing, toggle, jump, stop } = usePodcastPlayer(lines, podcast?.lang ?? 'es');

  // Para el audio al salir de la sesión de estudio.
  useEffect(() => stop, [stop]);

  if (!podcast) return null;
  const busy = podcast.status === 'writing' || podcast.status === 'voicing';
  const ready = !busy && lines.length > 0;

  return (
    <Card style={styles.card}>
      {busy ? (
        <View style={styles.row}>
          <Hourglass progress={podcast.progress} size={24} color={colors.text} />
          <Text style={styles.text}>{podcast.status === 'writing' ? t('podcast.writing') : t('podcast.voicing')}</Text>
          <Text style={styles.percent}>{Math.round(podcast.progress * 100)}%</Text>
        </View>
      ) : null}
      {podcast.status === 'error' ? <Text style={styles.error}>{podcast.error}</Text> : null}
      {ready ? (
        <>
          <Text style={styles.line} numberOfLines={3}>
            {lines[index]?.text ?? ''}
          </Text>
          <View style={styles.controls}>
            <IconButton icon="play-skip-back" label={t('podcast.previous')} onPress={() => jump(index - 1)} size={40} />
            <IconButton
              icon={playing ? 'pause' : 'play'}
              label={playing ? t('study.pause') : t('study.start')}
              onPress={toggle}
              variant="accent"
              size={52}
            />
            <IconButton icon="play-skip-forward" label={t('podcast.next')} onPress={() => jump(index + 1)} size={40} />
            <Text style={styles.count}>
              {index + 1}/{lines.length}
            </Text>
          </View>
        </>
      ) : null}
    </Card>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    card: { gap: 12 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    text: { flex: 1, fontSize: 14, color: colors.text },
    percent: { fontSize: 13, fontWeight: '700', color: colors.text },
    error: { fontSize: 13, color: colors.danger },
    line: { fontSize: 15, lineHeight: 22, color: colors.text },
    controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    count: { width: 46, textAlign: 'right', fontSize: 12, color: colors.muted },
  });
