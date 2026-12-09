// Formato de fechas, horas y duraciones en español e inglés.
import type { Lang } from './i18n';

const DAYS: Record<Lang, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  es: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
};
const DAYS_LONG: Record<Lang, string[]> = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
};
const MONTHS: Record<Lang, string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
};
const WEEKDAY_LETTERS: Record<Lang, string[]> = {
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  es: ['D', 'L', 'M', 'X', 'J', 'V', 'S'],
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Segundos en formato mm:ss. */
export const clock = (sec: number) => `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const dayLabel = (d: Date, lang: Lang = 'en') => DAYS[lang][d.getDay()];

export const weekdayLetters = (lang: Lang = 'en') => WEEKDAY_LETTERS[lang];

export const monthLabel = (d: Date, lang: Lang = 'en') => `${cap(MONTHS[lang][d.getMonth()])} ${d.getFullYear()}`;

/** p. ej. "Monday, 7 December" / "Lunes, 7 de diciembre". */
export function fullDate(d: Date, lang: Lang = 'en'): string {
  return lang === 'es'
    ? `${cap(DAYS_LONG.es[d.getDay()])}, ${d.getDate()} de ${MONTHS.es[d.getMonth()]}`
    : `${DAYS_LONG.en[d.getDay()]}, ${d.getDate()} ${MONTHS.en[d.getMonth()]}`;
}

/** p. ej. "Mon 7 Dec" / "Lun 7 dic". */
export const longDate = (d: Date, lang: Lang = 'en') =>
  `${DAYS[lang][d.getDay()]} ${d.getDate()} ${MONTHS[lang][d.getMonth()].slice(0, 3)}`;

/** p. ej. "7 Dec" / "7 dic". */
export const shortDate = (ts: number, lang: Lang = 'en') => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[lang][d.getMonth()].slice(0, 3)}`;
};

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Devuelve la semana de domingo a sábado que contiene `date`. */
export function weekOf(date: Date): Date[] {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export function formatDateTime(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Clave estable para un día del calendario; se usa para marcar los días con recordatorios. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function formatReminder(ts: number, lang: Lang = 'en'): string {
  const d = new Date(ts);
  return `${longDate(d, lang)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Clave del saludo según la hora del día. */
export function greetingKey(now = new Date()): 'greet.morning' | 'greet.afternoon' | 'greet.evening' {
  const h = now.getHours();
  return h < 12 ? 'greet.morning' : h < 19 ? 'greet.afternoon' : 'greet.evening';
}
