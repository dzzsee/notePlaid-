import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { deleteMedia } from './ai/media';
import { cancelReminder } from './reminders';
import type { NoteSeed } from './templates';
import type { CategoryId, ChecklistItem, Note, NoteColor, NotePatch, NoteVersion } from './types';

const STORAGE_KEY = 'noteplaid:notes:v1';
const MAX_VERSIONS = 50;
const NOTE_COLORS: NoteColor[] = ['blue', 'pink', 'green', 'yellow', 'purple', 'orange'];

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

type NotesContextValue = {
  ready: boolean;
  notes: Note[];
  activeNotes: Note[];
  trashedNotes: Note[];
  getNote: (id: string) => Note | undefined;
  createNote: (seed?: NoteSeed) => string;
  updateNote: (id: string, patch: NotePatch) => void;
  trashNote: (id: string) => void;
  restoreNote: (id: string) => void;
  deleteForever: (id: string) => void;
  restoreVersion: (id: string, versionId: string) => void;
};

const NotesContext = createContext<NotesContextValue | null>(null);

/** Fills fields added after a note was first stored, so old data keeps working. */
function normalize(n: Partial<Note> & { id: string }): Note {
  return {
    id: n.id,
    title: n.title ?? '',
    body: n.body ?? '',
    checklist: n.checklist ?? null,
    attachments: n.attachments ?? [],
    color: n.color ?? 'blue',
    category: n.category ?? 'general',
    pinned: n.pinned ?? false,
    reminderAt: n.reminderAt ?? null,
    reminderId: n.reminderId ?? null,
    createdAt: n.createdAt ?? Date.now(),
    updatedAt: n.updatedAt ?? Date.now(),
    deletedAt: n.deletedAt ?? null,
    versions: (n.versions ?? []).map((v) => ({ ...v, checklist: v.checklist ?? null })),
  };
}

function seedNotes(): Note[] {
  const now = Date.now();
  const text = (title: string, body: string, color: NoteColor, category: CategoryId, pinned = false): Note =>
    normalize({ id: uid(), title, body, color, category, pinned, createdAt: now, updatedAt: now });
  const list = (title: string, items: string[], color: NoteColor, category: CategoryId): Note =>
    normalize({
      id: uid(),
      title,
      checklist: items.map((text, i) => ({ id: `${i}-${uid()}`, text, done: i === 0 })),
      color,
      category,
      createdAt: now,
      updatedAt: now,
    });
  return [
    text('Tuesday Goals', '1. Send updated proposal\n2. Organize files for project Alpha\n3. Call plumber', 'blue', 'general', true),
    list('Weekly Groceries', ['Oat milk', 'Bananas', 'Eggs', 'Spinach'], 'yellow', 'grocery'),
    text('Sociology - Chapter 5', '- Read pages 102-120\n- Prepare 3 discussion questions', 'pink', 'lecture'),
    list('Shopping list', ['New sandals', 'Wool socks'], 'purple', 'shopping'),
  ];
}

export function NotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  // Latest notes for callbacks that need to read state without re-subscribing.
  const notesRef = useRef<Note[]>([]);
  notesRef.current = notes;

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      const loaded = raw ? (JSON.parse(raw) as Partial<Note>[]).map((n) => normalize(n as Note)) : seedNotes();
      setNotes(loaded);
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  }, [notes, ready]);

  const createNote = useCallback((seed: NoteSeed = {}) => {
    const now = Date.now();
    const id = uid();
    const note = normalize({
      id,
      ...seed,
      color: seed.color ?? NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)],
      createdAt: now,
      updatedAt: now,
    });
    setNotes((prev) => [note, ...prev]);
    return id;
  }, []);

  const updateNote: NotesContextValue['updateNote'] = useCallback((id, patch) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const contentChanged =
          (patch.title !== undefined && patch.title !== n.title) ||
          (patch.body !== undefined && patch.body !== n.body) ||
          (patch.checklist !== undefined && JSON.stringify(patch.checklist) !== JSON.stringify(n.checklist));
        // Before overwriting content, keep the previous state as a version.
        const versions = contentChanged ? [snapshot(n), ...n.versions].slice(0, MAX_VERSIONS) : n.versions;
        return { ...n, ...patch, versions, updatedAt: Date.now() };
      }),
    );
  }, []);

  const trashNote = useCallback((id: string) => {
    const note = notesRef.current.find((n) => n.id === id);
    cancelReminder(note?.reminderId ?? null);
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, deletedAt: Date.now(), pinned: false, reminderAt: null, reminderId: null } : n)),
    );
  }, []);

  const restoreNote = useCallback((id: string) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, deletedAt: null } : n)));
  }, []);

  const deleteForever = useCallback((id: string) => {
    const note = notesRef.current.find((n) => n.id === id);
    cancelReminder(note?.reminderId ?? null);
    note?.attachments.forEach((a) => a.type === 'image' && deleteMedia(a.path));
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const restoreVersion = useCallback((id: string, versionId: string) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const v = n.versions.find((ver) => ver.id === versionId);
        if (!v) return n;
        // Restoring is itself a change, so the current content becomes a version too.
        const versions = [snapshot(n), ...n.versions].slice(0, MAX_VERSIONS);
        return { ...n, title: v.title, body: v.body, checklist: v.checklist, versions, updatedAt: Date.now() };
      }),
    );
  }, []);

  const value = useMemo<NotesContextValue>(() => {
    const byRecent = (a: Note, b: Note) => b.updatedAt - a.updatedAt;
    const activeNotes = notes.filter((n) => n.deletedAt === null).sort(byRecent);
    const trashedNotes = notes.filter((n) => n.deletedAt !== null).sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
    return {
      ready,
      notes,
      activeNotes,
      trashedNotes,
      getNote: (id) => notes.find((n) => n.id === id),
      createNote,
      updateNote,
      trashNote,
      restoreNote,
      deleteForever,
      restoreVersion,
    };
  }, [ready, notes, createNote, updateNote, trashNote, restoreNote, deleteForever, restoreVersion]);

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

function snapshot(n: Note): NoteVersion {
  return { id: uid(), title: n.title, body: n.body, checklist: n.checklist, savedAt: n.updatedAt };
}

export function useNotes() {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error('useNotes must be used inside NotesProvider');
  return ctx;
}

/** Turns plain text lines into checklist items. */
export function textToChecklist(body: string): ChecklistItem[] {
  const lines = body
    .split('\n')
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
  const source = lines.length ? lines : [''];
  return source.map((text) => ({ id: uid(), text, done: false }));
}

/** Turns checklist items back into plain text lines. */
export function checklistToText(items: ChecklistItem[]): string {
  return items.map((i) => i.text).filter(Boolean).join('\n');
}
