import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../../lib/i18n';
import { useColors } from '../../lib/theme-context';

type Props = {
  /** Polls the mic; 0 = silence, 1 = loud. */
  getLevel: () => number;
  active: boolean;
  bars?: number;
  height?: number;
};

const TICK_MS = 70;
/** Below this the bars are just noise floor. */
const SPEECH_THRESHOLD = 0.12;
/** How long it must stay quiet before we warn that nothing is heard. */
const SILENCE_WARN_MS = 3000;

/**
 * Live microphone waveform. It polls the level itself, so only this component
 * re-renders while recording — not the whole screen.
 */
export function Waveform({ getLevel, active, bars = 40, height = 64 }: Props) {
  const colors = useColors();
  const { t } = useI18n();
  const [levels, setLevels] = useState<number[]>(() => Array(bars).fill(0));
  const [hearing, setHearing] = useState(true);
  const lastHeard = useRef(Date.now());
  const smooth = useRef(0);

  useEffect(() => {
    if (!active) {
      setLevels(Array(bars).fill(0));
      return;
    }
    lastHeard.current = Date.now();
    const id = setInterval(() => {
      const raw = getLevel();
      // Fast attack, slower release so the bars feel like a meter rather than flicker.
      smooth.current = raw > smooth.current ? raw : smooth.current * 0.7 + raw * 0.3;
      const level = smooth.current;
      if (level > SPEECH_THRESHOLD) lastHeard.current = Date.now();
      setHearing(Date.now() - lastHeard.current < SILENCE_WARN_MS);
      setLevels((prev) => [...prev.slice(1), level]);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [active, bars, getLevel]);

  const barColor = hearing ? colors.success : colors.muted;
  const current = levels[levels.length - 1] ?? 0;

  return (
    <View>
      <View
        style={[styles.wave, { height }]}
        accessibilityRole="progressbar"
        accessibilityLabel={t('ai.levelLabel')}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(current * 100) }}
      >
        {levels.map((l, i) => {
          // Mirror around the middle and fade older bars a little for a sense of motion.
          const h = Math.max(4, l * height);
          const age = i / levels.length;
          return <View key={i} style={[styles.bar, { height: h, backgroundColor: barColor, opacity: 0.35 + age * 0.65 }]} />;
        })}
      </View>
      <View style={styles.status}>
        <Ionicons name={hearing ? 'ear-outline' : 'mic-off-outline'} size={14} color={hearing ? colors.success : colors.danger} />
        <Text style={[styles.statusText, { color: hearing ? colors.success : colors.danger }]}>
          {hearing ? t('ai.listening') : t('ai.silence')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  bar: { flex: 1, borderRadius: 3, minWidth: 2 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  statusText: { fontSize: 13, fontWeight: '600' },
});
