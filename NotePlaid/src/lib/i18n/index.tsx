// Idioma de la app: elige español o inglés y da la función t() para traducir.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, es, type StringKey } from './strings';

export type Lang = 'es' | 'en';
export type LangPref = 'system' | Lang;
export type { StringKey } from './strings';

const STORAGE_KEY = 'noteplaid:lang';
const dictionaries: Record<Lang, Record<StringKey, string>> = { en, es };

/** Español si el idioma del dispositivo es español; inglés en cualquier otro caso. */
function deviceLang(): Lang {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return code === 'es' ? 'es' : 'en';
}

type Translate = (key: StringKey, vars?: Record<string, string | number>) => string;

type I18nValue = {
  lang: Lang;
  pref: LangPref;
  setPref: (p: LangPref) => void;
  t: Translate;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<LangPref>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (saved === 'system' || saved === 'es' || saved === 'en') setPrefState(saved);
    });
  }, []);

  const setPref = useCallback((p: LangPref) => {
    setPrefState(p);
    AsyncStorage.setItem(STORAGE_KEY, p);
  }, []);

  const lang: Lang = pref === 'system' ? deviceLang() : pref;

  const t = useCallback<Translate>(
    (key, vars) => {
      let s = dictionaries[lang][key] ?? en[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
      return s;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, pref, setPref, t }), [lang, pref, setPref, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
