import { useMemo } from 'react';
import type { Artifact, ChatTurn, Meeting } from './ai/types';
import { createCollection, newId } from './collection';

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

const { Provider, useCollection } = createCollection<Meeting>('noteplaid:meetings:v1', normalize);
export const MeetingsProvider = Provider;

export function useMeetings() {
  const { items, get, add, update, remove } = useCollection();
  // add, update and remove never change, so these actions keep the same identity between renders.
  const actions = useMemo(
    () => ({
      createMeeting: (title: string) => {
        const meeting = normalize({ id: newId(), title, startedAt: Date.now(), status: 'recording' });
        add(meeting);
        return meeting.id;
      },
      updateMeeting: update,
      deleteMeeting: remove,
      appendTranscript: (id: string, text: string) =>
        update(id, (m) => ({ rawTranscript: [m.rawTranscript, text].filter(Boolean).join(' '), chunksDone: m.chunksDone + 1 })),
      addChat: (id: string, turns: ChatTurn[]) => update(id, (m) => ({ chat: [...m.chat, ...turns] })),
      addArtifact: (id: string, artifact: Omit<Artifact, 'id' | 'createdAt'>) =>
        update(id, (m) => ({ artifacts: [{ ...artifact, id: newId(), createdAt: Date.now() }, ...m.artifacts] })),
      removeArtifact: (id: string, artifactId: string) =>
        update(id, (m) => ({ artifacts: m.artifacts.filter((a) => a.id !== artifactId) })),
    }),
    [add, update, remove],
  );
  return { meetings: items, getMeeting: get, ...actions };
}
