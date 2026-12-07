import { chatCompletion, parseJsonReply } from './api';
import { ARTIFACT_SYSTEM, CLEAN_SYSTEM, QA_SYSTEM } from './prompts';
import type { ArtifactKind, ChatTurn, Meeting } from './types';

// The model sees at most this many characters of transcript per request.
const CLEAN_PIECE = 6000;
const QA_CONTEXT = 40000;

/** Splits text at sentence ends so each piece fits the model comfortably. */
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

/** Removes fillers from the raw transcript, keeping every fact. */
export async function cleanTranscript(raw: string, onProgress?: (done: number, total: number) => void): Promise<string> {
  const pieces = splitForModel(raw, CLEAN_PIECE);
  const out: string[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const cleaned = await chatCompletion(
      [
        { role: 'system', content: CLEAN_SYSTEM },
        { role: 'user', content: pieces[i] },
      ],
      { temperature: 0, maxTokens: 4000 },
    );
    // If the model returns nothing, keep the raw text rather than losing content.
    out.push(cleaned.trim() || pieces[i]);
    onProgress?.(i + 1, pieces.length);
  }
  return out.join('\n\n');
}

/** Answers one question using the saved transcript and the recent chat. */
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
    { temperature: 0.2, maxTokens: 3000 },
  );
}

/** Builds a quiz, infographic, presentation or summary as structured JSON. */
export async function generateArtifact(meeting: Meeting, kind: ArtifactKind): Promise<unknown> {
  const transcript = (meeting.cleanTranscript || meeting.rawTranscript).slice(-QA_CONTEXT);
  const raw = await chatCompletion(
    [
      { role: 'system', content: ARTIFACT_SYSTEM(kind, transcript) },
      { role: 'user', content: `Create the ${kind} now.` },
    ],
    { temperature: 0.3, maxTokens: 6000 },
  );
  return parseJsonReply<unknown>(raw);
}
