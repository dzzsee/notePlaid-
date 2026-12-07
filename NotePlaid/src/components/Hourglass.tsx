import { useEffect, useRef, useState } from 'react';
import Svg, { ClipPath, Defs, Line, Path, Rect } from 'react-native-svg';

type Props = {
  /** 0 = all sand on top, 1 = all sand at the bottom. */
  progress: number;
  size?: number;
  color: string;
  /** Sand colour; defaults to `color`. */
  sand?: string;
};

// Glass shape in a 24×24 box: top bulb from y=4 to the neck at y=12, bottom bulb from 12 to 20.
const GLASS = 'M6 4 H18 C18 8 14 10 12.6 12 C14 14 18 16 18 20 H6 C6 16 10 14 11.4 12 C10 10 6 8 6 4 Z';
const TOP = 4;
const NECK = 12;
const BOTTOM = 20;
const HALF = NECK - TOP;

/** Hourglass whose sand runs from the top bulb into the bottom one as `progress` goes 0 → 1. */
export function Hourglass({ progress, size = 20, color, sand }: Props) {
  const p = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  const sandColor = sand ?? color;
  // Top sand shrinks downwards toward the neck; bottom sand grows upwards from the base.
  const topHeight = HALF * (1 - p);
  const bottomHeight = HALF * p;
  const flowing = p > 0 && p < 1;
  // Unique per instance so several hourglasses on one screen don't share a clip.
  const clipId = useRef(`glass-${Math.random().toString(36).slice(2)}`).current;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}>
      <Defs>
        <ClipPath id={clipId}>
          <Path d={GLASS} />
        </ClipPath>
      </Defs>
      <Rect x={0} y={NECK - topHeight} width={24} height={topHeight} fill={sandColor} clipPath={`url(#${clipId})`} />
      <Rect x={0} y={BOTTOM - bottomHeight} width={24} height={bottomHeight} fill={sandColor} clipPath={`url(#${clipId})`} />
      {flowing ? <Line x1={12} y1={NECK} x2={12} y2={BOTTOM - bottomHeight} stroke={sandColor} strokeWidth={0.9} /> : null}
      <Path d={GLASS} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      <Line x1={4.5} y1={3.2} x2={19.5} y2={3.2} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={4.5} y1={20.8} x2={19.5} y2={20.8} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * For a single request with no real progress events: fills quickly at first, then
 * slows and never passes 95% until `active` turns false. `expectedMs` is a typical duration.
 */
export function useEstimatedProgress(active: boolean, expectedMs: number): number {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!active) {
      setP(0);
      return;
    }
    const started = Date.now();
    const id = setInterval(() => {
      const t = (Date.now() - started) / expectedMs;
      setP(Math.min(0.95, 1 - Math.exp(-2 * t)));
    }, 200);
    return () => clearInterval(id);
  }, [active, expectedMs]);
  return p;
}
