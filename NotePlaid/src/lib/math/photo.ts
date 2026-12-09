// Foto de un ejercicio de matemáticas: hacerla, reducirla y leerla con IA.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { chatCompletion } from '../ai/api';

export type PhotoResult = { status: 'ok'; uri: string; base64: string } | { status: 'cancelled' } | { status: 'denied' };

/** Lado más largo que se envía al modelo. Basta para leer letra a mano y la subida sigue siendo pequeña. */
const MAX_SIDE = 1280;

/** Hace o elige una foto de un ejercicio y la reduce a un JPEG pequeño para el modelo de visión. */
export async function pickExercisePhoto(source: 'camera' | 'library'): Promise<PhotoResult> {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { status: 'denied' };

  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9, allowsEditing: true };
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return { status: 'cancelled' };

  const asset = result.assets[0];
  const ctx = ImageManipulator.manipulate(asset.uri);
  if ((asset.width ?? 0) >= (asset.height ?? 0)) ctx.resize({ width: Math.min(asset.width || MAX_SIDE, MAX_SIDE) });
  else ctx.resize({ height: Math.min(asset.height || MAX_SIDE, MAX_SIDE) });
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
  if (!saved.base64) throw new Error('Could not prepare the photo.');
  return { status: 'ok', uri: saved.uri, base64: saved.base64 };
}

/** El modelo de visión lee el ejercicio de la foto y lo devuelve como texto plano. */
export async function readExerciseFromPhoto(base64: string): Promise<string> {
  const text = await chatCompletion(
    [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text:
              'Transcribe the maths exercise in this photo exactly, including every equation, number and instruction. ' +
              'Write powers as x^2, fractions as (a)/(b), roots as sqrt(). Keep the original language. ' +
              'Reply with the exercise text only, no solution and no comments.',
          },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } },
        ],
      },
    ],
    { vision: true, temperature: 0, maxTokens: 4000 },
  );
  return text.trim();
}
