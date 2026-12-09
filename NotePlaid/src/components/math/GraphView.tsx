// Dibuja en SVG la gráfica que calcula el modo matemáticas.
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { niceStep, toSegments, yRange, type Segments } from '../../lib/math/plot';
import type { GraphSpec } from '../../lib/math/solver';
import { useColors, useThemedStyles, type Palette } from '../../lib/theme-context';

const CURVE_COLORS = ['#2B6CB0', '#E4572E', '#2E9E5B', '#7B5EA7'];

type Props = { graph: GraphSpec; width: number };

export function GraphView({ graph, width }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const height = Math.round(width * 0.75);
  const pad = 36;

  const curves = useMemo(() => graph.series.map((s) => toSegments(s.points)), [graph]);
  const { yMin, yMax } = useMemo(() => yRange(curves), [curves]);

  const plotW = width - pad * 2;
  const plotH = height - pad * 2;
  const sx = (x: number) => pad + ((x - graph.xMin) / (graph.xMax - graph.xMin)) * plotW;
  const sy = (y: number) => pad + ((yMax - y) / (yMax - yMin)) * plotH;

  const xStep = niceStep(graph.xMax - graph.xMin);
  const yStep = niceStep(yMax - yMin);
  const xTicks = ticks(graph.xMin, graph.xMax, xStep);
  const yTicks = ticks(yMin, yMax, yStep);

  const xAxisY = Math.min(Math.max(sy(0), pad), pad + plotH);
  const yAxisX = Math.min(Math.max(sx(0), pad), pad + plotW);

  return (
    <View style={styles.wrap}>
      <Svg width={width} height={height}>
        {xTicks.map((x) => (
          <Line key={`gx${x}`} x1={sx(x)} x2={sx(x)} y1={pad} y2={pad + plotH} stroke={colors.border} strokeWidth={1} />
        ))}
        {yTicks.map((y) => (
          <Line key={`gy${y}`} x1={pad} x2={pad + plotW} y1={sy(y)} y2={sy(y)} stroke={colors.border} strokeWidth={1} />
        ))}
        <Line x1={pad} x2={pad + plotW} y1={xAxisY} y2={xAxisY} stroke={colors.text} strokeWidth={1.5} />
        <Line x1={yAxisX} x2={yAxisX} y1={pad} y2={pad + plotH} stroke={colors.text} strokeWidth={1.5} />
        {xTicks.map((x) => (
          <SvgText key={`tx${x}`} x={sx(x)} y={xAxisY + 14} fontSize={10} fill={colors.muted} textAnchor="middle">
            {fmt(x)}
          </SvgText>
        ))}
        {yTicks.map((y) => (
          <SvgText key={`ty${y}`} x={yAxisX - 6} y={sy(y) + 3} fontSize={10} fill={colors.muted} textAnchor="end">
            {fmt(y)}
          </SvgText>
        ))}
        {curves.map((segments, ci) => (
          <Path key={ci} d={toPath(segments, sx, sy)} stroke={CURVE_COLORS[ci % CURVE_COLORS.length]} strokeWidth={2.5} fill="none" />
        ))}
      </Svg>
      <View style={styles.legend}>
        {graph.series.map((s, i) => (
          <View key={s.label + i} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: CURVE_COLORS[i % CURVE_COLORS.length] }]} />
            <Text style={styles.legendText}>{s.label}</Text>
          </View>
        ))}
      </View>
      {graph.note ? <Text style={styles.note}>{graph.note}</Text> : null}
    </View>
  );
}

function ticks(min: number, max: number, step: number): number[] {
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) {
    out.push(Math.round(v / step) * step);
  }
  return out.slice(0, 30);
}

function fmt(n: number): string {
  return Math.abs(n) >= 1000 || (Math.abs(n) < 0.01 && n !== 0) ? n.toExponential(1) : String(Number(n.toFixed(2)));
}

function toPath(segments: Segments, sx: (x: number) => number, sy: (y: number) => number): string {
  return segments
    .map((pts) =>
      pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`)
        .join(' '),
    )
    .join(' ');
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: { gap: 8 },
    legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    swatch: { width: 12, height: 12, borderRadius: 6 },
    legendText: { fontSize: 13, color: colors.text },
    note: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  });
