// Vista previa de una nota: primeras líneas y progreso de la lista.
import type { ChecklistItem } from './types';

/** Líneas cortas de texto que se muestran en tarjetas y en el historial; tiene en cuenta las listas. */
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
