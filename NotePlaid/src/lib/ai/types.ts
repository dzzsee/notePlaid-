export type ArtifactKind = 'summary' | 'quiz' | 'infographic' | 'presentation';

export type Artifact = {
  id: string;
  kind: ArtifactKind;
  title: string;
  /** Parsed JSON matching the kind's schema (see prompts.ts). */
  content: unknown;
  createdAt: number;
};

export type ChatTurn = {
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
};

export type MeetingStatus = 'recording' | 'processing' | 'ready' | 'error';

export type Meeting = {
  id: string;
  title: string;
  startedAt: number;
  durationSec: number;
  status: MeetingStatus;
  /** Text as the ASR returned it, chunk by chunk. */
  rawTranscript: string;
  /** Raw text with fillers removed. Empty until processing finishes. */
  cleanTranscript: string;
  chunksDone: number;
  /** 0–1 while processing after the meeting ends (transcribing the rest, then cleaning); null otherwise. */
  progress: number | null;
  error: string | null;
  chat: ChatTurn[];
  artifacts: Artifact[];
};
