// Almacén genérico: lista guardada en el dispositivo y compartida con contexto de React.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/** Lista de elementos con id guardada en el dispositivo y compartida por contexto. La usan reuniones, ideas, planes de estudio y pódcasts. */
export function createCollection<T extends { id: string }>(storageKey: string, onLoad: (item: T) => T = (i) => i) {
  type Value = {
    items: T[];
    get: (id: string) => T | undefined;
    add: (item: T) => void;
    update: (id: string, patch: Partial<T> | ((item: T) => Partial<T>)) => void;
    remove: (id: string) => void;
  };
  const Context = createContext<Value | null>(null);

  function Provider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<T[]>([]);
    const [ready, setReady] = useState(false);

    useEffect(() => {
      AsyncStorage.getItem(storageKey).then((raw) => {
        if (raw) setItems((JSON.parse(raw) as T[]).map(onLoad));
        setReady(true);
      });
    }, []);

    useEffect(() => {
      if (ready) AsyncStorage.setItem(storageKey, JSON.stringify(items));
    }, [items, ready]);

    const add = useCallback((item: T) => setItems((prev) => [item, ...prev]), []);
    const update = useCallback<Value['update']>((id, patch) => {
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...(typeof patch === 'function' ? patch(i) : patch) } : i)));
    }, []);
    const remove = useCallback((id: string) => setItems((prev) => prev.filter((i) => i.id !== id)), []);

    const value = useMemo(() => ({ items, get: (id: string) => items.find((i) => i.id === id), add, update, remove }), [items, add, update, remove]);
    return <Context.Provider value={value}>{children}</Context.Provider>;
  }

  function useCollection(): Value {
    const ctx = useContext(Context);
    if (!ctx) throw new Error(`Missing provider for ${storageKey}`);
    return ctx;
  }

  return { Provider, useCollection };
}

export const newId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
