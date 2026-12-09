// Hook que graba audio por trozos para transcribirlo mientras se habla.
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

/** Mantiene la pantalla encendida toda la reunión: si el móvil se bloquea, iOS para la grabación. */
const KEEP_AWAKE_TAG = 'noteplaid-meeting';

/** Cada cuánto se corta un trozo, para que la transcripción empiece mientras la reunión sigue. */
export const CHUNK_MS = 3 * 60 * 1000;

/**
 * WAV mono de 16 kHz en iOS. El endpoint de ASR acepta WAV, FLAC y OPUS.
 * Android graba AAC (m4a) con el preset; el servidor necesita un conversor antes de que funcionen las subidas desde Android.
 */
const OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  // Nivel de entrada en directo para la onda en pantalla.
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
  /** Se llama con la URI de cada trozo terminado, en orden. */
  onChunk: (uri: string) => void;
};

/** Graba una reunión por trozos. Parar devuelve la duración total en segundos. */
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

  // Para los temporizadores si la pantalla se desmonta a mitad de grabación.
  useEffect(
    () => () => {
      clearTimers();
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    },
    [],
  );

  /** Cierra el archivo actual, lo entrega y empieza otro sin pausa en la reunión. */
  const rotate = useCallback(async () => {
    await recorder.stop();
    const uri = recorder.uri;
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      // Un reintento para que un fallo entre trozos no corte una reunión larga.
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
      // Sigue grabando si la app pasa a segundo plano (necesita una development build; Expo Go lo ignora).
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

  /** Nivel de entrada actual de 0 (silencio) a 1 (fuerte). Es barato; consúltalo a menudo para un medidor en directo. */
  const getLevel = useCallback((): number => {
    try {
      const db = recorder.getStatus().metering;
      if (typeof db !== 'number' || !Number.isFinite(db)) return 0;
      // El medidor va en dBFS (unos -160 en silencio … 0 al máximo). La voz suele estar entre -50 y -10.
      return Math.min(1, Math.max(0, (db + 55) / 45));
    } catch {
      return 0;
    }
  }, [recorder]);

  return { recording, elapsedSec, start, stop, getLevel };
}
