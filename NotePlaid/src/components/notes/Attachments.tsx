// Adjuntos de una nota: dibujos e ilustraciones generadas con IA.
import { Image, Modal, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useState } from 'react';
import { generateIllustration, mediaFile } from '../../lib/ai/media';
import { useI18n } from '../../lib/i18n';
import type { Attachment } from '../../lib/types';
import { Hourglass, useEstimatedProgress } from '../Hourglass';
import { IconButton, PrimaryButton } from '../ui';
import { DrawingView } from './Drawing';

type ListProps = {
  attachments: Attachment[];
  onEditDrawing: (a: Extract<Attachment, { type: 'drawing' }>) => void;
  onRemove: (a: Attachment) => void;
};

/** Dibujos e ilustraciones que se muestran bajo el texto de la nota. */
export function AttachmentList({ attachments, onEditDrawing, onRemove }: ListProps) {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const size = Math.min(width, 640) - 44;
  return (
    <View style={styles.list}>
      {attachments.map((a) => (
        <View key={a.id} style={[styles.item, { width: size }]}>
          {a.type === 'drawing' ? (
            <Pressable onPress={() => onEditDrawing(a)} accessibilityRole="button" accessibilityLabel={t('draw.edit')}>
              <DrawingView strokes={a.strokes} width={a.width} height={a.height} displayWidth={size} />
            </Pressable>
          ) : (
            <Image source={{ uri: mediaFile(a.path).uri }} style={{ width: size, height: size }} accessibilityLabel={a.prompt} />
          )}
          <View style={styles.remove}>
            <IconButton icon="close" label={t('common.delete')} onPress={() => onRemove(a)} size={32} color="#111" />
          </View>
        </View>
      ))}
    </View>
  );
}

type PromptProps = {
  initial: string;
  onCreated: (path: string, prompt: string) => void;
  onClose: () => void;
};

/** Pregunta qué ilustrar y lo genera. Móntalo solo mientras está abierto. */
export function IllustrationPrompt({ initial, onCreated, onClose }: PromptProps) {
  const { t } = useI18n();
  const [idea, setIdea] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const progress = useEstimatedProgress(busy, 12000);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      onCreated(await generateIllustration(idea.trim()), idea.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.tryAgain'));
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <View style={styles.head}>
            <Text style={styles.title}>{t('illustration.title')}</Text>
            <IconButton icon="close" label={t('common.cancel')} onPress={onClose} size={34} color="#111" variant="plain" />
          </View>
          <TextInput
            value={idea}
            onChangeText={setIdea}
            placeholder={t('illustration.placeholder')}
            placeholderTextColor="#888"
            multiline
            autoFocus
            editable={!busy}
            style={styles.input}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {busy ? (
            <View style={styles.busy}>
              <Hourglass progress={progress} size={28} color="#111" />
              <Text style={styles.busyText}>{t('illustration.creating')}</Text>
            </View>
          ) : (
            <PrimaryButton label={t('illustration.create')} icon="sparkles" onPress={create} disabled={!idea.trim()} />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, marginTop: 16 },
  item: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  remove: { position: 'absolute', top: 8, right: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 20 },
  dialog: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, fontWeight: '700', color: '#111' },
  input: { minHeight: 80, backgroundColor: '#F4F4F4', borderRadius: 12, padding: 12, fontSize: 16, color: '#111', textAlignVertical: 'top' },
  error: { fontSize: 13, color: '#D64545' },
  busy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, height: 50 },
  busyText: { fontSize: 14, color: '#111' },
});
