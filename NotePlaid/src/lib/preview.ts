import type { ChecklistItem } from './types';

/** Short text lines shown on cards and history entries, checklist aware. */
export function previewLines(body: string, checklist: ChecklistItem[] | null, max = 6): string[] {
  if (checklist) {
    return checklist.slice(0, max).map((i) => `${i.done ? '☑' : '☐'} ${i.text}`);
  }
  return body.trim().split('\n').slice(0, max);
}

export function checklistProgress(checklist: ChecklistItem[] | null): { done: number; total: number } | null {
  if (!checklist) return null;
  return { done: checklist.filter((i) => i.done).length, total: checklist.length };
}
