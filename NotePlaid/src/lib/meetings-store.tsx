import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Artifact, ChatTurn, Meeting } from './ai/types';

const STORAGE_KEY = 'noteplaid:meetings:v1';

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

type MeetingsContextValue = {
  ready: boolean;
  meetings: Meeting[];
  getMeeting: (id: string) => Meeting | undefined;
  createMeeting: (title: string) => string;
  updateMeeting: (id: string, patch: Partial<Meeting>) => void;
  appendTranscript: (id: string, text: string) => void;
  addChat: (id: string, turns: ChatTurn[]) => void;
  addArtifact: (id: string, artifact: Omit<Artifact, 'id' | 'createdAt'>) => void;
  removeArtifact: (id: string, artifactId: string) => void;
  deleteMeeting: (id: string) => void;
};

const MeetingsContext = createContext<MeetingsContextValue | null>(null);

function normalize(m: Partial<Meeting> & { id: string }): Meeting {
  // A meeting left "recording" or "processing" by an app restart can't finish, so mark it as errored.
  const interrupted = m.status === 'recording' || m.status === 'processing';
  return {
    id: m.id,
    title: m.title ?? 'Meeting',
    startedAt: m.startedAt ?? Date.now(),
    durationSec: m.durationSec ?? 0,
    status: interrupted ? 'error' : (m.status ?? 'ready'),
    rawTranscript: m.rawTranscript ?? '',
    cleanTranscript: m.cleanTranscript ?? '',
    chunksDone: m.chunksDone ?? 0,
    progress: interrupted ? null : (m.progress ?? null),
    error: interrupted ? 'The app closed before this meeting finished processing.' : (m.error ?? null),
    chat: m.chat ?? [],
    artifacts: m.artifacts ?? [],
  };
}

export function MeetingsProvider({ children }: { children: ReactNode }) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      const loaded = raw ? (JSON.parse(raw) as Partial<Meeting>[]).map((m) => normalize(m as Meeting)) : [];
      setMeetings(loaded);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(meetings));
  }, [meetings, ready]);

  const patchOne = useCallback((id: string, fn: (m: Meeting) => Meeting) => {
    setMeetings((prev) => prev.map((m) => (m.id === id ? fn(m) : m)));
  }, []);

  const createMeeting = useCallback((title: string) => {
    const id = uid();
    const meeting = normalize({ id, title, startedAt: Date.now(), status: 'recording' });
    setMeetings((prev) => [meeting, ...prev]);
    return id;
  }, []);

  const updateMeeting = useCallback((id: string, patch: Partial<Meeting>) => patchOne(id, (m) => ({ ...m, ...patch })), [patchOne]);

  const appendTranscript = useCallback(
    (id: string, text: string) =>
      patchOne(id, (m) => ({
        ...m,
        rawTranscript: [m.rawTranscript, text].filter(Boolean).join(' '),
        chunksDone: m.chunksDone + 1,
      })),
    [patchOne],
  );

  const addChat = useCallback((id: string, turns: ChatTurn[]) => patchOne(id, (m) => ({ ...m, chat: [...m.chat, ...turns] })), [patchOne]);

  const addArtifact = useCallback(
    (id: string, artifact: Omit<Artifact, 'id' | 'createdAt'>) =>
      patchOne(id, (m) => ({ ...m, artifacts: [{ ...artifact, id: uid(), createdAt: Date.now() }, ...m.artifacts] })),
    [patchOne],
  );

  const removeArtifact = useCallback(
    (id: string, artifactId: string) => patchOne(id, (m) => ({ ...m, artifacts: m.artifacts.filter((a) => a.id !== artifactId) })),
    [patchOne],
  );

  const deleteMeeting = useCallback((id: string) => setMeetings((prev) => prev.filter((m) => m.id !== id)), []);

  const value = useMemo<MeetingsContextValue>(
    () => ({
      ready,
      meetings,
      getMeeting: (id) => meetings.find((m) => m.id === id),
      createMeeting,
      updateMeeting,
      appendTranscript,
      addChat,
      addArtifact,
      removeArtifact,
      deleteMeeting,
    }),
    [ready, meetings, createMeeting, updateMeeting, appendTranscript, addChat, addArtifact, removeArtifact, deleteMeeting],
  );

  return <MeetingsContext.Provider value={value}>{children}</MeetingsContext.Provider>;
}

export function useMeetings() {
  const ctx = useContext(MeetingsContext);
  if (!ctx) throw new Error('useMeetings must be used inside MeetingsProvider');
  return ctx;
}
