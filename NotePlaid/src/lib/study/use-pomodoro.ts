// Hook del temporizador Pomodoro.
import * as Notifications from 'expo-notifications';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ensureNotificationPermission } from '../reminders';

const TAG = 'noteplaid-pomodoro';

export type Phase = 'focus' | 'break';

/**
 * Temporizador Pomodoro basado en la hora de fin, así que sigue siendo exacto aunque los ticks se retrasen.
 * Una notificación local avisa del final de cada fase.
 */
export function usePomodoro(onFinish: (phase: Phase) => void) {
  const [phase, setPhase] = useState<Phase>('focus');
  const [total, setTotal] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [running, setRunning] = useState(false);
  const endsAt = useRef(0);
  const notification = useRef<string | null>(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;

  const cancelNotice = () => {
    if (notification.current) Notifications.cancelScheduledNotificationAsync(notification.current).catch(() => undefined);
    notification.current = null;
  };

  const schedule = async (seconds: number, message: string) => {
    cancelNotice();
    if (!(await ensureNotificationPermission())) return;
    notification.current = await Notifications.scheduleNotificationAsync({
      content: { title: 'NotePlaid', body: message },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)) },
    });
  };

  const run = useCallback((seconds: number, message: string) => {
    endsAt.current = Date.now() + seconds * 1000;
    setRemaining(seconds);
    setRunning(true);
    activateKeepAwakeAsync(TAG).catch(() => undefined);
    schedule(seconds, message).catch(() => undefined);
  }, []);

  const start = useCallback(
    (next: Phase, minutes: number, message: string) => {
      setPhase(next);
      setTotal(minutes * 60);
      run(minutes * 60, message);
    },
    [run],
  );

  const pause = useCallback(() => {
    setRunning(false);
    cancelNotice();
    deactivateKeepAwake(TAG).catch(() => undefined);
  }, []);

  const resume = useCallback((message: string) => run(remaining, message), [remaining, run]);

  const reset = useCallback(() => {
    pause();
    setTotal(0);
    setRemaining(0);
    setPhase('focus');
  }, [pause]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((endsAt.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        clearInterval(id);
        setRunning(false);
        setTotal(0);
        notification.current = null; // se deja que salte
        deactivateKeepAwake(TAG).catch(() => undefined);
        finish.current(phase);
      }
    }, 500);
    return () => clearInterval(id);
  }, [running, phase]);

  useEffect(
    () => () => {
      cancelNotice();
      deactivateKeepAwake(TAG).catch(() => undefined);
    },
    [],
  );

  return { phase, total, remaining, running, start, pause, resume, reset };
}
