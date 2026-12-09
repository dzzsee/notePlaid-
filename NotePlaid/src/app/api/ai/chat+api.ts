// Server-only route: proxies chat requests to NVIDIA NIM so the key never reaches the app.
// Reads NVIDIA_API_KEY, NVIDIA_LLM_BASE_URL, NVIDIA_LLM_MODEL and NVIDIA_VISION_MODEL from .env.
import { rejectUnknownClient } from '../../../server/auth';

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string | Part[] };

const MAX_MESSAGES = 30;
const MAX_TEXT_CHARS = 60_000;
// Inline images must stay small; the app resizes photos before sending.
const MAX_IMAGE_CHARS = 1_500_000;

const textLength = (m: ChatMessage) =>
  typeof m.content === 'string' ? m.content.length : m.content.reduce((n, p) => n + (p.type === 'text' ? p.text.length : 0), 0);
const imageLength = (m: ChatMessage) =>
  typeof m.content === 'string' ? 0 : m.content.reduce((n, p) => n + (p.type === 'image_url' ? p.image_url.url.length : 0), 0);

export async function POST(request: Request): Promise<Response> {
  const denied = rejectUnknownClient(request);
  if (denied) return denied;
  const key = process.env.NVIDIA_API_KEY;
  if (!key) {
    return Response.json({ error: 'NVIDIA_API_KEY is not set in .env on the server.' }, { status: 500 });
  }

  let body: { messages?: ChatMessage[]; temperature?: number; maxTokens?: number; vision?: boolean; reasoning?: boolean };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const text = messages.reduce((n, m) => n + textLength(m), 0);
  const images = messages.reduce((n, m) => n + imageLength(m), 0);
  if (messages.length === 0 || messages.length > MAX_MESSAGES || text > MAX_TEXT_CHARS || images > MAX_IMAGE_CHARS) {
    return Response.json({ error: 'Messages are missing or too large.' }, { status: 400 });
  }
  if (images > 0 && !body.vision) {
    return Response.json({ error: 'Images need the vision model.' }, { status: 400 });
  }

  const base = process.env.NVIDIA_LLM_BASE_URL ?? 'https://integrate.api.nvidia.com/v1';
  const model = body.vision
    ? (process.env.NVIDIA_VISION_MODEL ?? 'nvidia/nemotron-3.5-super-vl-120b-a12b')
    : (process.env.NVIDIA_LLM_MODEL ?? 'nvidia/nemotron-3-ultra-550b-a55b');

  const payload = JSON.stringify({
    model,
    messages,
    temperature: body.temperature ?? 0.2,
    // Nemotron reasons before answering and that uses tokens too, so allow a generous budget.
    max_tokens: Math.min(body.maxTokens ?? 3000, 16000),
    // Streamed from NVIDIA so long generations never sit on an idle connection.
    stream: true,
    ...(body.reasoning === false ? { chat_template_kwargs: { enable_thinking: false } } : {}),
  });

  // Long answers can take over a minute, longer than the phone waits for a silent
  // response. Send a space every few seconds (valid before JSON), then the result.
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode(' '));
      const keepAlive = setInterval(() => controller.enqueue(encoder.encode(' ')), 5000);
      let result: { content: string } | { error: string };
      try {
        result = { content: await complete(`${base}/chat/completions`, key, payload) };
      } catch (e) {
        result = { error: (e as Error).message || 'NVIDIA NIM request failed.' };
      }
      clearInterval(keepAlive);
      controller.enqueue(encoder.encode(JSON.stringify(result)));
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/json' } });
}

/** Calls NIM and joins the streamed answer. Retries once if the network drops. */
async function complete(url: string, key: string, payload: string, attempt = 1): Promise<string> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: payload,
    });
    if (!res.ok || !res.body) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.error?.message ?? data?.detail ?? `NVIDIA NIM returned ${res.status}.`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let content = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        content += JSON.parse(data)?.choices?.[0]?.delta?.content ?? '';
      }
    }
    return content;
  } catch (e) {
    const network = /ETIMEDOUT|ECONNRESET|fetch failed|terminated|socket/i.test(String((e as Error).message));
    if (network && attempt < 2) return complete(url, key, payload, attempt + 1);
    throw e;
  }
}
