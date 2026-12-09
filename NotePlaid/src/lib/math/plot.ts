// Prepara los puntos de la gráfica para dibujarlos: trozos, rango y marcas de los ejes.
import type { GraphPoint } from './solver';

export type Point = { x: number; y: number };
/** Una curva partida allí donde el modelo indicó un punto no definido o un salto fuera de la gráfica. */
export type Segments = Point[][];

/** Convierte los puntos calculados por el modelo en trozos que se pueden dibujar. Aquí no se evalúa ninguna expresión. */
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
    // Un salto enorme entre vecinos suele indicar una asíntota, así que se empieza un trozo nuevo.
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

/** Un rango de y que abarca todas las curvas, sin contar valores extremos. */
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

/** Paso redondo para las marcas del eje, como 1, 2, 5, 10 × 10^n. */
export function niceStep(span: number, targetTicks = 6): number {
  const raw = span / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const nice = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10;
  return nice * pow;
}
