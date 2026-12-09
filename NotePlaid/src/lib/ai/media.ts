import { Directory, File, Paths } from 'expo-file-system';
import { apiBase, apiHeaders, chatCompletion } from './api';

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    method: 'POST',
    headers: apiHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data?.error ?? `Request failed (${res.status}).`) as Error & { retryable?: boolean };
    error.retryable = Boolean(data?.retryable);
    throw error;
  }
  return data as T;
}

/**
 * Files are saved under the app's documents folder and referenced by relative path,
 * because iOS changes the absolute container path between installs.
 */
export function mediaFile(relativePath: string): File {
  return new File(Paths.document, relativePath);
}

function saveBase64(folder: string, name: string, base64: string): string {
  new Directory(Paths.document, folder).create({ intermediates: true, idempotent: true });
  const relative = `${folder}/${name}`;
  const file = mediaFile(relative);
  file.create({ overwrite: true });
  file.write(base64, { encoding: 'base64' });
  return relative;
}

let spoken = 0;

/** Speaks text with NVIDIA Magpie (speaker A or B). Returns a playable file URI in the cache folder. */
export async function synthesizeSpeech(text: string, speaker: 'A' | 'B', lang: 'es' | 'en'): Promise<string> {
  const { base64 } = await postJson<{ base64: string }>('/api/ai/tts', { text, speaker, lang });
  new Directory(Paths.cache, 'tts').create({ intermediates: true, idempotent: true });
  const file = new File(Paths.cache, `tts/${Date.now()}-${spoken++}.wav`);
  file.create({ overwrite: true });
  file.write(base64, { encoding: 'base64' });
  return file.uri;
}

export function deleteMedia(relativePath: string): void {
  try {
    mediaFile(relativePath).delete();
  } catch {
    // Already gone.
  }
}

/** Describes the idea in English (image models follow it better), then draws it. Returns the saved path. */
export async function generateIllustration(idea: string): Promise<string> {
  let prompt = idea;
  try {
    const improved = await chatCompletion(
      [
        {
          role: 'system',
          content:
            'Turn the request into one short English prompt for an image generator: a clean, friendly educational illustration, ' +
            'flat style, soft colours, white background, no text or letters in the image. Reply with the prompt only.',
        },
        { role: 'user', content: idea },
      ],
      { temperature: 0.4, maxTokens: 300, reasoning: false },
    );
    prompt = improved.trim().slice(0, 1200) || idea;
  } catch {
    // Fall back to the user's own words.
  }
  const { base64 } = await postJson<{ base64: string }>('/api/ai/image', { prompt });
  return saveBase64('illustrations', `${Date.now()}.jpg`, base64);
}

