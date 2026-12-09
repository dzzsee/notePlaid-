import { File } from 'expo-file-system';
import { useRef, useState } from 'react';
import { transcribeChunk } from '../ai/api';
import { useMeetingRecorder } from '../ai/use-meeting-recorder';

/** Records speech with the meeting recorder and returns the transcribed words. */
export function useDictation(lang: 'es' | 'en') {
  const clips = useRef<string[]>([]);
  const [transcribing, setTranscribing] = useState(false);
  const { recording, start, stop, getLevel } = useMeetingRecorder({ onChunk: (uri) => clips.current.push(uri) });

  /** Returns false if the microphone is not allowed. */
  const begin = async (): Promise<boolean> => {
    clips.current = [];
    return start();
  };

  /** Stops recording and returns what was said ('' when nothing was heard). Throws if transcription fails. */
  const finish = async (): Promise<string> => {
    await stop(); // hands over the last chunk before it returns
    setTranscribing(true);
    let said = '';
    try {
      for (const uri of clips.current) {
        said = [said, await transcribeChunk(uri, lang === 'en' ? 'en-GB' : 'es-ES')].filter(Boolean).join(' ');
        try {
          new File(uri).delete(); // audio is discarded; only the words are kept
        } catch {
          // Already gone.
        }
      }
    } finally {
      setTranscribing(false);
    }
    return said.trim();
  };

  return { recording, transcribing, getLevel, begin, finish };
}
