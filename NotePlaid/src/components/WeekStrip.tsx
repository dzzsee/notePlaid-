// Tira semanal para elegir un día; marca los días con recordatorios.
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dayKey, dayLabel, sameDay, weekOf } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useResponsive, type Responsive } from '../lib/responsive';
import { radius } from '../lib/theme';
import { useColors, type Palette } from '../lib/theme-context';

type Props = {
  selected: Date;
  onSelect: (d: Date) => void;
  /** Claves de día (ver `dayKey`) que tienen un recordatorio activo. */
  marked?: Set<string>;
};

export function WeekStrip({ selected, onSelect, marked }: Props) {
  const colors = useColors();
  const r = useResponsive();
  const { lang } = useI18n();
  const styles = useMemo(() => makeStyles(colors, r), [colors, r]);
  const today = new Date();
  const days = weekOf(selected);

  return (
    <View style={styles.row}>
      {days.map((d) => {
        const isSelected = sameDay(d, selected);
        const isToday = sameDay(d, today);
        const hasReminder = marked?.has(dayKey(d));
        return (
          <Pressable
            key={d.toISOString()}
            onPress={() => onSelect(d)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${dayLabel(d, lang)} ${d.getDate()}`}
            style={[styles.day, isToday && !isSelected && styles.today, isSelected && styles.daySelected]}
          >
            <Text style={[styles.label, isSelected && styles.textSelected]}>{dayLabel(d, lang)}</Text>
            <Text style={[styles.num, isSelected && styles.textSelected]}>{d.getDate()}</Text>
            <View style={[styles.dot, hasReminder && (isSelected ? styles.dotSelected : styles.dotVisible)]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: Palette, r: Responsive) =>
  StyleSheet.create({
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: 4, marginVertical: r.vh(1.2) },
    day: {
      flex: 1,
      maxWidth: r.scale(58),
      alignItems: 'center',
      paddingTop: r.scale(8),
      paddingBottom: r.scale(6),
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    today: { borderColor: colors.text },
    daySelected: { backgroundColor: colors.accent, borderColor: colors.accent },
    label: { fontSize: 11, fontWeight: '600', color: colors.muted, marginBottom: 3 },
    num: { fontSize: r.scale(17), color: colors.text, fontWeight: '700' },
    textSelected: { color: colors.onAccent },
    dot: { width: 5, height: 5, borderRadius: 3, marginTop: 4, backgroundColor: 'transparent' },
    dotVisible: { backgroundColor: colors.danger },
    dotSelected: { backgroundColor: colors.onAccent },
  });
