// Onda del micrófono mientras se graba.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../../lib/i18n';
import { useColors } from '../../lib/theme-context';

type Props = {
  /** Consulta el micrófono; 0 = silencio, 1 = fuerte. */
  getLevel: () => number;
  active: boolean;
  bars?: number;
  height?: number;
};

const TICK_MS = 70;
/** Por debajo de esto, las barras solo muestran ruido de fondo. */
const SPEECH_THRESHOLD = 0.12;
/** Cuánto tiempo debe haber silencio antes de avisar de que no se oye nada. */
const SILENCE_WARN_MS = 3000;

/**
 * Onda del micrófono en directo. Consulta el nivel por sí misma, así que solo este componente
 * se vuelve a renderizar mientras se graba, no toda la pantalla.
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
      // Sube rápido y baja más despacio, para que las barras parezcan un medidor y no parpadeen.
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
          // Se refleja respecto al centro y las barras antiguas se atenúan un poco para dar sensación de movimiento.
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
