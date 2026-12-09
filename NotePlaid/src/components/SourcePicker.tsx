// Selector del material de partida (temas, archivos y biblioteca) para estudio y pódcast.
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { pickSourceFiles, type SourceFile } from '../lib/files';
import { useI18n } from '../lib/i18n';
import { radius } from '../lib/theme';
import { useColors, useThemedStyles, type Palette } from '../lib/theme-context';

type Props = {
  topics: string;
  onTopics: (v: string) => void;
  files: SourceFile[];
  onFiles: (f: SourceFile[]) => void;
  placeholder: string;
};

/** Caja de "Dime tus temas y adjunta tus archivos", compartida por estudio y pódcast. */
export function SourcePicker({ topics, onTopics, files, onFiles, placeholder }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const [reading, setReading] = useState(false);

  const attach = async () => {
    setReading(true);
    try {
      const result = await pickSourceFiles();
      if (result.files.length) onFiles([...files, ...result.files]);
      if (result.errors.length) Alert.alert(t('source.failed'), result.errors.join('\n'));
    } catch (e) {
      Alert.alert(t('source.failed'), e instanceof Error ? e.message : t('common.tryAgain'));
    } finally {
      setReading(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <TextInput
        value={topics}
        onChangeText={onTopics}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline
        textAlignVertical="top"
        style={styles.input}
      />
      {files.map((f, i) => (
        <View key={`${f.name}-${i}`} style={styles.file}>
          <Ionicons name="document-attach-outline" size={18} color={colors.text} />
          <Text style={styles.fileName} numberOfLines={1}>
            {f.name}
          </Text>
          <Pressable onPress={() => onFiles(files.filter((_, j) => j !== i))} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.delete')}>
            <Ionicons name="close" size={18} color={colors.muted} />
          </Pressable>
        </View>
      ))}
      <Pressable onPress={attach} disabled={reading} style={styles.attach} accessibilityRole="button">
        {reading ? <ActivityIndicator color={colors.text} /> : <Ionicons name="attach" size={20} color={colors.text} />}
        <Text style={styles.attachText}>{reading ? t('source.reading') : t('source.attach')}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: { gap: 8 },
    input: { minHeight: 90, backgroundColor: colors.background, borderRadius: radius.md, padding: 14, fontSize: 16, color: colors.text },
    file: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.subtle, borderRadius: radius.sm, paddingHorizontal: 12, height: 40 },
    fileName: { flex: 1, fontSize: 14, color: colors.text },
    attach: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 46,
      borderRadius: radius.md,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.border,
    },
    attachText: { fontSize: 14, fontWeight: '600', color: colors.text },
  });
