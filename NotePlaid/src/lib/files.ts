// Lee archivos y fotos elegidos por el usuario y los convierte en texto para la IA.
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { apiBase, chatCompletion } from './ai/api';

export type SourceFile = { name: string; text: string };

/** Lee una foto (apuntes, una página de libro, una pizarra) con el modelo de visión. */
async function readImage(uri: string): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: 1280 });
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
  return (
    await chatCompletion(
      [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Transcribe all the text, formulas and diagram labels in this image. Keep the original language. Reply with the content only.' },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${saved.base64}` } },
          ],
        },
      ],
      { vision: true, temperature: 0, maxTokens: 6000 },
    )
  ).trim();
}

async function readDocument(uri: string, name: string): Promise<string> {
  const form = new FormData();
  form.append('name', name);
  form.append('file', new File(uri) as unknown as Blob, name);
  const res = await fetch(`${apiBase()}/api/ai/extract`, { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? `Could not read ${name}.`);
  return String(data.text ?? '');
}

/**
 * Abre el selector de archivos y devuelve el texto de cada archivo elegido.
 * Devuelve una lista vacía si el usuario cancela.
 */
export async function pickSourceFiles(): Promise<{ files: SourceFile[]; errors: string[] }> {
  const result = await DocumentPicker.getDocumentAsync({
    multiple: true,
    copyToCacheDirectory: true,
    type: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/*',
      'image/*',
    ],
  });
  const files: SourceFile[] = [];
  const errors: string[] = [];
  if (result.canceled) return { files, errors };

  for (const asset of result.assets) {
    try {
      const isImage = asset.mimeType?.startsWith('image/') || /\.(jpe?g|png|heic|webp)$/i.test(asset.name);
      const text = isImage ? await readImage(asset.uri) : await readDocument(asset.uri, asset.name);
      if (text) files.push({ name: asset.name, text });
    } catch (e) {
      errors.push(`${asset.name}: ${e instanceof Error ? e.message : 'error'}`);
    }
  }
  return { files, errors };
}

/** Une temas y archivos en un solo bloque de texto fuente para el modelo. */
export function buildSource(topics: string, files: SourceFile[], max = 40_000): string {
  const parts = [topics.trim()];
  for (const f of files) parts.push(`--- ${f.name} ---\n${f.text}`);
  return parts.filter(Boolean).join('\n\n').slice(0, max);
}
