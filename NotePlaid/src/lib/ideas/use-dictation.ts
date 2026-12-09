// Hook para dictar por voz: graba y devuelve el texto transcrito.
import { File } from 'expo-file-system';
import { useRef, useState } from 'react';
import { transcribeChunk } from '../ai/api';
import { useMeetingRecorder } from '../ai/use-meeting-recorder';

/** Graba la voz con la grabadora de reuniones y devuelve las palabras transcritas. */
export function useDictation(lang: 'es' | 'en') {
  const clips = useRef<string[]>([]);
  const [transcribing, setTranscribing] = useState(false);
  const { recording, start, stop, getLevel } = useMeetingRecorder({ onChunk: (uri) => clips.current.push(uri) });

  /** Devuelve false si no se permite el micrófono. */
  const begin = async (): Promise<boolean> => {
    clips.current = [];
    return start();
  };

  /** Para la grabación y devuelve lo que se dijo ('' si no se oyó nada). Lanza un error si falla la transcripción. */
  const finish = async (): Promise<string> => {
    await stop(); // entrega el último trozo antes de volver
    setTranscribing(true);
    let said = '';
    try {
      for (const uri of clips.current) {
        said = [said, await transcribeChunk(uri, lang === 'en' ? 'en-GB' : 'es-ES')].filter(Boolean).join(' ');
        try {
          new File(uri).delete(); // el audio se descarta; solo se guardan las palabras
        } catch {
          // Ya no existe.
        }
      }
    } finally {
      setTranscribing(false);
    }
    return said.trim();
  };

  return { recording, transcribing, getLevel, begin, finish };
}
