// Plantillas para crear notas nuevas.
import { newId } from './collection';
import { longDate } from './format';
import type { Lang, StringKey } from './i18n';
import type { IconName } from './theme';
import type { CategoryId, ChecklistItem, NoteColor } from './types';

/** Campos con los que empieza una nota nueva. Lo que se omite toma el valor por defecto. */
export type NoteSeed = {
  title?: string;
  body?: string;
  checklist?: ChecklistItem[] | null;
  color?: NoteColor;
  category?: CategoryId;
};

type T = (key: StringKey, vars?: Record<string, string | number>) => string;

export type NoteTemplate = {
  id: string;
  icon: IconName;
  labelKey: StringKey;
  descKey: StringKey;
  color: NoteColor | null;
  build: (now: Date, lang: Lang, t: T) => NoteSeed;
};

const items = (lines: string[]): ChecklistItem[] =>
  lines.map((text) => ({ id: newId(), text, done: false }));

export const templates: NoteTemplate[] = [
  {
    id: 'blank',
    icon: 'create-outline',
    labelKey: 'template.blank',
    descKey: 'template.blankDesc',
    color: null,
    build: () => ({}),
  },
  {
    id: 'shopping',
    icon: 'bag-handle-outline',
    labelKey: 'template.shopping',
    descKey: 'template.shoppingDesc',
    color: 'purple',
    build: (_now, _lang, t) => ({ title: t('template.shopping'), checklist: items([]), color: 'purple', category: 'shopping' }),
  },
  {
    id: 'grocery',
    icon: 'cart-outline',
    labelKey: 'template.grocery',
    descKey: 'template.groceryDesc',
    color: 'yellow',
    build: (_now, _lang, t) => ({
      title: t('template.grocery'),
      checklist: items(t('template.groceryItems').split('|')),
      color: 'yellow',
      category: 'grocery',
    }),
  },
  {
    id: 'lecture',
    icon: 'school-outline',
    labelKey: 'template.lecture',
    descKey: 'template.lectureDesc',
    color: 'pink',
    build: (now, lang, t) => ({
      title: t('template.lectureTitle', { date: longDate(now, lang) }),
      body: t('template.lectureBody'),
      color: 'pink',
      category: 'lecture',
    }),
  },
  {
    id: 'journal',
    icon: 'journal-outline',
    labelKey: 'template.journal',
    descKey: 'template.journalDesc',
    color: 'green',
    build: (now, lang, t) => ({ title: longDate(now, lang), body: t('template.journalBody'), color: 'green' }),
  },
];
