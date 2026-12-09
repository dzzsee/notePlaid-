/// <reference types="node" />
// Ruta solo de servidor: transcribe un trozo de audio con el ASR Parakeet alojado por NVIDIA.
//
// .env (todo opcional salvo la clave):
//   EXPO_PUBLIC_NVIDIA_API_KEY           compartida con la ruta de chat
//   NVIDIA_ASR_FUNCTION_ID   modelo alojado; por defecto parakeet-tdt-0.6b (25 idiomas europeos, incluido es-ES)
//   NVIDIA_ASR_TRANSPORT     "http" (por defecto) o "grpc"; si gRPC falla, se usa HTTP
//   NVIDIA_ASR_URL           solo para un contenedor NIM propio, p. ej. http://localhost:9000/v1/audio/transcriptions
import { parseWav, recognize } from '../../../server/riva';

const MAX_BYTES = 25 * 1024 * 1024;
const DEFAULT_FUNCTION_ID = '2b940e91-a70e-4483-a958-d50408b96589'; // nvidia/parakeet-tdt-0_6b
const LANGUAGE_RE = /^[a-z]{2}-[A-Z]{2}$/;

async function viaHttp(url: string, key: string | undefined, file: Blob, language: string): Promise<string> {
  const upload = new FormData();
  upload.append('language', language);
  upload.append('file', file, 'chunk.wav');
  const headers: Record<string, string> = key ? { Authorization: `Bearer ${key}` } : {};
  const res = await fetch(url, { method: 'POST', headers, body: upload });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail ?? data?.error?.message ?? `ASR returned ${res.status}.`);
  return typeof data?.text === 'string' ? data.text.trim() : '';
}

export async function POST(request: Request): Promise<Response> {
  const key = process.env.NVIDIA_ASR_KEY || process.env.EXPO_PUBLIC_NVIDIA_API_KEY;
  const localUrl = process.env.NVIDIA_ASR_URL;
  if (!key && !localUrl) {
    return Response.json({ error: 'EXPO_PUBLIC_NVIDIA_API_KEY is not set in .env on the server.' }, { status: 500 });
  }

  let form: { get(name: string): unknown };
  try {
    form = (await request.formData()) as unknown as typeof form;
  } catch {
    return Response.json({ error: 'Expected multipart form data with a "file" field.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof Blob) || file.size === 0) {
    return Response.json({ error: 'Missing audio file.' }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ error: 'Audio chunk is too large.' }, { status: 413 });
  }
  const requested = String(form.get('language') ?? '');
  const language = LANGUAGE_RE.test(requested) ? requested : 'es-ES';

  try {
    // Si hay un contenedor propio configurado, tiene prioridad.
    if (localUrl) return Response.json({ text: await viaHttp(localUrl, process.env.NVIDIA_ASR_KEY, file, language) });

    const functionId = process.env.NVIDIA_ASR_FUNCTION_ID || DEFAULT_FUNCTION_ID;
    const hostedUrl = `https://${functionId}.invocation.api.nvcf.nvidia.com/v1/audio/transcriptions`;

    if (process.env.NVIDIA_ASR_TRANSPORT === 'grpc') {
      try {
        const pcm = parseWav(Buffer.from(await file.arrayBuffer()));
        const text = await recognize(pcm, {
          apiKey: key!,
          functionId,
          languageCode: language,
          server: 'grpc.nvcf.nvidia.com:443',
          timeoutMs: 60_000,
        });
        return Response.json({ text, transport: 'grpc' });
      } catch (e) {
        // La pasarela gRPC de NVIDIA a veces no llega a un worker aunque HTTP funcione; no perdemos el trozo.
        console.warn('[asr] gRPC failed, falling back to HTTP:', (e as Error).message);
      }
    }
    return Response.json({ text: await viaHttp(hostedUrl, key, file, language), transport: 'http' });
  } catch (e) {
    return Response.json({ error: (e as Error).message || 'Transcription failed.' }, { status: 502 });
  }
}
