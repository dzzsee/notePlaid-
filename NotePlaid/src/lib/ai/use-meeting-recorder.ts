import {
  AudioModule,
  AudioQuality,
  IOSOutputFormat,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Keeps the screen on for the whole meeting: if the phone sleeps, iOS stops the recording. */
const KEEP_AWAKE_TAG = 'noteplaid-meeting';

/** Each chunk is cut this often, so transcription starts while the meeting is still going. */
export const CHUNK_MS = 3 * 60 * 1000;

/**
 * 16 kHz mono WAV on iOS. The ASR endpoint accepts WAV, FLAC and OPUS.
 * Android records AAC (m4a) from the preset; the server needs a converter before Android uploads work.
 */
const OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  // Live input level for the on-screen waveform.
  isMeteringEnabled: true,
  sampleRate: 16000,
  numberOfChannels: 1,
  ios: {
    ...RecordingPresets.HIGH_QUALITY.ios,
    extension: '.wav',
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.HIGH,
    sampleRate: 16000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
};

type Options = {
  /** Called with the file URI of each finished chunk, in order. */
  onChunk: (uri: string) => void;
};

/** Records a meeting in chunks. Stop returns the total duration in seconds. */
export function useMeetingRecorder({ onChunk }: Options) {
  const recorder = useAudioRecorder(OPTIONS);
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const startedAt = useRef(0);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const rotateTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const onChunkRef = useRef(onChunk);
  onChunkRef.current = onChunk;

  const clearTimers = () => {
    if (tick.current) clearInterval(tick.current);
    if (rotateTimer.current) clearInterval(rotateTimer.current);
    tick.current = null;
    rotateTimer.current = null;
  };

  // Stop the timers if the screen unmounts mid-recording.
  useEffect(
    () => () => {
      clearTimers();
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    },
    [],
  );

  /** Ends the current file, hands it off, and starts a new one with no pause in the meeting. */
  const rotate = useCallback(async () => {
    await recorder.stop();
    const uri = recorder.uri;
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      // One retry so a hiccup between chunks does not end a long meeting.
      await recorder.prepareToRecordAsync();
      recorder.record();
    }
    if (uri) onChunkRef.current(uri);
  }, [recorder]);

  const start = useCallback(async (): Promise<boolean> => {
    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) return false;
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
      // Keep recording if the app goes to the background (needs a development build; Expo Go ignores it).
      shouldPlayInBackground: true,
      allowsBackgroundRecording: true,
    });
    await activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    await recorder.prepareToRecordAsync();
    recorder.record();
    startedAt.current = Date.now();
    setElapsedSec(0);
    setRecording(true);
    tick.current = setInterval(() => setElapsedSec(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    rotateTimer.current = setInterval(() => {
      rotate().catch(() => undefined);
    }, CHUNK_MS);
    return true;
  }, [recorder, rotate]);

  const stop = useCallback(async (): Promise<number> => {
    clearTimers();
    deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    const durationSec = Math.floor((Date.now() - startedAt.current) / 1000);
    await recorder.stop();
    const uri = recorder.uri;
    setRecording(false);
    if (uri) onChunkRef.current(uri);
    return durationSec;
  }, [recorder]);

  /** Current input level from 0 (silence) to 1 (loud). Cheap to call; poll it for a live meter. */
  const getLevel = useCallback((): number => {
    try {
      const db = recorder.getStatus().metering;
      if (typeof db !== 'number' || !Number.isFinite(db)) return 0;
      // Metering is in dBFS (about -160 silent … 0 max). Speech sits roughly between -50 and -10.
      return Math.min(1, Math.max(0, (db + 55) / 45));
    } catch {
      return 0;
    }
  }, [recorder]);

  return { recording, elapsedSec, start, stop, getLevel };
}
