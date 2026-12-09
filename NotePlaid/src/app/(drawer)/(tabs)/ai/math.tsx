// Modo matemáticas: resuelve un ejercicio paso a paso, desde texto o foto, y dibuja su gráfica.
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { GraphView } from '../../../../components/math/GraphView';
import { Card, IconButton, Page, PrimaryButton, ScreenHeader, SectionLabel } from '../../../../components/ui';
import { formatDateTime } from '../../../../lib/format';
import { useI18n } from '../../../../lib/i18n';
import { pickExercisePhoto, readExerciseFromPhoto } from '../../../../lib/math/photo';
import { solveProblem, type Solution } from '../../../../lib/math/solver';
import { useResponsive } from '../../../../lib/responsive';
import { radius } from '../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../lib/theme-context';

const HISTORY_KEY = 'noteplaid:math:v1';
const HISTORY_MAX = 20;

export default function MathScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const r = useResponsive();
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState<'reading' | 'solving' | null>(null);
  const [current, setCurrent] = useState<Solution | null>(null);
  const [history, setHistory] = useState<Solution[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(HISTORY_KEY).then((raw) => raw && setHistory(JSON.parse(raw) as Solution[]));
  }, []);

  const save = (list: Solution[]) => {
    setHistory(list);
    AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  };

  const solve = async (text = input) => {
    const exercise = text.trim();
    if (!exercise || busy) return;
    setBusy('solving');
    try {
      const solution = await solveProblem(exercise);
      setCurrent(solution);
      save([solution, ...history].slice(0, HISTORY_MAX));
    } catch (e) {
      Alert.alert(t('math.failed'), e instanceof Error ? e.message : t('common.tryAgain'));
    } finally {
      setBusy(null);
    }
  };

  // Foto → el modelo de visión la transcribe → el texto llega a la caja para que el usuario lo revise.
  const fromPhoto = async (source: 'camera' | 'library') => {
    if (busy) return;
    try {
      const shot = await pickExercisePhoto(source);
      if (shot.status === 'denied') {
        Alert.alert(t('math.readFailed'), t('math.photoDenied'));
        return;
      }
      if (shot.status !== 'ok') return;
      setPhoto(shot.uri);
      setBusy('reading');
      const text = await readExerciseFromPhoto(shot.base64);
      setInput(text);
      setBusy(null);
      if (text) await solve(text);
    } catch (e) {
      setBusy(null);
      Alert.alert(t('math.readFailed'), e instanceof Error ? e.message : t('common.tryAgain'));
    }
  };

  const open = (s: Solution) => {
    setCurrent(s);
    setInput(s.problem);
    setPhoto(null);
  };

  const clearAll = () => {
    setInput('');
    setPhoto(null);
    setCurrent(null);
  };

  const graphWidth = r.contentWidth - 2 * r.gutter - 34;

  return (
    <Page edges={['top']}>
      <ScreenHeader title={t('math.title')} back right={input || photo ? <IconButton icon="refresh" label={t('math.clear')} onPress={clearAll} /> : null} />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Card>
          <View style={styles.inputHeader}>
            <View style={styles.iconBadge}>
              <Ionicons name="calculator" size={20} color={colors.onAccent} />
            </View>
            <Text style={styles.hint}>{t('math.photoHint')}</Text>
          </View>

          {photo ? <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" /> : null}

          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t('math.placeholder')}
            placeholderTextColor={colors.muted}
            multiline
            style={styles.input}
            editable={!busy}
            textAlignVertical="top"
          />

          <View style={styles.photoRow}>
            <Pressable onPress={() => fromPhoto('camera')} disabled={!!busy} style={styles.photoBtn} accessibilityRole="button">
              <Ionicons name="camera-outline" size={20} color={colors.text} />
              <Text style={styles.photoText}>{t('math.camera')}</Text>
            </Pressable>
            <Pressable onPress={() => fromPhoto('library')} disabled={!!busy} style={styles.photoBtn} accessibilityRole="button">
              <Ionicons name="image-outline" size={20} color={colors.text} />
              <Text style={styles.photoText}>{t('math.gallery')}</Text>
            </Pressable>
          </View>

          {busy ? (
            <View style={styles.busy}>
              <ActivityIndicator color={colors.text} />
              <Text style={styles.busyText}>{busy === 'reading' ? t('math.reading') : t('math.solving')}</Text>
            </View>
          ) : (
            <PrimaryButton label={t('math.solve')} icon="sparkles" onPress={() => solve()} disabled={!input.trim()} />
          )}
        </Card>

        {current ? (
          <>
            <SectionLabel icon="footsteps-outline">{`${t('math.steps')} · ${current.topic}`}</SectionLabel>
            {current.steps.map((s, i) => (
              <View key={i} style={styles.step}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{i + 1}</Text>
                </View>
                <View style={styles.stepBody}>
                  <Text style={styles.stepTitle}>{s.title}</Text>
                  {s.math ? <Text style={styles.math}>{s.math}</Text> : null}
                  {s.explanation ? <Text style={styles.body}>{s.explanation}</Text> : null}
                </View>
              </View>
            ))}

            {current.finalAnswer ? (
              <View style={styles.answer}>
                <Ionicons name="checkmark-circle" size={22} color={colors.onAccent} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.answerLabel}>{t('math.answer')}</Text>
                  <Text style={styles.answerText}>{current.finalAnswer}</Text>
                </View>
              </View>
            ) : null}

            {current.graph ? (
              <>
                <SectionLabel icon="analytics-outline">{t('math.graph')}</SectionLabel>
                <Card>
                  <GraphView graph={current.graph} width={graphWidth} />
                </Card>
              </>
            ) : null}
          </>
        ) : null}

        {history.length > 0 ? (
          <>
            <SectionLabel icon="time-outline" right={<Text style={styles.small}>{t('math.removeHint')}</Text>}>
              {t('math.recent')}
            </SectionLabel>
            {history.map((h) => (
              <Pressable
                key={h.id}
                onPress={() => open(h)}
                onLongPress={() => save(history.filter((x) => x.id !== h.id))}
                accessibilityRole="button"
                style={({ pressed }) => [styles.historyRow, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="calculator-outline" size={18} color={colors.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyText} numberOfLines={1}>
                    {h.problem}
                  </Text>
                  <Text style={styles.small}>{formatDateTime(h.solvedAt)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </Pressable>
            ))}
          </>
        ) : null}
      </ScrollView>
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    pad: { paddingBottom: 48, paddingTop: 4 },
    inputHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
    iconBadge: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
    hint: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.muted },
    photo: { width: '100%', height: 180, borderRadius: radius.md, marginBottom: 10, backgroundColor: colors.subtle },
    input: {
      minHeight: 100,
      backgroundColor: colors.background,
      borderRadius: radius.md,
      padding: 14,
      fontSize: 16,
      lineHeight: 22,
      color: colors.text,
    },
    photoRow: { flexDirection: 'row', gap: 10, marginVertical: 12 },
    photoBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 46,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    photoText: { fontSize: 15, fontWeight: '600', color: colors.text },
    busy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 50 },
    busyText: { fontSize: 15, color: colors.text },
    step: { flexDirection: 'row', gap: 12, marginBottom: 12 },
    stepNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
    stepNumText: { color: colors.onAccent, fontWeight: '700', fontSize: 13 },
    stepBody: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 6 },
    stepTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    math: {
      fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
      fontSize: 15,
      color: colors.text,
      backgroundColor: colors.subtle,
      padding: 10,
      borderRadius: radius.sm,
    },
    body: { fontSize: 14, lineHeight: 21, color: colors.text },
    answer: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.accent, borderRadius: radius.lg, padding: 16, marginTop: 4 },
    answerLabel: { fontSize: 12, fontWeight: '600', color: colors.onAccent, opacity: 0.8 },
    answerText: { fontSize: 18, fontWeight: '800', color: colors.onAccent },
    historyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      marginBottom: 8,
    },
    historyText: { fontSize: 15, color: colors.text },
    small: { fontSize: 12, color: colors.muted },
  });
