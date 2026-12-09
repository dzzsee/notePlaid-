// Server-only route: generates an illustration with NVIDIA's hosted FLUX model.
// .env: NVIDIA_API_KEY, optional NVIDIA_IMAGE_MODEL.
import { rejectUnknownClient } from '../../../server/auth';

export async function POST(request: Request): Promise<Response> {
  const denied = rejectUnknownClient(request);
  if (denied) return denied;
  const key = process.env.NVIDIA_API_KEY;
  if (!key) return Response.json({ error: 'NVIDIA_API_KEY is not set in .env on the server.' }, { status: 500 });

  const body = (await request.json().catch(() => null)) as { prompt?: string } | null;
  const prompt = String(body?.prompt ?? '').trim();
  if (!prompt || prompt.length > 1500) return Response.json({ error: 'Write a shorter description.' }, { status: 400 });

  const model = process.env.NVIDIA_IMAGE_MODEL || 'black-forest-labs/flux.1-schnell';
  const res = await fetch(`https://ai.api.nvidia.com/v1/genai/${model}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, width: 1024, height: 1024, steps: 4 }),
  });
  const data = await res.json().catch(() => ({}));
  const artifact = data?.artifacts?.[0];
  if (!res.ok || !artifact?.base64) {
    return Response.json({ error: `Image generation failed (${res.status}).` }, { status: 502 });
  }
  if (artifact.finishReason === 'CONTENT_FILTERED') {
    return Response.json({ error: 'The image was blocked by the content filter. Try another description.' }, { status: 422 });
  }
  return Response.json({ base64: artifact.base64 });
}
