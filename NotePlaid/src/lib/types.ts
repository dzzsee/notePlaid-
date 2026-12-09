// Tipos de datos de las notas.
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
  /** `path` es relativo a la carpeta de documentos de la app. */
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
  /** Si existe, la nota es una lista y `body` no se usa. */
  checklist: ChecklistItem[] | null;
  /** Dibujos e ilustraciones de IA. No forman parte del historial de versiones. */
  attachments: Attachment[];
  color: NoteColor;
  category: CategoryId;
  pinned: boolean;
  /** Hora a la que salta el recordatorio, o null si no hay. */
  reminderAt: number | null;
  /** Identificador de la notificación del sistema programada para el recordatorio. */
  reminderId: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  versions: NoteVersion[];
};

/** Campos que el editor puede cambiar con `updateNote`. */
export type NotePatch = Partial<
  Pick<Note, 'title' | 'body' | 'checklist' | 'attachments' | 'color' | 'category' | 'pinned' | 'reminderAt' | 'reminderId'>
>;
