// Calendario mensual para elegir un día; marca los días con recordatorios.
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dayKey, monthLabel, sameDay, weekdayLetters } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useResponsive, type Responsive } from '../lib/responsive';
import { radius } from '../lib/theme';
import { useColors, type Palette } from '../lib/theme-context';
import { IconButton } from './ui';

type Props = {
  selected: Date;
  onSelect: (d: Date) => void;
  /** Claves de día (ver `dayKey`) que tienen un recordatorio activo. */
  marked?: Set<string>;
};

/** Crea 6 semanas (42 celdas) empezando en domingo, que cubren `month`. */
function monthCells(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export function MonthGrid({ selected, onSelect, marked }: Props) {
  const colors = useColors();
  const r = useResponsive();
  const { lang, t } = useI18n();
  const styles = useMemo(() => makeStyles(colors, r), [colors, r]);
  const today = new Date();
  // El mes que se ve puede ser distinto del día seleccionado mientras se navega.
  const [visible, setVisible] = useState(new Date(selected.getFullYear(), selected.getMonth(), 1));
  const cells = monthCells(visible);
  const shift = (months: number) => setVisible((v) => new Date(v.getFullYear(), v.getMonth() + months, 1));

  return (
    <View style={styles.card}>
      <View style={styles.nav}>
        <IconButton icon="chevron-back" label={t('calendar.prev')} onPress={() => shift(-1)} size={34} />
        <Text style={styles.title}>{monthLabel(visible, lang)}</Text>
        <IconButton icon="chevron-forward" label={t('calendar.next')} onPress={() => shift(1)} size={34} />
      </View>

      <View style={styles.weekdays}>
        {weekdayLetters(lang).map((w, i) => (
          <Text key={i} style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((d) => {
          const inMonth = d.getMonth() === visible.getMonth();
          const isSelected = sameDay(d, selected);
          const isToday = sameDay(d, today);
          const hasReminder = marked?.has(dayKey(d));
          return (
            <Pressable
              key={d.toISOString()}
              onPress={() => onSelect(d)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={styles.cell}
            >
              <View style={[styles.circle, isToday && !isSelected && styles.circleToday, isSelected && styles.circleSelected]}>
                <Text style={[styles.num, !inMonth && styles.outside, isSelected && styles.numSelected]}>{d.getDate()}</Text>
              </View>
              <View style={[styles.dot, hasReminder && styles.dotVisible]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (colors: Palette, r: Responsive) =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 10 },
    nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    title: { fontSize: 15, color: colors.text, fontWeight: '700' },
    weekdays: { flexDirection: 'row' },
    weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600', color: colors.muted, marginBottom: 4 },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 },
    circle: { width: r.scale(34), height: r.scale(34), borderRadius: r.scale(17), alignItems: 'center', justifyContent: 'center' },
    circleToday: { borderWidth: 1.5, borderColor: colors.text },
    circleSelected: { backgroundColor: colors.accent },
    num: { fontSize: 14, fontWeight: '500', color: colors.text },
    numSelected: { color: colors.onAccent, fontWeight: '700' },
    outside: { color: colors.muted, opacity: 0.5 },
    dot: { width: 4, height: 4, borderRadius: 2, marginTop: 1, backgroundColor: 'transparent' },
    dotVisible: { backgroundColor: colors.danger },
  });
