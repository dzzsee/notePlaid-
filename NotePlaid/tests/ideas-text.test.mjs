// Se ejecuta con `npm test` (node --test). Node quita los tipos de TypeScript al importar text.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { conversationText, fitHistory, ideaMessages, ideaSystemPrompt, speechChunks } from '../src/lib/ideas/text.ts';

const pair = (n, size = 10) => [
  { role: 'user', content: `u${n}`.padEnd(size, '.') },
  { role: 'assistant', content: `a${n}`.padEnd(size, '.') },
];

test('fitHistory keeps everything when it fits', () => {
  const turns = [...pair(0), ...pair(1)];
  assert.deepEqual(fitHistory(turns, 6, 1000), turns);
});

test('fitHistory always keeps the idea and the newest pairs, in order, as whole pairs', () => {
  const turns = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((n) => pair(n));
  const kept = fitHistory(turns, 3, 1000);
  assert.deepEqual(
    kept.map((t) => t.content.slice(0, 2)),
    ['u0', 'a0', 'u6', 'a6', 'u7', 'a7'],
  );
});

test('fitHistory stays under the character budget', () => {
  const turns = [0, 1, 2, 3].flatMap((n) => pair(n, 100));
  const kept = fitHistory(turns, 10, 450); // sitio para el par de la idea y un par más
  assert.equal(kept.reduce((n, t) => n + t.content.length, 0) <= 450, true);
  assert.deepEqual(kept.map((t) => t.content.slice(0, 2)), ['u0', 'a0', 'u3', 'a3']);
});

test('fitHistory handles empty chats and an oversized idea', () => {
  assert.deepEqual(fitHistory([], 6, 1000), []);
  assert.deepEqual(fitHistory(pair(0, 600), 6, 1000), []);
});

test('speechChunks respects the limit, keeps every word and drops markdown', () => {
  const text = '## Análisis\n**Lo bueno:** ' + 'Una frase de prueba con varias palabras. '.repeat(200);
  const pieces = speechChunks(text, 300);
  assert.ok(pieces.length > 1);
  for (const p of pieces) assert.ok(p.length <= 300, `piece of ${p.length} chars`);
  const words = (s) => s.split(/\s+/).filter(Boolean);
  assert.deepEqual(words(pieces.join(' ')), words(text.replace(/[*#]+/g, '')));
  assert.ok(!pieces.join('').includes('*') && !pieces.join('').includes('#'));
});

test('speechChunks cuts a long word with no spaces', () => {
  const pieces = speechChunks('x'.repeat(25), 10);
  assert.deepEqual(pieces.map((p) => p.length), [10, 10, 5]);
});

test('speechChunks returns nothing for empty text', () => {
  assert.deepEqual(speechChunks('  **  ', 100), []);
});

test('ideaMessages stays under the chat server limits (30 messages, 60 000 chars) for a long chat', () => {
  const turns = Array.from({ length: 40 }, (_, n) => pair(n, 5000)).flat();
  const msgs = ideaMessages(turns, 'm'.repeat(50_000), 'es');
  const chars = msgs.reduce((n, m) => n + m.content.length, 0);
  assert.ok(msgs.length <= 30, `${msgs.length} messages`);
  assert.ok(chars <= 60_000, `${chars} chars`);
  assert.equal(msgs[0].role, 'system');
  assert.equal(msgs[1].content.slice(0, 2), 'u0'); // la idea original nunca se descarta
  assert.equal(msgs.at(-1).role, 'user');
});

test('ideaSystemPrompt uses headings in the app language', () => {
  assert.match(ideaSystemPrompt('en'), /"Analysis".*"Improvements"/s);
  assert.doesNotMatch(ideaSystemPrompt('en'), /Análisis/);
  assert.match(ideaSystemPrompt('es'), /"Análisis".*"Mejoras"/s);
});

test('conversationText labels each turn', () => {
  assert.equal(conversationText(pair(0, 2), 'Tú', 'IA'), 'Tú: u0\n\nIA: a0');
});
