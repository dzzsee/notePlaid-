import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { CategoryId, NoteColor } from './types';

export type Palette = {
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  /** Strong fill for selected chips, the FAB and the active day. */
  accent: string;
  /** Text and icons placed on top of `accent`. */
  onAccent: string;
  danger: string;
  success: string;
  /** Quiet fill for icon buttons, inputs and inactive chips. */
  subtle: string;
};

export const palettes: Record<'light' | 'dark', Palette> = {
  light: {
    background: '#F4F4F4',
    surface: '#FFFFFF',
    text: '#111111',
    muted: '#8A8A8A',
    border: '#D9D9D9',
    accent: '#2B2B2B',
    onAccent: '#FFFFFF',
    danger: '#D64545',
    success: '#2E9E5B',
    subtle: '#ECECEC',
  },
  dark: {
    background: '#121212',
    surface: '#1E1E1E',
    text: '#F2F2F2',
    muted: '#9A9A9A',
    border: '#3A3A3A',
    accent: '#EDEDED',
    onAccent: '#111111',
    danger: '#FF6B6B',
    success: '#4CC983',
    subtle: '#262626',
  },
};

// Note card colors stay pastel in both themes, so card text keeps dark ink.
export const noteColors: Record<NoteColor, string> = {
  blue: '#CFE3FF',
  pink: '#FFD1DC',
  green: '#C9F2D0',
  yellow: '#FFF1B8',
  purple: '#DCCFFF',
  orange: '#FFD6BC',
};

/** Ionicons names. Labels come from i18n (`category.<id>`). */
export type IconName = ComponentProps<typeof Ionicons>['name'];

export const categories: { id: CategoryId; icon: IconName }[] = [
  { id: 'general', icon: 'document-text-outline' },
  { id: 'shopping', icon: 'bag-handle-outline' },
  { id: 'lecture', icon: 'school-outline' },
  { id: 'grocery', icon: 'cart-outline' },
];

export const categoryIcon = (id: CategoryId): IconName => categories.find((c) => c.id === id)?.icon ?? 'document-text-outline';

/** Shared spacing and radius scale (4pt grid). */
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };
