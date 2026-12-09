import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { mediaFile, synthesizeSpeech } from '../ai/media';
import type { PodcastLine } from './podcast';

/**
 * Plays lines one after another with NVIDIA's voices (speaker A and B differ).
 * Each line is voiced when it is reached, and the next one is fetched meanwhile.
 * Shared by the podcast player, the study session and the ideas voice mode.
 */
export function usePodcastPlayer(lines: PodcastLine[], lang: 'es' | 'en') {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);

  const linesRef = useRef(lines);
  const playingRef = useRef(false);
  const current = useRef(-1);
  // Every stop or jump bumps this, so audio that arrives late for an old line is ignored.
  const token = useRef(0);
  // shortcut: audio for every line heard stays in memory for the screen's life; fine for one episode or chat.
  const audio = useRef(new Map<string, Promise<string>>());

  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  useEffect(() => {
    try {
      player.setPlaybackRate(rate);
    } catch {
      // Player already released.
    }
  }, [rate, player]);

  const uriFor = useCallback(
    (line: PodcastLine) => {
      if (line.audio) return Promise.resolve(mediaFile(line.audio).uri); // voiced by an older version of the app
      const key = `${line.speaker}|${line.text}`;
      let found = audio.current.get(key);
      if (!found) {
        found = synthesizeSpeech(line.text, line.speaker, lang);
        found.catch(() => audio.current.delete(key)); // let a later try fetch it again
        audio.current.set(key, found);
      }
      return found;
    },
    [lang],
  );

  const halt = useCallback(() => {
    token.current++;
    playingRef.current = false;
    current.current = -1;
    setPlaying(false);
    try {
      player.pause();
    } catch {
      // Player already released.
    }
  }, [player]);

  const speakAt = useCallback(
    async (i: number) => {
      const list = linesRef.current;
      if (i < 0 || i >= list.length) {
        halt();
        setIndex(0);
        return;
      }
      const mine = ++token.current;
      playingRef.current = true;
      current.current = -1;
      setPlaying(true);
      setIndex(i);
      try {
        const uri = await uriFor(list[i]);
        if (token.current !== mine) return;
        // Recording (dictation) can leave the audio routed to the earpiece; play on the speaker.
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
        if (token.current !== mine) return;
        player.replace({ uri });
        player.setPlaybackRate(rate);
        player.play();
        current.current = i;
        if (list[i + 1]) uriFor(list[i + 1]).catch(() => undefined);
      } catch (e) {
        if (token.current !== mine) return;
        halt();
        Alert.alert('NVIDIA', e instanceof Error ? e.message : 'Speech generation failed.');
      }
    },
    [halt, player, rate, uriFor],
  );

  // Move on when a line finishes.
  useEffect(() => {
    if (status.didJustFinish && playingRef.current && current.current === index) speakAt(index + 1);
  }, [status.didJustFinish]); // eslint-disable-line react-hooks/exhaustive-deps

  const stop = halt;

  const toggle = () => {
    if (playingRef.current) halt();
    else speakAt(index);
  };

  const jump = (to: number) => {
    const next = Math.min(Math.max(to, 0), linesRef.current.length - 1);
    if (playingRef.current) speakAt(next);
    else setIndex(next);
  };

  const play = (to: number) => speakAt(Math.min(Math.max(to, 0), linesRef.current.length - 1));

  return { index, playing, rate, setRate, toggle, jump, play, stop };
}
