// Hook que reproduce un pódcast línea a línea con la voz del dispositivo.
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PodcastLine } from './podcast';
import { hostVoices, type HostVoices } from './voices';

/**
 * Lee en voz alta las líneas del pódcast una tras otra con las voces del dispositivo.
 * Lo comparten la pantalla del reproductor y la sesión de estudio.
 */
export function usePodcastPlayer(lines: PodcastLine[], lang: 'es' | 'en') {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);

  const linesRef = useRef(lines);
  const rateRef = useRef(rate);
  const playingRef = useRef(false);
  const voices = useRef<HostVoices>({ A: undefined, B: undefined });
  // Cada parada o salto lo incrementa, así que se ignora un "done" tardío de una línea anterior.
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
        // Los presentadores también se distinguen por el tono, para que no suenen igual aunque compartan voz.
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
