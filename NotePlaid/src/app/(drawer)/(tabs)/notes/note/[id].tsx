// Editor de una nota: texto o lista, dibujos, ilustraciones, recordatorio, categoría y exportación.
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { newId } from '../../../../../lib/collection';
import { exportNote, type ExportFormat } from '../../../../../lib/export';
import { formatReminder, shortDate } from '../../../../../lib/format';
import { newIdea, useIdeas } from '../../../../../lib/ideas/ideas';
import { useI18n, type StringKey } from '../../../../../lib/i18n';
import { checklistToText, textToChecklist, useNotes } from '../../../../../lib/notes-store';
import {
  cancelReminder,
  ensureNotificationPermission,
  presetTime,
  reminderPresets,
  scheduleReminder,
  type ReminderPreset,
} from '../../../../../lib/reminders';
import { categories, categoryIcon, noteColors, radius, type IconName } from '../../../../../lib/theme';
import type { Attachment, ChecklistItem, NoteColor, NotePatch } from '../../../../../lib/types';
import { AttachmentList, IllustrationPrompt } from '../../../../../components/notes/Attachments';
import { DrawingPad } from '../../../../../components/notes/Drawing';
import { deleteMedia } from '../../../../../lib/ai/media';

const COLOR_IDS = Object.keys(noteColors) as NoteColor[];
const SAVE_DELAY_MS = 700;

// El editor siempre está sobre un color pastel, así que su tinta es oscura en ambos temas.
const INK = '#111111';
const INK_SOFT = 'rgba(17,17,17,0.55)';
const GLASS = 'rgba(255,255,255,0.55)';
const GLASS_STRONG = 'rgba(255,255,255,0.85)';

type Draft = { title: string; body: string; checklist: ChecklistItem[] | null };
type Panel = 'reminder' | 'color' | 'category' | null;
type DrawingAttachment = Extract<Attachment, { type: 'drawing' }>;

