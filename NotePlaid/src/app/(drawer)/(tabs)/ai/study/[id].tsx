// Sesión de estudio: temporizador Pomodoro por bloques, con pódcast opcional por bloque.
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { BlockPodcast } from '../../../../../components/BlockPodcast';
import { Card, Chip, EmptyState, IconButton, Page, PrimaryButton, ScreenHeader, SectionLabel } from '../../../../../components/ui';
import { clock } from '../../../../../lib/format';
import { useI18n } from '../../../../../lib/i18n';
import { breakAfter, useStudyPlans } from '../../../../../lib/study/study';
import { usePomodoro } from '../../../../../lib/study/use-pomodoro';
import { radius } from '../../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../../lib/theme-context';

const R = 78;
const C = 2 * Math.PI * R;

export default function StudyPlanScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { get, update } = useStudyPlans();
  const plan = get(id);
  const [index, setIndex] = useState(() => Math.max(0, plan?.blocks.findIndex((b) => !b.done) ?? 0));
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});

  const markDone = (i: number) => update(id, (p) => ({ blocks: p.blocks.map((b, j) => (j === i ? { ...b, done: true } : b)) }));

  const timer = usePomodoro((phase) => {
    Vibration.vibrate(600);
    if (!plan) return;
    if (phase === 'focus') {
      markDone(index);
      const minutes = breakAfter(index);
      Alert.alert(t('study.focusDone'), t('study.takeBreak', { n: minutes }), [
        { text: t('study.skip'), onPress: () => goNext() },
        { text: t('study.startBreak'), onPress: () => timer.start('break', minutes, t('study.breakOver')) },
      ]);
    } else {
      goNext();
      Alert.alert(t('study.breakOver'));
    }
  });

  const goNext = () => {
    setIndex((i) => Math.min(i + 1, (plan?.blocks.length ?? 1) - 1));
    setFlipped({});
  };

  if (!plan) {
    return (
      <Page>
        <ScreenHeader title={t('study.title')} back />
        <EmptyState icon="alert-circle-outline" title={t('study.gone')} />
      </Page>
    );
  }

  const block = plan.blocks[Math.min(index, plan.blocks.length - 1)];
  const idle = timer.total === 0;
  const shown = idle ? plan.focusMin * 60 : timer.remaining;
  const fraction = idle ? 0 : 1 - timer.remaining / timer.total;
  const ringColor = timer.phase === 'break' ? colors.success : colors.accent;
  const allDone = plan.blocks.every((b) => b.done);

  return (
    <Page edges={['top', 'bottom']}>
      <ScreenHeader title={plan.title} back />
      <ScrollView contentContainerStyle={styles.pad} showsVerticalScrollIndicator={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {plan.blocks.map((b, i) => (
            <Chip
              key={i}
              label={`${i + 1}`}
              icon={b.done ? 'checkmark-circle' : 'timer-outline'}
              active={i === index}
              onPress={() => {
                timer.reset();
                setIndex(i);
                setFlipped({});
              }}
            />
          ))}
        </ScrollView>

        <Card style={styles.timerCard}>
          <View style={styles.ring}>
            <Svg width={180} height={180}>
              <Circle cx={90} cy={90} r={R} stroke={colors.subtle} strokeWidth={12} fill="none" />
              <Circle
                cx={90}
                cy={90}
                r={R}
                stroke={ringColor}
                strokeWidth={12}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${C} ${C}`}
                strokeDashoffset={C * (1 - fraction)}
                transform="rotate(-90 90 90)"
              />
            </Svg>
            <View style={styles.ringText}>
              <Text style={styles.time}>{clock(shown)}</Text>
              <Text style={styles.phase}>{timer.phase === 'break' && !idle ? t('study.break') : t('study.focusLabel')}</Text>
            </View>
          </View>
          <View style={styles.controls}>
            <IconButton icon="refresh" label={t('common.reset')} onPress={timer.reset} size={46} disabled={idle} />
            <IconButton
              icon={timer.running ? 'pause' : 'play'}
              label={timer.running ? t('study.pause') : t('study.start')}
              variant="accent"
              size={64}
              onPress={() => {
                if (timer.running) timer.pause();
                else if (idle) timer.start('focus', plan.focusMin, t('study.focusDone'));
                else timer.resume(timer.phase === 'focus' ? t('study.focusDone') : t('study.breakOver'));
              }}
            />
            <IconButton
              icon="checkmark"
              label={t('study.markDone')}
              size={46}
              onPress={() => {
                timer.reset();
                markDone(index);
                goNext();
              }}
            />
          </View>
        </Card>

        <SectionLabel icon="book-outline">{`${index + 1}. ${block.title}`}</SectionLabel>
        <Card style={styles.material}>
          {block.goal ? <Text style={styles.goal}>{block.goal}</Text> : null}
          <Text style={styles.body} selectable>
            {block.material}
          </Text>
        </Card>

        {block.podcastId ? (
          <>
            <SectionLabel icon="headset-outline">{t('study.listen')}</SectionLabel>
            <BlockPodcast key={block.podcastId} id={block.podcastId} />
          </>
        ) : null}

        {block.keyPoints.length ? (
          <>
            <SectionLabel icon="key-outline">{t('study.keyPoints')}</SectionLabel>
            <Card style={styles.material}>
              {block.keyPoints.map((k, i) => (
                <View key={i} style={styles.point}>
                  <Ionicons name="checkmark" size={16} color={colors.success} />
                  <Text style={[styles.body, { flex: 1 }]}>{k}</Text>
                </View>
              ))}
            </Card>
          </>
        ) : null}

        {block.flashcards.length ? (
          <>
            <SectionLabel icon="albums-outline">{t('study.flashcards')}</SectionLabel>
            {block.flashcards.map((f, i) => (
              <Pressable
                key={i}
                onPress={() => setFlipped((v) => ({ ...v, [i]: !v[i] }))}
                accessibilityRole="button"
                style={[styles.flash, flipped[i] && styles.flashBack]}
              >
                <Text style={[styles.flashText, flipped[i] && styles.flashTextBack]}>{flipped[i] ? f.back : f.front}</Text>
                <Ionicons name="sync" size={16} color={flipped[i] ? colors.onAccent : colors.muted} />
              </Pressable>
            ))}
          </>
        ) : null}

        {block.activity ? (
          <>
            <SectionLabel icon="bulb-outline">{t('study.activity')}</SectionLabel>
            <Card>
              <Text style={styles.body}>{block.activity}</Text>
            </Card>
          </>
        ) : null}

        <PrimaryButton
          label={plan.analysis ? t('study.seeResult') : t('study.takeExam')}
          icon="ribbon-outline"
          onPress={() => {
            timer.reset();
            router.push(`/ai/study/exam/${plan.id}`);
          }}
          style={styles.exam}
        />
        {!allDone && !plan.analysis ? <Text style={styles.hint}>{t('study.examHint')}</Text> : null}
      </ScrollView>
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    pad: { paddingBottom: 40 },
    chips: { gap: 8, paddingVertical: 4 },
    timerCard: { alignItems: 'center', gap: 16, marginTop: 10 },
    ring: { width: 180, height: 180 },
    ringText: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    time: { fontSize: 36, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
    phase: { fontSize: 13, fontWeight: '600', color: colors.muted },
    controls: { flexDirection: 'row', alignItems: 'center', gap: 24 },
    material: { gap: 10 },
    goal: { fontSize: 13, fontWeight: '600', color: colors.muted },
    body: { fontSize: 15, lineHeight: 23, color: colors.text },
    point: { flexDirection: 'row', gap: 8 },
    flash: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 64,
      padding: 14,
      marginBottom: 8,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    flashBack: { backgroundColor: colors.accent, borderColor: colors.accent },
    flashText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
    flashTextBack: { color: colors.onAccent, fontWeight: '500' },
    exam: { marginTop: 20 },
    hint: { fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 8 },
  });
