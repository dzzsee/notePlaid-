// Fila de chips para filtrar notas por categoría.
import { ScrollView, StyleSheet } from 'react-native';
import { useI18n, type StringKey } from '../lib/i18n';
import { categories } from '../lib/theme';
import type { CategoryId } from '../lib/types';
import { Chip } from './ui';

type Props = {
  value: CategoryId | 'all';
  onChange: (v: CategoryId | 'all') => void;
  /** Número de notas por id de categoría, más "all". */
  counts?: Record<string, number>;
};

export function CategoryChips({ value, onChange, counts }: Props) {
  const { t } = useI18n();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <Chip label={t('category.all')} icon="apps-outline" active={value === 'all'} onPress={() => onChange('all')} count={counts?.all} />
      {categories.map((c) => (
        <Chip
          key={c.id}
          label={t(`category.${c.id}` as StringKey)}
          icon={c.icon}
          active={value === c.id}
          onPress={() => onChange(c.id)}
          count={counts?.[c.id]}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 4 },
});
