import { sameDay } from './format';
import type { CategoryId, Note, NoteColor } from './types';

export type KindFilter = 'any' | 'checklist' | 'text';
export type RangeFilter = 'any' | '7d' | '30d' | 'month';
export type SortOrder = 'recent' | 'oldest' | 'title';

export type SearchFilters = {
  colors: NoteColor[];
  kind: KindFilter;
  reminderOnly: boolean;
  pinnedOnly: boolean;
  range: RangeFilter;
  sort: SortOrder;
};

export const DEFAULT_FILTERS: SearchFilters = {
  colors: [],
  kind: 'any',
  reminderOnly: false,
  pinnedOnly: false,
  range: 'any',
  sort: 'recent',
};

export type SearchInput = {
  notes: Note[];
  query: string;
  category: CategoryId | 'all';
  /** A single day picked in the week strip or month grid, or null for all days. */
  day: Date | null;
  filters: SearchFilters;
  now?: Date;
};

/** Number of filters that differ from the defaults, shown as a badge. */
export function activeFilterCount(f: SearchFilters): number {
  let n = 0;
  if (f.colors.length) n++;
  if (f.kind !== 'any') n++;
  if (f.reminderOnly) n++;
  if (f.pinnedOnly) n++;
  if (f.range !== 'any') n++;
  if (f.sort !== 'recent') n++;
  return n;
}

function inRange(updatedAt: number, range: RangeFilter, now: Date): boolean {
  if (range === 'any') return true;
  const t = new Date(updatedAt);
  if (range === 'month') return t.getFullYear() === now.getFullYear() && t.getMonth() === now.getMonth();
  const days = range === '7d' ? 7 : 30;
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return updatedAt >= cutoff;
}

/** Text match across title, body and checklist items. Case and accent insensitive. */
function matchesQuery(n: Note, query: string): boolean {
  if (!query) return true;
  const norm = (s: string) => s.toLocaleLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const text = norm(`${n.title}\n${n.body}\n${(n.checklist ?? []).map((i) => i.text).join('\n')}`);
  // Every word must appear, so "milk eggs" finds notes containing both.
  return norm(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word));
}

export function searchNotes({ notes, query, category, day, filters, now = new Date() }: SearchInput): Note[] {
  const results = notes.filter((n) => {
    if (n.deletedAt !== null) return false;
    if (category !== 'all' && n.category !== category) return false;
    if (day && !sameDay(new Date(n.updatedAt), day)) return false;
    if (!matchesQuery(n, query.trim())) return false;
    if (filters.colors.length && !filters.colors.includes(n.color)) return false;
    if (filters.kind === 'checklist' && !n.checklist) return false;
    if (filters.kind === 'text' && n.checklist) return false;
    if (filters.reminderOnly && !n.reminderAt) return false;
    if (filters.pinnedOnly && !n.pinned) return false;
    if (!inRange(n.updatedAt, filters.range, now)) return false;
    return true;
  });

  const bySort: Record<SortOrder, (a: Note, b: Note) => number> = {
    recent: (a, b) => b.updatedAt - a.updatedAt,
    oldest: (a, b) => a.updatedAt - b.updatedAt,
    title: (a, b) => (a.title || 'Untitled').localeCompare(b.title || 'Untitled'),
  };
  // Pinned notes always come first, then the chosen order.
  return results.sort((a, b) => Number(b.pinned) - Number(a.pinned) || bySort[filters.sort](a, b));
}
