/// <reference types="node" />
// Server-only route: turns one podcast line into speech with NVIDIA Magpie TTS (hosted).
// .env: NVIDIA_API_KEY, optional NVIDIA_TTS_FUNCTION_ID.

const DEFAULT_FUNCTION_ID = '877104f7-e885-42b9-8de8-f6e4c6303969'; // magpie-tts-multilingual

const VOICES = {
  es: { language: 'es-US', A: 'Magpie-Multilingual.ES-US.Isabela', B: 'Magpie-Multilingual.ES-US.Diego' },
  en: { language: 'en-US', A: 'Magpie-Multilingual.EN-US.Aria', B: 'Magpie-Multilingual.EN-US.Jason' },
};

export async function POST(request: Request): Promise<Response> {
  const key = process.env.NVIDIA_API_KEY;
  if (!key) return Response.json({ error: 'NVIDIA_API_KEY is not set in .env on the server.' }, { status: 500 });

  const body = (await request.json().catch(() => null)) as { text?: string; speaker?: string; lang?: string } | null;
  const text = String(body?.text ?? '').trim();
  if (!text || text.length > 600) return Response.json({ error: 'Line is empty or too long.' }, { status: 400 });

  const voices = body?.lang === 'en' ? VOICES.en : VOICES.es;
  const form = new FormData();
  form.append('text', text);
  form.append('language', voices.language);
  form.append('voice', body?.speaker === 'B' ? voices.B : voices.A);
  form.append('encoding', 'LINEAR_PCM');
  form.append('sample_rate_hz', '22050');

  const functionId = process.env.NVIDIA_TTS_FUNCTION_ID || DEFAULT_FUNCTION_ID;
  const res = await fetch(`https://${functionId}.invocation.api.nvcf.nvidia.com/v1/audio/synthesize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  if (!res.ok) return Response.json({ error: `Speech generation failed (${res.status}).` }, { status: 502 });
  return Response.json({ base64: Buffer.from(await res.arrayBuffer()).toString('base64') });
}
