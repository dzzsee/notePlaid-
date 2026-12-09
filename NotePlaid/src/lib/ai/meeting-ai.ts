// IA de reuniones: limpiar la transcripción, responder preguntas y crear artefactos.
import { chatCompletion, parseJsonReply } from './api';
import { ARTIFACT_SYSTEM, CLEAN_SYSTEM, QA_SYSTEM } from './prompts';
import type { ArtifactKind, ChatTurn, Meeting } from './types';

// El modelo ve como mucho estos caracteres de transcripción por petición.
const CLEAN_PIECE = 6000;
const QA_CONTEXT = 40000;

/** Corta el texto al final de las frases para que cada trozo quepa con holgura en el modelo. */
function splitForModel(text: string, size: number): string[] {
  const pieces: string[] = [];
  let rest = text.trim();
  while (rest.length > size) {
    let cut = rest.lastIndexOf('. ', size);
    if (cut < size / 2) cut = rest.lastIndexOf(' ', size);
    if (cut < 1) cut = size;
    pieces.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}

/** Quita las muletillas de la transcripción en bruto, sin perder ningún dato. */
export async function cleanTranscript(raw: string, onProgress?: (done: number, total: number) => void): Promise<string> {
  const pieces = splitForModel(raw, CLEAN_PIECE);
  const out: string[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const cleaned = await chatCompletion(
      [
        { role: 'system', content: CLEAN_SYSTEM },
        { role: 'user', content: pieces[i] },
      ],
      { temperature: 0, maxTokens: 4000, reasoning: false },
    );
    // Si el modelo no devuelve nada, se conserva el texto en bruto para no perder contenido.
    out.push(cleaned.trim() || pieces[i]);
    onProgress?.(i + 1, pieces.length);
  }
  return out.join('\n\n');
}

/** Responde a una pregunta usando la transcripción guardada y el chat reciente. */
export async function askMeeting(meeting: Meeting, question: string): Promise<string> {
  const transcript = (meeting.cleanTranscript || meeting.rawTranscript).slice(-QA_CONTEXT);
  const history: { role: 'user' | 'assistant'; content: string }[] = meeting.chat
    .slice(-6)
    .map((t: ChatTurn) => ({ role: t.role, content: t.content }));
  return chatCompletion(
    [
      { role: 'system', content: QA_SYSTEM(transcript) },
      ...history,
      { role: 'user', content: question },
    ],
    { temperature: 0.2, maxTokens: 3000, reasoning: false },
  );
}

/** Crea un test, una infografía, una presentación o un resumen como JSON estructurado. */
export async function generateArtifact(meeting: Meeting, kind: ArtifactKind): Promise<unknown> {
  const transcript = (meeting.cleanTranscript || meeting.rawTranscript).slice(-QA_CONTEXT);
  const raw = await chatCompletion(
    [
      { role: 'system', content: ARTIFACT_SYSTEM(kind, transcript) },
      { role: 'user', content: `Create the ${kind} now.` },
    ],
    { temperature: 0.3, maxTokens: 6000, reasoning: false },
  );
  return parseJsonReply<unknown>(raw);
}
