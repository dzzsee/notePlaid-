// Muestra los artefactos de una reunión: resumen, test, infografía y presentación.
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useThemedStyles, type Palette } from '../../lib/theme-context';
import type { Artifact } from '../../lib/ai/types';
import { useResponsive } from '../../lib/responsive';
import { useI18n } from '../../lib/i18n';

type Summary = {
  overview?: string;
  keyPoints?: string[];
  decisions?: string[];
  actionItems?: { task: string; owner: string | null }[];
};
type Quiz = { questions?: { question: string; options: string[]; answerIndex: number; explanation?: string }[] };
type Infographic = { stats?: { value: string; label: string }[]; sections?: { heading: string; points: string[] }[] };
type Presentation = { slides?: { title: string; bullets: string[] }[] };

/** Muestra un artefacto según su tipo. */
export function ArtifactView({ artifact }: { artifact: Artifact }) {
  switch (artifact.kind) {
    case 'summary':
      return <SummaryView data={artifact.content as Summary} />;
    case 'quiz':
      return <QuizView data={artifact.content as Quiz} />;
    case 'infographic':
      return <InfographicView data={artifact.content as Infographic} />;
    case 'presentation':
      return <PresentationView data={artifact.content as Presentation} />;
  }
}

function Bullets({ items }: { items: string[] }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.bullets}>
      {items.map((t, i) => (
        <Text key={i} style={styles.body}>
          • {t}
        </Text>
      ))}
    </View>
  );
}

function SummaryView({ data }: { data: Summary }) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  return (
    <View style={styles.stack}>
      {data.overview ? <Text style={styles.body}>{data.overview}</Text> : null}
      {data.keyPoints?.length ? (
        <>
          <Text style={styles.heading}>{t('artifact.keyPoints')}</Text>
          <Bullets items={data.keyPoints} />
        </>
      ) : null}
      {data.decisions?.length ? (
        <>
          <Text style={styles.heading}>{t('artifact.decisions')}</Text>
          <Bullets items={data.decisions} />
        </>
      ) : null}
      {data.actionItems?.length ? (
        <>
          <Text style={styles.heading}>{t('artifact.actionItems')}</Text>
          <Bullets items={data.actionItems.map((a) => (a.owner ? `${a.task} (${a.owner})` : a.task))} />
        </>
      ) : null}
    </View>
  );
}

function QuizView({ data }: { data: Quiz }) {
  const styles = useThemedStyles(makeStyles);
  // Opción elegida por índice de pregunta; null hasta que se responde.
  const [picked, setPicked] = useState<Record<number, number>>({});
  return (
    <View style={styles.stack}>
      {(data.questions ?? []).map((q, qi) => {
        const choice = picked[qi];
        const answered = choice !== undefined;
        return (
          <View key={qi} style={styles.card}>
            <Text style={styles.heading}>
              {qi + 1}. {q.question}
            </Text>
            {q.options.map((opt, oi) => {
              const isAnswer = oi === q.answerIndex;
              const isChoice = oi === choice;
              return (
                <Pressable
                  key={oi}
                  disabled={answered}
                  onPress={() => setPicked((p) => ({ ...p, [qi]: oi }))}
                  accessibilityRole="button"
                  style={[
                    styles.option,
                    answered && isAnswer && styles.optionRight,
                    answered && isChoice && !isAnswer && styles.optionWrong,
                  ]}
                >
                  <Text style={styles.body}>{opt}</Text>
                </Pressable>
              );
            })}
            {answered && q.explanation ? <Text style={styles.muted}>{q.explanation}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

function InfographicView({ data }: { data: Infographic }) {
  const styles = useThemedStyles(makeStyles);
  const r = useResponsive();
  const tile = (r.contentWidth - 2 * r.gutter - 10) / 2;
  return (
    <View style={styles.stack}>
      <View style={styles.statGrid}>
        {(data.stats ?? []).map((s, i) => (
          <View key={i} style={[styles.stat, { width: tile }]}>
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.muted}>{s.label}</Text>
          </View>
        ))}
      </View>
      {(data.sections ?? []).map((s, i) => (
        <View key={i} style={styles.card}>
          <Text style={styles.heading}>{s.heading}</Text>
          <Bullets items={s.points} />
        </View>
      ))}
    </View>
  );
}

function PresentationView({ data }: { data: Presentation }) {
  const styles = useThemedStyles(makeStyles);
  const r = useResponsive();
  const { width } = useWindowDimensions();
  const slideWidth = Math.min(width - 2 * r.gutter, 560);
  const slides = data.slides ?? [];
  return (
    <FlatList
      data={slides}
      horizontal
      pagingEnabled
      snapToInterval={slideWidth + 12}
      decelerationRate="fast"
      showsHorizontalScrollIndicator={false}
      keyExtractor={(_, i) => String(i)}
      ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
      renderItem={({ item, index }) => (
        <View style={[styles.slide, { width: slideWidth }]}>
          <Text style={styles.slideCount}>
            {index + 1} / {slides.length}
          </Text>
          <Text style={styles.slideTitle}>{item.title}</Text>
          <Bullets items={item.bullets} />
        </View>
      )}
    />
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    stack: { gap: 12 },
    card: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 8 },
    heading: { fontSize: 15, fontWeight: '600', color: colors.text, marginTop: 4 },
    body: { fontSize: 15, lineHeight: 21, color: colors.text },
    muted: { fontSize: 13, lineHeight: 18, color: colors.muted },
    bullets: { gap: 4 },
    option: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10, marginTop: 6 },
    optionRight: { borderColor: colors.success, borderWidth: 2 },
    optionWrong: { borderColor: colors.danger, borderWidth: 2 },
    statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    stat: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border },
    statValue: { fontSize: 24, fontWeight: '700', color: colors.text },
    slide: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 260,
      gap: 10,
    },
    slideCount: { fontSize: 12, color: colors.muted },
    slideTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  });
