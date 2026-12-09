// Material de la biblioteca (notas, reuniones, ideas) para las herramientas de IA.
import { useI18n } from './i18n';
import { useIdeas } from './ideas/ideas';
import { conversationText } from './ideas/text';
import { useMeetings } from './meetings-store';
import { useNotes } from './notes-store';

export type LibrarySource = {
  key: string;
  icon: 'document-text-outline' | 'mic-outline' | 'bulb-outline';
  name: string;
  text: string;
};

/** Notas, reuniones e ideas que cualquier herramienta de IA (pódcast, estudio…) puede usar como material. */
export function useLibrarySources(): LibrarySource[] {
  const { t } = useI18n();
  const { activeNotes } = useNotes();
  const { meetings } = useMeetings();
  const { items: ideas } = useIdeas();
  return [
    ...activeNotes.slice(0, 6).map((n) => ({
      key: n.id,
      icon: 'document-text-outline' as const,
      name: n.title || t('common.untitled'),
      text: n.checklist ? n.checklist.map((i) => i.text).join('\n') : n.body,
    })),
    ...meetings.slice(0, 4).map((m) => ({ key: m.id, icon: 'mic-outline' as const, name: m.title, text: m.cleanTranscript || m.rawTranscript })),
    ...ideas.slice(0, 4).map((i) => ({
      key: i.id,
      icon: 'bulb-outline' as const,
      name: i.title || t('common.untitled'),
      text: conversationText(i.turns, t('ideas.you'), t('ideas.ai')),
    })),
  ].filter((s) => s.text.trim());
}
