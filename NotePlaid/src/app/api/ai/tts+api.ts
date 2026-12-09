/// <reference types="node" />
// Server-only route: turns one piece of text into speech with NVIDIA Magpie TTS (hosted).
// .env: NVIDIA_API_KEY, optional NVIDIA_TTS_FUNCTION_ID.
import { rejectUnknownClient } from '../../../server/auth';

const DEFAULT_FUNCTION_ID = '877104f7-e885-42b9-8de8-f6e4c6303969'; // magpie-tts-multilingual
const SAMPLE_RATE = 22050;

const VOICES = {
  es: { language: 'es-US', A: 'Magpie-Multilingual.ES-US.Isabela', B: 'Magpie-Multilingual.ES-US.Diego' },
  en: { language: 'en-US', A: 'Magpie-Multilingual.EN-US.Aria', B: 'Magpie-Multilingual.EN-US.Jason' },
};

/** Players need a WAV header; add one if NVIDIA returned bare 16-bit mono PCM. */
function asWav(audio: Buffer): Buffer {
  if (audio.subarray(0, 4).toString('ascii') === 'RIFF') return audio;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + audio.length, 4);
  header.write('WAVEfmt ', 8, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(audio.length, 40);
  return Buffer.concat([header, audio]);
}

export async function POST(request: Request): Promise<Response> {
  const denied = rejectUnknownClient(request);
  if (denied) return denied;
  const key = process.env.NVIDIA_API_KEY;
  if (!key) return Response.json({ error: 'NVIDIA_API_KEY is not set in .env on the server.' }, { status: 500 });

  const body = (await request.json().catch(() => null)) as { text?: string; speaker?: string; lang?: string } | null;
  const text = String(body?.text ?? '').trim();
  if (!text || text.length > 600) return Response.json({ error: 'Text is empty or too long.' }, { status: 400 });

  const voices = body?.lang === 'en' ? VOICES.en : VOICES.es;
  const form = new FormData();
  form.append('text', text);
  form.append('language', voices.language);
  form.append('voice', body?.speaker === 'B' ? voices.B : voices.A);
  form.append('encoding', 'LINEAR_PCM');
  form.append('sample_rate_hz', String(SAMPLE_RATE));

  const functionId = process.env.NVIDIA_TTS_FUNCTION_ID || DEFAULT_FUNCTION_ID;
  const res = await fetch(`https://${functionId}.invocation.api.nvcf.nvidia.com/v1/audio/synthesize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  if (!res.ok) return Response.json({ error: `Speech generation failed (${res.status}).` }, { status: 502 });
  return Response.json({ base64: asWav(Buffer.from(await res.arrayBuffer())).toString('base64') });
}
