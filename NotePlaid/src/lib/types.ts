export type NoteColor = 'blue' | 'pink' | 'green' | 'yellow' | 'purple' | 'orange';

export type CategoryId = 'general' | 'shopping' | 'lecture' | 'grocery';

export type ChecklistItem = {
  id: string;
  text: string;
  done: boolean;
};

export type Stroke = { d: string; color: string; width: number };

export type Attachment =
  | { id: string; type: 'drawing'; strokes: Stroke[]; width: number; height: number }
  /** `path` is relative to the app documents folder. */
  | { id: string; type: 'image'; path: string; prompt: string };

export type NoteVersion = {
  id: string;
  title: string;
  body: string;
  checklist: ChecklistItem[] | null;
  savedAt: number;
};

export type Note = {
  id: string;
  title: string;
  body: string;
  /** When set, the note is a checklist and `body` is unused. */
  checklist: ChecklistItem[] | null;
  /** Drawings and AI illustrations. Not part of version history. */
  attachments: Attachment[];
  color: NoteColor;
  category: CategoryId;
  pinned: boolean;
  /** Time the reminder fires, or null when none is set. */
  reminderAt: number | null;
  /** Identifier of the scheduled OS notification for the reminder. */
  reminderId: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  versions: NoteVersion[];
};

/** Fields the editor can change through `updateNote`. */
export type NotePatch = Partial<
  Pick<Note, 'title' | 'body' | 'checklist' | 'attachments' | 'color' | 'category' | 'pinned' | 'reminderAt' | 'reminderId'>
>;
