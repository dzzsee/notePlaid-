// Examen final de una rutina de estudio y análisis de los resultados.
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Hourglass, useEstimatedProgress } from '../../../../../../components/Hourglass';
import { Card, EmptyState, Page, PrimaryButton, ScreenHeader, SectionLabel } from '../../../../../../components/ui';
import { useI18n } from '../../../../../../lib/i18n';
import { analyzeExam, createExam, useStudyPlans } from '../../../../../../lib/study/study';
import { radius } from '../../../../../../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../../../../../../lib/theme-context';

export default function ExamScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t, lang } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { get, update } = useStudyPlans();
  const plan = get(id);
  const [answers, setAnswers] = useState<Record<number, number | string>>({});
  const [busy, setBusy] = useState<'create' | 'grade' | null>(null);
  const progress = useEstimatedProgress(busy !== null, busy === 'create' ? 35000 : 20000);
  const requested = useRef(false);

  const load = async () => {
    if (!plan) return;
    setBusy('create');
    try {
      update(id, { quiz: await createExam(plan, lang), analysis: null });
      setAnswers({});
    } catch (e) {
      Alert.alert(t('study.failed'), e instanceof Error ? e.message : t('common.tryAgain'));
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    if (plan && !plan.quiz && !requested.current) {
      requested.current = true;
      load();
    }
  }, [plan]);

  if (!plan) {
    return (
      <Page>
        <ScreenHeader title={t('study.exam')} back />
        <EmptyState icon="alert-circle-outline" title={t('study.gone')} />
      </Page>
    );
  }

  const quiz = plan.quiz ?? [];
  const result = plan.analysis;
  const complete = quiz.length > 0 && quiz.every((q, i) => (q.type === 'open' ? String(answers[i] ?? '').trim() : answers[i] !== undefined));

  const grade = async () => {
    setBusy('grade');
    try {
      update(id, { analysis: await analyzeExam(quiz, quiz.map((_, i) => answers[i]), lang) });
    } catch (e) {
      Alert.alert(t('study.failed'), e instanceof Error ? e.message : t('common.tryAgain'));
    } finally {
      setBusy(null);
    }
  };

  const tone = (score: number) => (score >= 70 ? colors.success : score >= 40 ? '#C98A00' : colors.danger);

  return (
    <Page edges={['top', 'bottom']}>
      <ScreenHeader title={t('study.exam')} subtitle={plan.title} back />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        {busy ? (
          <View style={styles.busy}>
            <Hourglass progress={progress} size={48} color={colors.text} />
            <Text style={styles.muted}>{busy === 'create' ? t('study.writingExam') : t('study.grading')}</Text>
          </View>
        ) : result ? (
          <>
            <Card style={styles.scoreCard}>
              <Text style={[styles.score, { color: tone(result.score) }]}>{result.score}%</Text>
              <Text style={styles.body}>{result.feedback}</Text>
            </Card>
            <SectionLabel icon="stats-chart-outline">{t('study.byTopic')}</SectionLabel>
            {result.topics.map((tp, i) => (
              <Card key={i} style={styles.topic}>
                <View style={styles.topicHead}>
                  <Text style={styles.topicTitle}>{tp.topic}</Text>
                  <Text style={[styles.topicScore, { color: tone(tp.score) }]}>{tp.score}%</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${tp.score}%`, backgroundColor: tone(tp.score) }]} />
                </View>
                <Text style={styles.muted}>{tp.comment}</Text>
              </Card>
            ))}
            {result.nextSteps.length ? (
              <>
                <SectionLabel icon="footsteps-outline">{t('study.nextSteps')}</SectionLabel>
                <Card style={styles.topic}>
                  {result.nextSteps.map((s, i) => (
                    <Text key={i} style={styles.body}>
                      • {s}
                    </Text>
                  ))}
                </Card>
              </>
            ) : null}
            <PrimaryButton label={t('study.retry')} icon="refresh" onPress={load} style={{ marginTop: 16 }} />
          </>
        ) : quiz.length ? (
          <>
            {quiz.map((q, i) => (
              <Card key={i} style={styles.question}>
                <Text style={styles.topicTitle}>
                  {i + 1}. {q.question}
                </Text>
                {q.type === 'choice' ? (
                  q.options?.map((o, j) => {
                    const on = answers[i] === j;
                    return (
                      <Pressable
                        key={j}
                        onPress={() => setAnswers((a) => ({ ...a, [i]: j }))}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        style={[styles.option, on && styles.optionOn]}
                      >
                        <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={18} color={colors.text} />
                        <Text style={[styles.body, { flex: 1 }]}>{o}</Text>
                      </Pressable>
                    );
                  })
                ) : (
                  <TextInput
                    value={String(answers[i] ?? '')}
                    onChangeText={(v) => setAnswers((a) => ({ ...a, [i]: v }))}
                    placeholder={t('study.yourAnswer')}
                    placeholderTextColor={colors.muted}
                    multiline
                    textAlignVertical="top"
                    style={styles.input}
                  />
                )}
              </Card>
            ))}
            <PrimaryButton label={t('study.grade')} icon="checkmark-done" onPress={grade} disabled={!complete} />
          </>
        ) : (
          <PrimaryButton label={t('study.takeExam')} icon="ribbon-outline" onPress={load} />
        )}
      </ScrollView>
    </Page>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    pad: { paddingVertical: 8, paddingBottom: 40, gap: 10 },
    busy: { alignItems: 'center', gap: 16, marginTop: 80 },
    muted: { fontSize: 13, lineHeight: 19, color: colors.muted, textAlign: 'left' },
    body: { fontSize: 15, lineHeight: 22, color: colors.text },
    scoreCard: { alignItems: 'center', gap: 8 },
    score: { fontSize: 56, fontWeight: '800' },
    topic: { gap: 8 },
    topicHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
    topicTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
    topicScore: { fontSize: 15, fontWeight: '800' },
    track: { height: 6, borderRadius: 3, backgroundColor: colors.subtle, overflow: 'hidden' },
    fill: { height: 6 },
    question: { gap: 8 },
    option: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
    optionOn: { borderColor: colors.text, borderWidth: 2 },
    input: { minHeight: 90, backgroundColor: colors.background, borderRadius: radius.md, padding: 12, fontSize: 15, color: colors.text },
  });
