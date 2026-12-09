/**
 * Issue #7 – Unit tests for text logic
 *
 * Covers:
 *   A. parseJsonReply   (src/lib/ai/api.ts)
 *   B. splitLine        (src/lib/podcast/podcast.ts)
 *   C. breakAfter       (src/lib/study/study.ts)
 *   D. hostVoices       (src/lib/podcast/voices.ts)
 */

// ─── Mocks ──────────────────────────────────────────────────────────────────

// expo-constants: only apiBase() uses it; we don't test apiBase here, but the
// module is imported at the top of api.ts so we have to satisfy the import.
jest.mock('expo-constants', () => ({ default: { experienceUrl: 'exp://localhost:8081' } }));

// expo-file-system: imported by api.ts for the File class used in transcribeChunk.
jest.mock('expo-file-system', () => ({ File: class MockFile {} }));

// expo-speech: controlled per-test via a module-level variable.
const mockGetVoices = jest.fn<ReturnType<typeof import('expo-speech').getAvailableVoicesAsync>, []>();
jest.mock('expo-speech', () => ({
  getAvailableVoicesAsync: (...args: unknown[]) => mockGetVoices(...(args as [])),
  VoiceQuality: { Default: 'Default', Enhanced: 'Enhanced' },
}));

// ─── A. parseJsonReply ───────────────────────────────────────────────────────

import { parseJsonReply } from '../lib/ai/api';

describe('parseJsonReply', () => {
  it('extracts JSON surrounded by extra prose', () => {
    const raw = 'Here is the result: {"key": "value"} — that is all.';
    expect(parseJsonReply<{ key: string }>(raw)).toEqual({ key: 'value' });
  });

  it('extracts JSON inside a ```json code fence', () => {
    const raw = '```json\n{"title": "test", "count": 3}\n```';
    expect(parseJsonReply<{ title: string; count: number }>(raw)).toEqual({
      title: 'test',
      count: 3,
    });
  });

  it('extracts JSON inside a plain ``` code fence', () => {
    const raw = '```\n{"ok": true}\n```';
    expect(parseJsonReply<{ ok: boolean }>(raw)).toEqual({ ok: true });
  });

  it('throws an error for an empty reply', () => {
    expect(() => parseJsonReply('')).toThrow(/not JSON/i);
  });

  it('throws with the "(empty reply)" hint when the reply is whitespace only', () => {
    expect(() => parseJsonReply('   ')).toThrow(/empty reply/i);
  });

  it('throws for a plain-prose reply with no JSON', () => {
    expect(() => parseJsonReply('Sorry, I cannot answer that.')).toThrow(/not JSON/i);
  });

  it('throws (JSON.parse) for a structurally invalid JSON object', () => {
    // Curly braces exist but content is malformed.
    expect(() => parseJsonReply('{bad json here}')).toThrow();
  });
});

// ─── B. splitLine ────────────────────────────────────────────────────────────

import { splitLine } from '../lib/podcast/podcast';

const MAX_LINE = 420; // must match the constant in podcast.ts

describe('splitLine', () => {
  it('returns the string unchanged when it is within MAX_LINE', () => {
    const short = 'Short sentence.';
    expect(splitLine(short)).toEqual([short]);
  });

  it('splits a text that exceeds MAX_LINE into multiple chunks', () => {
    const long = 'Word '.repeat(200); // well over 420 chars
    const chunks = splitLine(long);
    expect(chunks.length).toBeGreaterThan(1);
  });

  it('every chunk is at most MAX_LINE characters', () => {
    const long = 'A '.repeat(300);
    for (const chunk of splitLine(long)) {
      expect(chunk.length).toBeLessThanOrEqual(MAX_LINE);
    }
  });

  it('the concatenated chunks contain the same words as the original', () => {
    const long = 'Hello world. '.repeat(60);
    const chunks = splitLine(long);
    const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);
    expect(words(chunks.join(' '))).toEqual(words(long));
  });

  it('produces no empty chunks', () => {
    const long = 'Some text here. '.repeat(80);
    for (const chunk of splitLine(long)) {
      expect(chunk.length).toBeGreaterThan(0);
    }
  });

  it('handles a string of exactly MAX_LINE characters without splitting', () => {
    const exact = 'x'.repeat(MAX_LINE);
    expect(splitLine(exact)).toEqual([exact]);
  });

  it('handles a string with no spaces longer than MAX_LINE', () => {
    const noSpaces = 'x'.repeat(MAX_LINE + 10);
    const chunks = splitLine(noSpaces);
    // Must eventually end with no remainder lost
    expect(chunks.join('')).toBe(noSpaces);
  });
});

