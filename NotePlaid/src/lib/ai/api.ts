import Constants from 'expo-constants';
import { File } from 'expo-file-system';

export type ContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string | ContentPart[] };

/**
 * Base URL of the server that holds the NVIDIA key (src/app/api).
 * Set EXPO_PUBLIC_API_URL to override; otherwise it follows the Expo dev server.
 */
export function apiBase(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const experience = Constants.experienceUrl; // e.g. exp://192.168.1.20:8081
  // Keep only scheme and host: exp://192.168.1.20:8081/--/path → http://192.168.1.20:8081
  if (experience) return experience.replace(/^exps?:/, 'http:').replace(/^(https?:\/\/[^/]+).*$/, '$1');
  throw new Error('Set EXPO_PUBLIC_API_URL to the address of your server.');
}

/** Headers for every call to our server; the key lets it tell the app from strangers. */
export function apiHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const key = process.env.EXPO_PUBLIC_APP_KEY;
  return key ? { ...extra, 'x-app-key': key } : extra;
}

export async function chatCompletion(messages: ChatMessage[], opts: { temperature?: number; maxTokens?: number; vision?: boolean; reasoning?: boolean } = {}): Promise<string> {
  const res = await fetch(`${apiBase()}/api/ai/chat`, {
    method: 'POST',
    headers: apiHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ messages, ...opts }),
  });
  const data = await res.json().catch(() => ({}));
  // Long answers are streamed with status 200, so errors can also arrive in the body.
  if (!res.ok || data?.error) throw new Error(data?.error ?? `AI request failed (${res.status}).`);
  return String(data.content ?? '');
}

/** `language` is a BCP-47 code such as es-ES or en-GB (what the hosted Parakeet model expects). */
export async function transcribeChunk(fileUri: string, language = 'es-ES'): Promise<string> {
  const form = new FormData();
  form.append('language', language);
  // Expo's fetch only accepts Blob-like parts; the old React Native { uri, name, type } object
  // throws "Unsupported FormDataPart implementation". expo-file-system's File exposes bytes().
  form.append('file', new File(fileUri) as unknown as Blob, 'chunk.wav');
  const res = await fetch(`${apiBase()}/api/ai/transcribe`, { method: 'POST', headers: apiHeaders(), body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? `Transcription failed (${res.status}).`);
  return String(data.text ?? '').trim();
}

/** Pulls the first JSON object out of a model reply, tolerating code fences and extra prose. */
export function parseJsonReply<T>(raw: string): T {
  const cleaned = raw.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) {
    // Show what came back, so an empty or cut-off reply can be told apart from a prose one.
    const sample = cleaned.slice(0, 120) || '(empty reply)';
    throw new Error(`The AI reply was not JSON: ${sample}`);
  }
  return JSON.parse(cleaned.slice(start, end + 1)) as T;
}
