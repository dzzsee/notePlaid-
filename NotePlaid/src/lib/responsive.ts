import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

/**
 * Breakpoints, like CSS media queries:
 *   compact  < 430pt  (most phones)
 *   regular  430–767pt (large phones, split view)
 *   wide     ≥ 768pt  (tablets)
 */
export type Breakpoint = 'compact' | 'regular' | 'wide';

/** Width the base sizes were designed for. */
const DESIGN_WIDTH = 390;
/** Content never grows past this width, so wide screens don't stretch rows. */
const MAX_CONTENT_WIDTH = 640;

export type Responsive = {
  width: number;
  height: number;
  bp: Breakpoint;
  /** Horizontal page margin: 5% of the screen, kept between 12 and 32pt. */
  gutter: number;
  /** Width of the centred content column. */
  contentWidth: number;
  /** `p` percent of the screen width. */
  pct: (p: number) => number;
  /** `p` percent of the screen height. */
  vh: (p: number) => number;
  /** Scales a size designed for a 390pt screen, clamped to ±30%. */
  scale: (size: number) => number;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Returns the same object until the window size changes, so it is safe in hook dependencies. */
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
