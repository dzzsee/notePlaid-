// Prueba de extremo a extremo del flujo de Ideas contra el servidor de la app en marcha (necesita EXPO_PUBLIC_NVIDIA_API_KEY en .env).
//   npx expo start            (en otra terminal)
//   npm run test:e2e          (API_URL es http://localhost:8081 por defecto)
// Voz: en Windows se sintetiza un WAV con la voz del sistema, se envía a /api/ai/transcribe
// y las palabras van a /api/ai/chat igual que las envía la app (ideaMessages + IDEA_OPTIONS).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IDEA_OPTIONS, IDEA_SECTIONS, ideaMessages } from '../src/lib/ideas/text.ts';

const API = (process.env.API_URL ?? 'http://localhost:8081').replace(/\/$/, '');
let failed = 0;

async function step(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    console.log(`✔ ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (e) {
    failed++;
    console.log(`✖ ${name}\n   ${e.message}`);
  }
}

async function chat(messages) {
  const res = await fetch(`${API}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, ...IDEA_OPTIONS }),
  });
  const data = JSON.parse(await res.text()); // el cuerpo empieza con espacios para mantener viva la conexión
  assert.ok(res.ok && !data.error, `chat failed (${res.status}): ${data.error}`);
  assert.ok(String(data.content).trim(), 'empty reply');
  return String(data.content).trim();
}

/** Deben aparecer todos los títulos, y al menos una pregunta para que el usuario piense. */
function assertSections(reply, lang) {
  const plain = reply.toLowerCase();
  for (const h of IDEA_SECTIONS[lang]) assert.ok(plain.includes(h.toLowerCase()), `missing section "${h}" in:\n${reply.slice(0, 400)}`);
  assert.ok(reply.includes('?'), 'no questions in the reply');
}

/** Solo Windows: dice `text` en un WAV de 16 kHz, mono y 16 bits, el formato que la app graba en iOS. */
function synthesize(text, culture) {
  const file = join(tmpdir(), `noteplaid-e2e-${Date.now()}.wav`);
  const ps = `Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like '${culture}*' } | Select-Object -First 1
if (-not $v) { exit 3 }
$s.SelectVoice($v.VoiceInfo.Name)
$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$s.SetOutputToWaveFile('${file}', $f)
$s.Speak('${text.replace(/'/g, "''")}')
$s.Dispose()`;
  execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'ignore' });
  return file;
}

let spokenIdea = 'Quiero una aplicación que me recuerde beber agua según el calor que hace en mi ciudad.';
let lang = 'es';
let firstReply = '';

await step('server is up', async () => {
  const res = await fetch(`${API}/api/ai/chat`, { method: 'POST', body: '{' });
  assert.equal(res.status, 400, `expected 400 for a bad body, got ${res.status}`);
});

if (process.platform === 'win32') {
  await step('voice: speech → /api/ai/transcribe', async () => {
    let file;
    try {
      file = synthesize(spokenIdea, 'es');
    } catch {
      // Sin voz en español instalada: se usa la inglesa.
      lang = 'en';
      spokenIdea = 'I want an app that reminds me to drink water depending on how hot it is in my city.';
      file = synthesize(spokenIdea, 'en');
    }
    try {
      const form = new FormData();
      form.append('language', lang === 'es' ? 'es-ES' : 'en-GB');
      form.append('file', new Blob([readFileSync(file)], { type: 'audio/wav' }), 'chunk.wav');
      const res = await fetch(`${API}/api/ai/transcribe`, { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      assert.ok(res.ok, `transcribe failed (${res.status}): ${data.error}`);
      const heard = String(data.text ?? '').toLowerCase();
      assert.ok(heard.includes(lang === 'es' ? 'agua' : 'water'), `unexpected transcript: "${data.text}"`);
      spokenIdea = String(data.text).trim(); // lo que enviaría la app
      console.log(`   heard: "${spokenIdea}"`);
    } finally {
      rmSync(file, { force: true });
    }
  });
}

await step(`first reply analyses the idea with every section (${lang})`, async () => {
  firstReply = await chat(ideaMessages([], spokenIdea, lang));
  assertSections(firstReply, lang);
});

await step('follow-up keeps the context of the idea', async () => {
  const turns = [
    { role: 'user', content: spokenIdea },
    { role: 'assistant', content: firstReply || '(no first reply)' },
  ];
  const q = lang === 'es' ? '¿Cómo podría ganar dinero con esto sin molestar al usuario?' : 'How could this make money without annoying users?';
  const reply = await chat(ideaMessages(turns, q, lang));
  const topic = lang === 'es' ? /agua|hidrata|beber/i : /water|hydrat|drink/i;
  assert.match(reply, topic, `reply lost the idea:\n${reply.slice(0, 300)}`);
});

await step('a very long chat is still accepted by the server', async () => {
  const filler = (n) => `${n}: ` + 'Detalle de la conversación. '.repeat(170);
  const turns = [{ role: 'user', content: spokenIdea }, { role: 'assistant', content: firstReply || 'ok' }];
  for (let i = 0; i < 30; i++) turns.push({ role: 'user', content: filler(`u${i}`) }, { role: 'assistant', content: filler(`a${i}`) });
  await chat(ideaMessages(turns, lang === 'es' ? 'Resume la idea en una frase.' : 'Sum up the idea in one sentence.', lang));
});

await step('English headings when the app is in English', async () => {
  assertSections(await chat(ideaMessages([], 'A shared calendar for roommates to split chores fairly.', 'en')), 'en');
});

console.log(failed ? `\n${failed} step(s) failed` : '\nAll end-to-end steps passed');
process.exit(failed ? 1 : 0);
