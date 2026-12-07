import type { GraphPoint } from './solver';

export type Point = { x: number; y: number };
/** A curve split wherever the model reported an undefined point or a jump off the plot. */
export type Segments = Point[][];

/** Turns the model's computed points into drawable pieces. No expression is evaluated here. */
export function toSegments(points: GraphPoint[]): Segments {
  const segments: Segments = [];
  let current: Point[] = [];
  let prev: Point | null = null;
  for (const p of points) {
    if (p.y === null) {
      if (current.length > 1) segments.push(current);
      current = [];
      prev = null;
      continue;
    }
    const pt = { x: p.x, y: p.y };
    // A huge jump between neighbours usually means an asymptote, so start a new piece.
    if (prev && Math.abs(pt.y - prev.y) > (Math.abs(prev.y) + 1) * 20) {
      if (current.length > 1) segments.push(current);
      current = [];
    }
    current.push(pt);
    prev = pt;
  }
  if (current.length > 1) segments.push(current);
  return segments;
}

/** A y-range that fits every curve, ignoring extreme outliers. */
export function yRange(curves: Segments[]): { yMin: number; yMax: number } {
  const ys = curves.flat(2).map((p) => p.y).sort((a, b) => a - b);
  if (ys.length === 0) return { yMin: -10, yMax: 10 };
  const lo = ys[Math.floor(ys.length * 0.02)];
  const hi = ys[Math.min(ys.length - 1, Math.floor(ys.length * 0.98))];
  const pad = Math.max((hi - lo) * 0.1, 0.5);
  let yMin = Math.min(lo - pad, 0);
  let yMax = Math.max(hi + pad, 0);
  if (yMin === yMax) {
    yMin -= 1;
    yMax += 1;
  }
  return { yMin, yMax };
}

/** Round step for axis ticks, such as 1, 2, 5, 10 × 10^n. */
export function niceStep(span: number, targetTicks = 6): number {
  const raw = span / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const nice = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10;
  return nice * pow;
}
