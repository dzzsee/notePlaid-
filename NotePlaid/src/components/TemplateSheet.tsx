// Hoja inferior para crear una nota desde una plantilla.
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import type { NoteTemplate } from '../lib/templates';
import { noteColors, radius } from '../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../lib/theme-context';
import { IconButton } from './ui';

type Props = {
  visible: boolean;
  templates: NoteTemplate[];
  onPick: (t: NoteTemplate) => void;
  onClose: () => void;
};

export function TemplateSheet({ visible, templates, onPick, onClose }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.cancel')} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.heading}>{t('template.title')}</Text>
          <IconButton icon="close" label={t('common.cancel')} onPress={onClose} size={34} />
        </View>
        <ScrollView contentContainerStyle={styles.grid}>
          {templates.map((tpl) => (
            <Pressable
              key={tpl.id}
              onPress={() => onPick(tpl)}
              accessibilityRole="button"
              accessibilityLabel={t(tpl.labelKey)}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
            >
              <View style={[styles.iconWrap, { backgroundColor: tpl.color ? noteColors[tpl.color] : colors.subtle }]}>
                <Ionicons name={tpl.icon} size={22} color={tpl.color ? '#111' : colors.text} />
              </View>
              <Text style={styles.label}>{t(tpl.labelKey)}</Text>
              <Text style={styles.description} numberOfLines={2}>
                {t(tpl.descKey)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '80%' },
    handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginTop: 8 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
    heading: { fontSize: 20, fontWeight: '700', color: colors.text },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 },
    card: {
      width: '48.5%',
      padding: 14,
      borderRadius: radius.lg,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 6,
    },
    iconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    label: { fontSize: 15, fontWeight: '700', color: colors.text },
    description: { fontSize: 12, lineHeight: 16, color: colors.muted },
  });
