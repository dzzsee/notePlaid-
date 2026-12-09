// Tema claro u oscuro de la app y hooks para usar sus colores.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { palettes, type Palette } from './theme';

export type { Palette } from './theme';

export type ThemePref = 'system' | 'light' | 'dark';
type Scheme = 'light' | 'dark';

const STORAGE_KEY = 'noteplaid:theme';

type ThemeContextValue = {
  pref: ThemePref;
  scheme: Scheme;
  colors: Palette;
  cyclePref: () => void;
  setPref: (p: ThemePref) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [pref, setPrefState] = useState<ThemePref>('system');

  const setPref = useCallback((p: ThemePref) => {
    setPrefState(p);
    AsyncStorage.setItem(STORAGE_KEY, p);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') setPrefState(saved);
    });
  }, []);

  // Rota entre Auto → Claro → Oscuro → Auto y recuerda la elección.
  const cyclePref = useCallback(() => {
    const next: ThemePref = pref === 'system' ? 'light' : pref === 'light' ? 'dark' : 'system';
    setPref(next);
  }, [pref, setPref]);

  const scheme: Scheme = pref === 'system' ? system : pref;
  const value = useMemo(
    () => ({ pref, scheme, colors: palettes[scheme], cyclePref, setPref }),
    [pref, scheme, cyclePref, setPref],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('Theme hooks must be used inside ThemeProvider');
  return ctx;
}

export function useColors(): Palette {
  return useThemeContext().colors;
}

export function useThemePref() {
  const { pref, scheme, cyclePref, setPref } = useThemeContext();
  return { pref, scheme, cyclePref, setPref };
}

/** Crea estilos a partir de la paleta activa. `make` debe ser una función estable, definida fuera del componente. */
export function useThemedStyles<T>(make: (colors: Palette) => T): T {
  const colors = useColors();
  return useMemo(() => make(colors), [colors, make]);
}
