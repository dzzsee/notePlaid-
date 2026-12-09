import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PodcastLine } from './podcast';
import { hostVoices, type HostVoices } from './voices';

/**
 * Reads podcast lines aloud one after another with the device voices.
 * Shared by the podcast player screen and the study session.
 */
export function usePodcastPlayer(lines: PodcastLine[], lang: 'es' | 'en') {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);

  const linesRef = useRef(lines);
  const rateRef = useRef(rate);
  const playingRef = useRef(false);
  const voices = useRef<HostVoices>({ A: undefined, B: undefined });
  // Every stop or jump bumps this, so a late "done" callback from an old line is ignored.
  const token = useRef(0);

  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  useEffect(() => {
    let alive = true;
    hostVoices(lang).then((v) => {
      if (alive) voices.current = v;
    });
    return () => {
      alive = false;
    };
  }, [lang]);

  const speakAt = useCallback(
    (i: number) => {
      const list = linesRef.current;
      if (i < 0 || i >= list.length) {
        playingRef.current = false;
        setPlaying(false);
        setIndex(0);
        return;
      }
      const line = list[i];
      const mine = ++token.current;
      playingRef.current = true;
      setPlaying(true);
      setIndex(i);
      const next = () => {
        if (token.current === mine) speakAt(i + 1);
      };
      Speech.speak(line.text, {
        language: lang === 'es' ? 'es-ES' : 'en-US',
        voice: line.speaker === 'B' ? voices.current.B : voices.current.A,
        // Hosts differ by pitch too, so they stay distinct even when they share one voice.
        pitch: line.speaker === 'B' ? 0.85 : 1,
        rate: rateRef.current,
        onDone: next,
        onError: next,
      });
    },
    [lang],
  );

  const stop = useCallback(() => {
    token.current++;
    playingRef.current = false;
    setPlaying(false);
    Speech.stop().catch(() => undefined);
  }, []);

  const toggle = () => {
    if (playingRef.current) stop();
    else speakAt(index);
  };

  const jump = (to: number) => {
    const next = Math.min(Math.max(to, 0), linesRef.current.length - 1);
    const wasPlaying = playingRef.current;
    token.current++;
    setIndex(next);
    Speech.stop()
      .catch(() => undefined)
      .then(() => {
        if (wasPlaying) speakAt(next);
      });
  };

  const play = (to: number) => {
    token.current++;
    Speech.stop()
      .catch(() => undefined)
      .then(() => speakAt(Math.min(Math.max(to, 0), linesRef.current.length - 1)));
  };

  return { index, playing, rate, setRate, toggle, jump, play, stop };
}
