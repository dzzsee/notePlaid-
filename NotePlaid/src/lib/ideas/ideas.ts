// Almacén de ideas y llamada a la IA que las revisa.
import { chatCompletion } from '../ai/api';
import type { ChatTurn } from '../ai/types';
import { createCollection, newId } from '../collection';
import { IDEA_OPTIONS, ideaMessages } from './text';

export type Idea = {
  id: string;
  title: string;
  createdAt: number;
  turns: ChatTurn[];
};

export const { Provider: IdeaProvider, useCollection: useIdeas } = createCollection<Idea>('noteplaid:ideas:v1');

export const newIdea = (firstMessage: string): Idea => ({
  id: newId(),
  title: firstMessage.split('\n')[0].slice(0, 40).trim() || 'Idea',
  createdAt: Date.now(),
  turns: [],
});

/** Revisa la idea del usuario: puntos fuertes y débiles, preguntas para pensar, ampliación y mejoras. */
export async function reviewIdea(turns: ChatTurn[], message: string, lang: 'es' | 'en'): Promise<string> {
  const reply = await chatCompletion(ideaMessages(turns, message, lang), IDEA_OPTIONS);
  return reply.trim();
}
