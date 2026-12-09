// Archivos de imagen de las notas: dónde se guardan, cómo se borran y cómo se generan ilustraciones con IA.
import { Directory, File, Paths } from 'expo-file-system';
import { apiBase, chatCompletion } from './api';

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
 * Los archivos se guardan en la carpeta de documentos de la app y se referencian con ruta relativa,
 * porque iOS cambia la ruta absoluta del contenedor entre instalaciones.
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

export function deleteMedia(relativePath: string): void {
  try {
    mediaFile(relativePath).delete();
  } catch {
    // Ya no existe.
  }
}

/** Describe la idea en inglés (los modelos de imagen la siguen mejor) y luego la dibuja. Devuelve la ruta guardada. */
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
    // Si falla, se usan las propias palabras del usuario.
  }
  const { base64 } = await postJson<{ base64: string }>('/api/ai/image', { prompt });
  return saveBase64('illustrations', `${Date.now()}.jpg`, base64);
}

