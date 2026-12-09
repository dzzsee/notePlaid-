// Ruta solo de servidor: reenvía las peticiones de chat a NVIDIA NIM para que la clave nunca llegue a la app.
// Lee EXPO_PUBLIC_NVIDIA_API_KEY, NVIDIA_LLM_BASE_URL, NVIDIA_LLM_MODEL y NVIDIA_VISION_MODEL del .env.

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string | Part[] };

const MAX_MESSAGES = 30;
const MAX_TEXT_CHARS = 60_000;
// Las imágenes incrustadas deben ser pequeñas; la app reduce las fotos antes de enviarlas.
const MAX_IMAGE_CHARS = 1_500_000;

const textLength = (m: ChatMessage) =>
  typeof m.content === 'string' ? m.content.length : m.content.reduce((n, p) => n + (p.type === 'text' ? p.text.length : 0), 0);
const imageLength = (m: ChatMessage) =>
  typeof m.content === 'string' ? 0 : m.content.reduce((n, p) => n + (p.type === 'image_url' ? p.image_url.url.length : 0), 0);

export async function POST(request: Request): Promise<Response> {
  const key = process.env.EXPO_PUBLIC_NVIDIA_API_KEY;
  if (!key) {
    return Response.json({ error: 'EXPO_PUBLIC_NVIDIA_API_KEY is not set in .env on the server.' }, { status: 500 });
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
    // Nemotron razona antes de responder y eso también gasta tokens, así que se da un margen generoso.
    max_tokens: Math.min(body.maxTokens ?? 3000, 16000),
    // Se recibe por streaming desde NVIDIA para que las respuestas largas nunca dejen la conexión inactiva.
    stream: true,
    ...(body.reasoning === false ? { chat_template_kwargs: { enable_thinking: false } } : {}),
  });

  // Las respuestas largas pueden tardar más de un minuto, más de lo que el móvil espera una respuesta
  // sin datos. Se envía un espacio cada pocos segundos (válido antes del JSON) y luego el resultado.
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

/** Llama a NIM y une la respuesta recibida por streaming. Reintenta una vez si se cae la red. */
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
