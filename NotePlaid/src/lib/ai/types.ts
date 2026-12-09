// Tipos de datos de reuniones, chat y artefactos.
export type ArtifactKind = 'summary' | 'quiz' | 'infographic' | 'presentation';

export type Artifact = {
  id: string;
  kind: ArtifactKind;
  title: string;
  /** JSON ya interpretado que sigue el esquema del tipo (ver prompts.ts). */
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
  /** Texto tal como lo devolvió el ASR, trozo a trozo. */
  rawTranscript: string;
  /** Texto en bruto sin muletillas. Vacío hasta que termina el procesado. */
  cleanTranscript: string;
  chunksDone: number;
  /** De 0 a 1 mientras se procesa al terminar la reunión (transcribir lo que queda y limpiar); null si no. */
  progress: number | null;
  error: string | null;
  chat: ChatTurn[];
  artifacts: Artifact[];
};