// ─── C. breakAfter ───────────────────────────────────────────────────────────

import { breakAfter, BREAK_MIN, LONG_BREAK_MIN } from '../lib/study/study';

describe('breakAfter', () => {
  it('block 0 (first focus) gives a short break', () => {
    expect(breakAfter(0)).toBe(BREAK_MIN);
  });

  it('block 1 gives a short break', () => {
    expect(breakAfter(1)).toBe(BREAK_MIN);
  });

  it('block 2 gives a short break', () => {
    expect(breakAfter(2)).toBe(BREAK_MIN);
  });

  it('block 3 (fourth focus block) gives a long break', () => {
    expect(breakAfter(3)).toBe(LONG_BREAK_MIN);
  });

  it('block 7 (eighth focus block) gives a long break', () => {
    expect(breakAfter(7)).toBe(LONG_BREAK_MIN);
  });

  it('block 11 gives a long break', () => {
    expect(breakAfter(11)).toBe(LONG_BREAK_MIN);
  });

  it('block 4 gives a short break (pattern resets after long break)', () => {
    expect(breakAfter(4)).toBe(BREAK_MIN);
  });

  it('block 5 gives a short break', () => {
    expect(breakAfter(5)).toBe(BREAK_MIN);
  });

  it('block 6 gives a short break', () => {
    expect(breakAfter(6)).toBe(BREAK_MIN);
  });

  it('BREAK_MIN is 5', () => {
    expect(BREAK_MIN).toBe(5);
  });

  it('LONG_BREAK_MIN is 15', () => {
    expect(LONG_BREAK_MIN).toBe(15);
  });
});

// ─── D. hostVoices ───────────────────────────────────────────────────────────
//
// voices.ts keeps an in-module Map cache. We re-require the module inside each
// test with jest.isolateModules() so every test starts with an empty cache.

import * as Speech from 'expo-speech';

type HostVoicesModule = typeof import('../lib/podcast/voices');
type Voice = import('expo-speech').Voice;

const makeVoice = (id: string, lang = 'en-US', quality = Speech.VoiceQuality.Default): Voice => ({
  identifier: id,
  name: id,
  language: lang,
  quality,
});

/** Load a fresh copy of voices.ts with the module cache cleared. */
function freshHostVoices(): HostVoicesModule['hostVoices'] {
  let mod: HostVoicesModule;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('../lib/podcast/voices') as HostVoicesModule;
  });
  return mod!.hostVoices;
}

describe('hostVoices', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns undefined for both hosts when no voices are available', async () => {
    mockGetVoices.mockResolvedValue([]);
    const result = await freshHostVoices()('en');
    expect(result).toEqual({ A: undefined, B: undefined });
  });

  it('both hosts share the single available voice when only one exists', async () => {
    const voice = makeVoice('voice-only', 'en-US');
    mockGetVoices.mockResolvedValue([voice]);
    const result = await freshHostVoices()('en');
    expect(result).toEqual({ A: 'voice-only', B: 'voice-only' });
  });

  it('assigns different voices to A and B when two or more are available', async () => {
    const voices = [makeVoice('voice-1', 'en-US'), makeVoice('voice-2', 'en-GB')];
    mockGetVoices.mockResolvedValue(voices);
    const result = await freshHostVoices()('en');
    expect(result.A).toBe('voice-1');
    expect(result.B).toBe('voice-2');
  });

  it('prefers Enhanced quality voices — Enhanced voice is assigned to host A', async () => {
    const voices = [
      makeVoice('voice-default', 'es-ES', Speech.VoiceQuality.Default),
      makeVoice('voice-enhanced', 'es-ES', Speech.VoiceQuality.Enhanced),
    ];
    mockGetVoices.mockResolvedValue(voices);
    const result = await freshHostVoices()('es');
    expect(result.A).toBe('voice-enhanced');
  });

  it('filters by language prefix — ignores voices for other languages', async () => {
    const voices = [
      makeVoice('fr-voice', 'fr-FR'),
      makeVoice('en-voice', 'en-US'),
    ];
    mockGetVoices.mockResolvedValue(voices);
    const result = await freshHostVoices()('en');
    expect(result.A).toBe('en-voice');
    expect(result.B).toBe('en-voice'); // only one English voice → shared
  });

  it('returns undefined for both hosts when getAvailableVoicesAsync rejects', async () => {
    mockGetVoices.mockRejectedValue(new Error('Speech not available'));
    const result = await freshHostVoices()('en');
    expect(result).toEqual({ A: undefined, B: undefined });
  });
});
