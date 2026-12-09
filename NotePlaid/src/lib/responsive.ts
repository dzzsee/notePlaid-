// Tamaños adaptados a la pantalla (móvil, móvil grande, tableta).
import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

/**
 * Puntos de corte, como las media queries de CSS:
 *   compact  < 430pt  (la mayoría de móviles)
 *   regular  430–767pt (móviles grandes, pantalla dividida)
 *   wide     ≥ 768pt  (tabletas)
 */
export type Breakpoint = 'compact' | 'regular' | 'wide';

/** Ancho para el que se diseñaron los tamaños base. */
const DESIGN_WIDTH = 390;
/** El contenido nunca pasa de este ancho, para que en pantallas anchas las filas no se estiren. */
const MAX_CONTENT_WIDTH = 640;

export type Responsive = {
  width: number;
  height: number;
  bp: Breakpoint;
  /** Margen horizontal de la página: 5 % de la pantalla, entre 12 y 32pt. */
  gutter: number;
  /** Ancho de la columna de contenido centrada. */
  contentWidth: number;
  /** `p` por ciento del ancho de la pantalla. */
  pct: (p: number) => number;
  /** `p` por ciento del alto de la pantalla. */
  vh: (p: number) => number;
  /** Escala un tamaño diseñado para una pantalla de 390pt, limitado a ±30 %. */
  scale: (size: number) => number;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Devuelve el mismo objeto mientras no cambie el tamaño de la ventana, así que se puede usar en dependencias de hooks. */
export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();
  return useMemo(
    () => ({
      width,
      height,
      bp: width >= 768 ? 'wide' : width >= 430 ? 'regular' : 'compact',
      gutter: clamp(width * 0.05, 12, 32),
      contentWidth: Math.min(width, MAX_CONTENT_WIDTH),
      pct: (p) => (width * p) / 100,
      vh: (p) => (height * p) / 100,
      scale: (size) => clamp((size * width) / DESIGN_WIDTH, size * 0.7, size * 1.3),
    }),
    [width, height],
  );
}
