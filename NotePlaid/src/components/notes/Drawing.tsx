// Dibujo a mano alzada dentro de las notas.
import { useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useI18n } from '../../lib/i18n';
import type { Stroke } from '../../lib/types';
import { IconButton } from '../ui';

const INKS = ['#111111', '#E4572E', '#2B6CB0', '#2E9E5B', '#7B5EA7', '#F2A900'];
const SIZES = [3, 6, 12];
const PAPER = '#FFFFFF';

/** Vista estática de un dibujo, escalada al ancho indicado. */
export function DrawingView({ strokes, width, height, displayWidth }: { strokes: Stroke[]; width: number; height: number; displayWidth: number }) {
  return (
    <Svg width={displayWidth} height={(displayWidth * height) / width} viewBox={`0 0 ${width} ${height}`}>
      {strokes.map((s, i) => (
        <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

type PadProps = {
  initial?: { strokes: Stroke[]; width: number; height: number };
  onSave: (drawing: { strokes: Stroke[]; width: number; height: number }) => void;
  onClose: () => void;
};

/** Bloc de dibujo a pantalla completa para dibujar con el dedo. Móntalo solo mientras se dibuja. */
export function DrawingPad({ initial, onSave, onClose }: PadProps) {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const [strokes, setStrokes] = useState<Stroke[]>(initial?.strokes ?? []);
  const [live, setLive] = useState<Stroke | null>(null);
  const [color, setColor] = useState(INKS[0]);
  const [size, setSize] = useState(SIZES[0]);
  const [eraser, setEraser] = useState(false);
  const [canvas, setCanvas] = useState({ width: initial?.width ?? 0, height: initial?.height ?? 0 });
  const [view, setView] = useState({ width: 0, height: 0 });

  // Los manejadores del gesto se crean una vez, así que leen el lápiz actual desde refs.
  const pen = useRef({ color, size, scale: 1 });
  const scale = canvas.width && view.width ? Math.min(view.width / canvas.width, view.height / canvas.height) : 1;
  pen.current = { color: eraser ? PAPER : color, size: eraser ? size * 4 : size, scale };
  const current = useRef<Stroke | null>(null);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const { color: c, size: w, scale: k } = pen.current;
          const x = e.nativeEvent.locationX / k;
          const y = e.nativeEvent.locationY / k;
          current.current = { d: `M${x.toFixed(1)},${y.toFixed(1)} l0.1,0.1`, color: c, width: w };
          setLive(current.current);
        },
        onPanResponderMove: (e) => {
          if (!current.current) return;
          const k = pen.current.scale;
          const point = ` L${(e.nativeEvent.locationX / k).toFixed(1)},${(e.nativeEvent.locationY / k).toFixed(1)}`;
          current.current = { ...current.current, d: current.current.d + point };
          setLive(current.current);
        },
        onPanResponderRelease: () => {
          const done = current.current;
          if (done) setStrokes((s) => [...s, done]);
          current.current = null;
          setLive(null);
        },
      }),
    [],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setView({ width, height });
    setCanvas((c) => (c.width ? c : { width, height }));
  };

  const all = live ? [...strokes, live] : strokes;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.bar}>
          <IconButton icon="close" label={t('common.cancel')} onPress={onClose} color="#111" />
          <View style={styles.group}>
            <IconButton icon="arrow-undo" label={t('draw.undo')} onPress={() => setStrokes((s) => s.slice(0, -1))} disabled={!strokes.length} color="#111" />
            <IconButton icon="trash-outline" label={t('draw.clear')} onPress={() => setStrokes([])} disabled={!strokes.length} color="#111" />
          </View>
          <IconButton
            icon="checkmark"
            label={t('common.done')}
            variant="accent"
            onPress={() => (strokes.length ? onSave({ strokes, ...canvas }) : onClose())}
          />
        </View>

        <View style={styles.paper} onLayout={onLayout}>
          <View style={StyleSheet.absoluteFill} {...responder.panHandlers}>
            <Svg width="100%" height="100%" pointerEvents="none">
              {all.map((s, i) => (
                <Path
                  key={i}
                  d={s.d}
                  stroke={s.color}
                  strokeWidth={s.width}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform={`scale(${scale})`}
                />
              ))}
            </Svg>
          </View>
        </View>

        <View style={styles.bar}>
          {INKS.map((c) => (
            <Pressable
              key={c}
              onPress={() => {
                setColor(c);
                setEraser(false);
              }}
              accessibilityRole="button"
              accessibilityLabel={c}
              style={[styles.ink, { backgroundColor: c }, !eraser && color === c && styles.inkOn]}
            />
          ))}
        </View>
        <View style={styles.bar}>
          <View style={styles.group}>
            {SIZES.map((s) => (
              <Pressable key={s} onPress={() => setSize(s)} accessibilityRole="button" accessibilityLabel={`${s}`} style={[styles.size, size === s && styles.sizeOn]}>
                <View style={{ width: s + 4, height: s + 4, borderRadius: s, backgroundColor: '#111' }} />
              </Pressable>
            ))}
          </View>
          <IconButton icon={eraser ? 'bandage' : 'bandage-outline'} label={t('draw.eraser')} onPress={() => setEraser((v) => !v)} variant={eraser ? 'accent' : 'plain'} color={eraser ? '#FFFFFF' : '#111'} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#EDEDED', paddingHorizontal: 12, gap: 10 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  group: { flexDirection: 'row', gap: 8 },
  paper: { flex: 1, backgroundColor: PAPER, borderRadius: 16, overflow: 'hidden' },
  ink: { width: 40, height: 40, borderRadius: 20 },
  inkOn: { borderWidth: 4, borderColor: '#BDBDBD' },
  size: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sizeOn: { backgroundColor: '#FFFFFF' },
});
