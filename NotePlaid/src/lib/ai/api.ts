// Cliente de la app para el servidor de IA (src/app/api): chat y transcripción.
import Constants from 'expo-constants';
import { File } from 'expo-file-system';

export type ContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string | ContentPart[] };

/**
 * URL base del servidor que guarda la clave de NVIDIA (src/app/api).
 * Define EXPO_PUBLIC_API_URL para cambiarla; si no, sigue al servidor de desarrollo de Expo.
 */
export function apiBase(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const experience = Constants.experienceUrl; // p. ej. exp://192.168.1.20:8081
  // Solo se queda el esquema y el host: exp://192.168.1.20:8081/--/path → http://192.168.1.20:8081
  if (experience) return experience.replace(/^exps?:/, 'http:').replace(/^(https?:\/\/[^/]+).*$/, '$1');
  throw new Error('Set EXPO_PUBLIC_API_URL to the address of your server.');
}

const REQUEST_TIMEOUT_MS = 600_000;

/** Corta una petición que no responde, para que la app nunca se quede esperando para siempre. */
function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

export async function chatCompletion(messages: ChatMessage[], opts: { temperature?: number; maxTokens?: number; vision?: boolean; reasoning?: boolean } = {}): Promise<string> {
  const res = await fetchWithTimeout(`${apiBase()}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, ...opts }),
  });
  const data = await res.json().catch(() => ({}));
  // Las respuestas largas llegan por streaming con estado 200, así que los errores también pueden venir en el cuerpo.
  if (!res.ok || data?.error) throw new Error(data?.error ?? `AI request failed (${res.status}).`);
  return String(data.content ?? '');
}

/** `language` es un código BCP-47 como es-ES o en-GB (lo que espera el modelo Parakeet alojado). */
export async function transcribeChunk(fileUri: string, language = 'es-ES'): Promise<string> {
  const form = new FormData();
  form.append('language', language);
  // El fetch de Expo solo acepta partes tipo Blob; el antiguo objeto { uri, name, type } de React Native
  // lanza "Unsupported FormDataPart implementation". El File de expo-file-system expone bytes().
  form.append('file', new File(fileUri) as unknown as Blob, 'chunk.wav');
  const res = await fetchWithTimeout(`${apiBase()}/api/ai/transcribe`, { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? `Transcription failed (${res.status}).`);
  return String(data.text ?? '').trim();
}

/** Saca el primer objeto JSON de la respuesta del modelo, aunque venga con bloques de código o texto extra. */
export function parseJsonReply<T>(raw: string): T {
  const cleaned = raw.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) {
    // Muestra lo que llegó, para distinguir una respuesta vacía o cortada de una en prosa.
    const sample = cleaned.slice(0, 120) || '(empty reply)';
    throw new Error(`The AI reply was not JSON: ${sample}`);
  }
  return JSON.parse(cleaned.slice(start, end + 1)) as T;
}