export default function NoteEditor() {
  const { t, lang } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready, getNote, updateNote, deleteForever } = useNotes();
  const { add: addIdea } = useIdeas();
  const note = ready ? getNote(id) : undefined;

  const [draft, setDraft] = useState<Draft | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  // 'new' abre un bloc vacío; un adjunto lo abre para editarlo.
  const [pad, setPad] = useState<'new' | DrawingAttachment | null>(null);
  const [illustrating, setIllustrating] = useState(false);
  // Se lee al desmontar: una nota que solo tiene un dibujo o una imagen no está vacía.
  const hasAttachments = useRef(false);
  hasAttachments.current = (note?.attachments.length ?? 0) > 0;

  // Los cambios de texto se guardan con retardo; `pending` guarda lo que falta por guardar.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<NotePatch | null>(null);
  // Último borrador, legible desde la limpieza al desmontar sin closures obsoletos.
  const latest = useRef<Draft | null>(null);

  const setDraftBoth = (next: Draft) => {
    latest.current = next;
    setDraft(next);
  };

  useEffect(() => {
    if (note && latest.current === null) setDraftBoth({ title: note.title, body: note.body, checklist: note.checklist });
  }, [note]);

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (pending.current) {
      updateNote(id, pending.current);
      pending.current = null;
    }
  };

  const scheduleSave = (patch: NotePatch) => {
    pending.current = { ...pending.current, ...patch };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  // Las notas vacías que quedan se borran al cerrar el editor.
  useEffect(() => {
    return () => {
      const d = latest.current;
      flush();
      if (d && !hasAttachments.current && !d.title.trim() && !d.body.trim() && (!d.checklist || d.checklist.every((i) => !i.text.trim()))) deleteForever(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!note || !draft) return <SafeAreaView style={styles.safe} />;

  const togglePanel = (p: Panel) => setPanel((cur) => (cur === p ? null : p));

  const toggleChecklistMode = () => {
    flush();
    if (draft.checklist) {
      const body = checklistToText(draft.checklist);
      setDraftBoth({ ...draft, body, checklist: null });
      updateNote(id, { body, checklist: null });
    } else {
      const checklist = textToChecklist(draft.body);
      setDraftBoth({ ...draft, checklist });
      updateNote(id, { checklist });
    }
  };

  const setItems = (items: ChecklistItem[], immediate = false) => {
    setDraftBoth({ ...draft, checklist: items });
    if (immediate) {
      flush();
      updateNote(id, { checklist: items });
    } else scheduleSave({ checklist: items });
  };

  const newItem = (): ChecklistItem => ({ id: `${Date.now()}-${Math.random()}`, text: '', done: false });


  const saveDrawing = (drawing: { strokes: DrawingAttachment['strokes']; width: number; height: number }) => {
    flush();
    const next: Attachment[] =
      pad && pad !== 'new'
        ? note.attachments.map((a) => (a.id === pad.id ? { ...pad, ...drawing } : a))
        : [...note.attachments, { id: newId(), type: 'drawing', ...drawing }];
    updateNote(id, { attachments: next });
    setPad(null);
  };

  const removeAttachment = (target: Attachment) => {
    Alert.alert(t('draw.removeTitle'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          if (target.type === 'image') deleteMedia(target.path);
          updateNote(id, { attachments: note.attachments.filter((a) => a.id !== target.id) });
        },
      },
    ]);
  };

  const onMore = () => {
    flush();
    const current = { ...note, title: draft.title, body: draft.body, checklist: draft.checklist };
    const run = (format: ExportFormat) =>
      exportNote(current, format).catch((e: unknown) => Alert.alert(t('editor.exportFailed'), e instanceof Error ? e.message : t('common.tryAgain')));
    // Pasa la nota al chat de Ideas, donde la IA la analiza.
    const askAi = () => {
      // Con el mismo límite que el extracto de reunión: viaja en la ruta y en una sola petición al chat.
      const text = (draft.checklist ? draft.checklist.map((i) => i.text).join('\n') : draft.body).trim().slice(0, 8000);
      if (!text) return;
      const idea = { ...newIdea(text), title: draft.title.trim() || t('common.untitled') };
      addIdea(idea);
      router.push(`/ai/ideas/${idea.id}?first=${encodeURIComponent(`${t('ideas.fromNote')}\n\n${text}`)}`);
    };
    Alert.alert(draft.title || t('editor.noteMenu'), undefined, [
      { text: t('editor.exportMd'), onPress: () => run('markdown') },
      { text: t('editor.exportPdf'), onPress: () => run('pdf') },
      { text: t('editor.askAi'), onPress: askAi },
      { text: t('editor.history'), onPress: () => router.push(`/notes/history/${id}`) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const applyReminder = async (preset: ReminderPreset) => {
    const allowed = await ensureNotificationPermission();
    if (!allowed) {
      Alert.alert(t('editor.notifOffTitle'), t('editor.notifOffBody'));
      return;
    }
    flush();
    await cancelReminder(note.reminderId);
    const at = presetTime(preset);
    const reminderId = await scheduleReminder(id, draft.title, at);
    updateNote(id, { reminderAt: at, reminderId });
    setPanel(null);
  };

  const clearReminder = async () => {
    await cancelReminder(note.reminderId);
    updateNote(id, { reminderAt: null, reminderId: null });
  };

  const tools: { key: string; icon: IconName; label: string; active: boolean; onPress: () => void }[] = [
    {
      key: 'checklist',
      icon: draft.checklist ? 'list' : 'checkbox-outline',
      label: draft.checklist ? t('editor.toText') : t('editor.toChecklist'),
      active: !!draft.checklist,
      onPress: toggleChecklistMode,
    },
    { key: 'reminder', icon: note.reminderAt ? 'notifications' : 'notifications-outline', label: t('editor.remindMe'), active: panel === 'reminder', onPress: () => togglePanel('reminder') },
    { key: 'draw', icon: 'brush-outline', label: t('draw.new'), active: false, onPress: () => setPad('new') },
    { key: 'illustrate', icon: 'sparkles-outline', label: t('illustration.title'), active: false, onPress: () => setIllustrating(true) },
    { key: 'color', icon: 'color-palette-outline', label: t('editor.color'), active: panel === 'color', onPress: () => togglePanel('color') },
    { key: 'category', icon: 'pricetag-outline', label: t('editor.category'), active: panel === 'category', onPress: () => togglePanel('category') },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: noteColors[note.color] }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.toolbar}>
          <ToolButton
            icon="chevron-back"
            label={t('common.back')}
            onPress={() => {
              flush();
              router.back();
            }}
          />
          <View style={styles.toolbarRight}>
            <ToolButton
              icon={note.pinned ? 'pin' : 'pin-outline'}
              label={note.pinned ? t('editor.unpin') : t('editor.pin')}
              active={note.pinned}
              onPress={() => {
                flush();
                updateNote(id, { pinned: !note.pinned });
              }}
            />
            <ToolButton icon="ellipsis-horizontal" label={t('common.more')} onPress={onMore} />
          </View>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <TextInput
            value={draft.title}
            onChangeText={(v) => {
              setDraftBoth({ ...draft, title: v });
              scheduleSave({ title: v });
            }}
            placeholder={t('editor.title')}
            placeholderTextColor={INK_SOFT}
            style={styles.title}
            multiline
            autoFocus={!note.title && !note.body && !note.checklist}
          />

          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Ionicons name={categoryIcon(note.category)} size={13} color={INK} />
              <Text style={styles.metaText}>{t(`category.${note.category}` as StringKey)}</Text>
            </View>
            {note.reminderAt ? (
              <Pressable onPress={clearReminder} style={styles.metaChip} accessibilityRole="button" accessibilityLabel={t('reminders.clear')}>
                <Ionicons name="notifications" size={13} color={INK} />
                <Text style={styles.metaText}>{formatReminder(note.reminderAt, lang)}</Text>
                <Ionicons name="close" size={13} color={INK} />
              </Pressable>
            ) : null}
            <Text style={styles.metaPlain}>{shortDate(note.updatedAt, lang)}</Text>
          </View>

          {draft.checklist ? (
            <View style={styles.checklist}>
              {draft.checklist.map((item, index) => (
                <View key={item.id} style={styles.itemRow}>
                  <Pressable
                    onPress={() => setItems(draft.checklist!.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)), true)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.done }}
                    hitSlop={10}
                  >
                    <Ionicons name={item.done ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={INK} />
                  </Pressable>
                  <TextInput
                    value={item.text}
                    onChangeText={(text) => setItems(draft.checklist!.map((i) => (i.id === item.id ? { ...i, text } : i)))}
                    placeholder={t('editor.item')}
                    placeholderTextColor={INK_SOFT}
                    style={[styles.itemText, item.done && styles.itemDone]}
                    autoFocus={index === draft.checklist!.length - 1 && !item.text}
                    onSubmitEditing={() => {
                      const items = [...draft.checklist!];
                      items.splice(index + 1, 0, newItem());
                      setItems(items, true);
                    }}
                    blurOnSubmit={false}
                  />
                  <Pressable
                    onPress={() => setItems(draft.checklist!.filter((i) => i.id !== item.id), true)}
                    accessibilityRole="button"
                    accessibilityLabel={t('editor.removeItem')}
                    hitSlop={12}
                  >
                    <Ionicons name="close" size={18} color={INK_SOFT} />
                  </Pressable>
                </View>
              ))}
              <Pressable onPress={() => setItems([...draft.checklist!, newItem()], true)} accessibilityRole="button" style={styles.addItem}>
                <Ionicons name="add-circle-outline" size={22} color={INK} />
                <Text style={styles.addItemText}>{t('editor.addItem')}</Text>
              </Pressable>
            </View>
          ) : (
            <TextInput
              value={draft.body}
              onChangeText={(b) => {
                setDraftBoth({ ...draft, body: b });
                scheduleSave({ body: b });
              }}
              placeholder={t('editor.body')}
              placeholderTextColor={INK_SOFT}
              style={styles.body}
              multiline
              textAlignVertical="top"
            />
          )}

          <AttachmentList attachments={note.attachments} onEditDrawing={setPad} onRemove={removeAttachment} />
        </ScrollView>

        {pad ? <DrawingPad initial={pad === 'new' ? undefined : pad} onSave={saveDrawing} onClose={() => setPad(null)} /> : null}
        {illustrating ? (
          <IllustrationPrompt
            initial={draft.title}
            onClose={() => setIllustrating(false)}
            onCreated={(path, prompt) => {
              updateNote(id, { attachments: [...note.attachments, { id: newId(), type: 'image', path, prompt }] });
              setIllustrating(false);
            }}
          />
        ) : null}

        {panel ? (
          <View style={styles.panel}>
            {panel === 'reminder' ? (
              <View style={styles.wrapRow}>
                {reminderPresets.map((p) => (
                  <Pressable key={p} onPress={() => applyReminder(p)} style={styles.option} accessibilityRole="button">
                    <Ionicons name="time-outline" size={15} color={INK} />
                    <Text style={styles.optionText}>{t(`preset.${p}` as StringKey)}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {panel === 'color' ? (
              <View style={styles.wrapRow}>
                {COLOR_IDS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => updateNote(id, { color: c })}
                    accessibilityRole="button"
                    accessibilityLabel={c}
                    style={[styles.swatch, { backgroundColor: noteColors[c] }, note.color === c && styles.swatchActive]}
                  >
                    {note.color === c ? <Ionicons name="checkmark" size={18} color={INK} /> : null}
                  </Pressable>
                ))}
              </View>
            ) : null}
            {panel === 'category' ? (
              <View style={styles.wrapRow}>
                {categories.map((c) => {
                  const on = note.category === c.id;
                  return (
                    <Pressable key={c.id} onPress={() => updateNote(id, { category: c.id })} style={[styles.option, on && styles.optionOn]} accessibilityRole="button">
                      <Ionicons name={c.icon} size={15} color={on ? '#FFFFFF' : INK} />
                      <Text style={[styles.optionText, on && { color: '#FFFFFF' }]}>{t(`category.${c.id}` as StringKey)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.bottomBar}>
          {tools.map((tool) => (
            <ToolButton key={tool.key} icon={tool.icon} label={tool.label} active={tool.active} onPress={tool.onPress} />
          ))}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ToolButton({ icon, label, onPress, active }: { icon: IconName; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      hitSlop={6}
      style={({ pressed }) => [styles.toolBtn, active && styles.toolBtnActive, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={20} color={active ? '#FFFFFF' : INK} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6 },
  toolbarRight: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  toolBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: GLASS },
  toolBtnActive: { backgroundColor: INK },
  content: { paddingHorizontal: 22, paddingBottom: 24, flexGrow: 1 },
  title: { fontSize: 30, fontWeight: '800', color: INK, letterSpacing: -0.5, paddingVertical: 8 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 14 },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: GLASS, borderRadius: radius.pill, paddingHorizontal: 10, height: 28 },
  metaText: { fontSize: 12, fontWeight: '600', color: INK },
  metaPlain: { fontSize: 12, fontWeight: '600', color: INK_SOFT },
  body: { fontSize: 17, lineHeight: 26, color: INK, minHeight: 160, paddingVertical: 4 },
  checklist: { gap: 12, paddingTop: 2 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemText: { flex: 1, fontSize: 17, color: INK, paddingVertical: 4 },
  itemDone: { textDecorationLine: 'line-through', color: INK_SOFT },
  addItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  addItemText: { fontSize: 16, fontWeight: '600', color: INK },
  panel: { marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: radius.lg, backgroundColor: GLASS_STRONG },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  optionOn: { backgroundColor: INK },
  optionText: { fontSize: 13, fontWeight: '600', color: INK },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)', alignItems: 'center', justifyContent: 'center' },
  swatchActive: { borderWidth: 2.5, borderColor: INK },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 16,
    marginBottom: 8,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: GLASS,
  },
});
