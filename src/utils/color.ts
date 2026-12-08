/**
 * Heatmap color utilities.
 *
 * Provides perceptually uniform sequential color scales for the
 * seasonality matrix heatmap, supporting linear, logarithmic, and
 * percentile-based normalization modes.
 */

import type { ColorScale } from '@/types';

// ─── Perceptually uniform sequential palette ──────────────────────────────

/**
 * Base gradient stops in RGB hex — dark purple → light warm.
 * Used by the main color function.
 */
const BASE_STOPS = [
  '#0d1117',
  '#1b2028',
  '#2a2f3a',
  '#3b3a4b',
  '#4c4a62',
  '#5d5b7a',
  '#6e6c92',
  '#8080b2',
  '#9194c2',
  '#a3a8c9',
  '#b5bdd3',
  '#c7d1dc',
  '#d4e1da',
];

/**
 * Green-tinged stops for positive 'a' channel (OKLCH).
 */
const GREEN_STOPS = [
  '#0d1117', '#1a2920', '#283a2a', '#3a4c37',
  '#4c5e45', '#5d7156', '#6e8367', '#7f9579',
  '#90a78a', '#a1b99c', '#b2cbad', '#c4ddbf', '#d5eed0',
];

/**
 * Purple-tinged stops for negative 'a' channel (OKLCH).
 */
const PURPLE_STOPS = [
  '#0d1117', '#1c192b', '#2c203a', '#3d2b4a',
  '#4e375a', '#5f436a', '#704f7a', '#815b8a',
  '#92679a', '#a374aa', '#b481ba', '#c68eca', '#d79bcf',
];

/**
 * Convert an OKLCH color triplet to a CSS hex string.
 * Uses a simplified lookup into predefined gradient stops.
 */
function oklchToHex(l: number, a: number): string {
  const t = Math.max(0, Math.min(1, l));
  const hueShift = a > 0.1 ? 1 : a < -0.1 ? -1 : 0;

  if (hueShift > 0) {
    return lerpColor(GREEN_STOPS, t);
  } else if (hueShift < 0) {
    return lerpColor(PURPLE_STOPS, t);
  }

  return lerpColor(BASE_STOPS, t);
}

/** Linear interpolation between hex colors in an array. */
function lerpColor(stops: string[], t: number): string {
  if (t <= 0) return stops[0];
  if (t >= 1) return stops[stops.length - 1];

  const idx = t * (stops.length - 1);
  const i = Math.floor(idx);
  const frac = idx - i;

  if (i >= stops.length - 1) return stops[stops.length - 1];

  return interpolateHex(stops[i], stops[i + 1], frac);
}

/** Interpolate between two hex color strings. */
function interpolateHex(hex1: string, hex2: string, t: number): string {
  const r1 = parseInt(hex1.slice(1, 3), 16);
  const g1 = parseInt(hex1.slice(3, 5), 16);
  const b1 = parseInt(hex1.slice(5, 7), 16);

  const r2 = parseInt(hex2.slice(1, 3), 16);
  const g2 = parseInt(hex2.slice(3, 5), 16);
  const b2 = parseInt(hex2.slice(5, 7), 16);

  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);

  return `rgb(${r}, ${g}, ${b})`;
}

// ─── Color scale computation ──────────────────────────────────────────────

/**
 * A function that maps a normalized value (0..1) to a CSS color string.
 */
export type ColorFn = (t: number) => string;

/**
 * Create a sequential heatmap color function.
 * Values in [0, 1] are mapped to colors from dark to bright.
 */
export function createSequentialScale(): ColorFn {
  return (t: number) => {
    const clamped = Math.max(0, Math.min(1, t));
    return oklchToHex(0.15 + clamped * 0.75, 0.15 + clamped * 0.05);
  };
}

/**
 * Create a diverging color function that goes from dark → peak color → dark.
 * Useful for indicating "notable" values.
 */
export function createDivergingScale(peakColor: string = '#5847a8'): ColorFn {
  return (t: number) => {
    const clamped = Math.max(0, Math.min(1, t));
    if (clamped < 0.5) {
      const localT = clamped * 2;
      return interpolateHex('#0d1117', peakColor, localT);
    } else {
      const localT = (clamped - 0.5) * 2;
      return interpolateHex(peakColor, '#1a1a1a', localT);
    }
  };
}

// ─── Normalization for color mapping ──────────────────────────────────────

/**
 * Normalize a value to [0, 1] for color mapping.
 *
 * @param value - The raw value
 * @param min    - Minimum in the normalization range
 * @param max    - Maximum in the normalization range
 * @param scale  - Scale type: 'linear', 'log', or 'percentile'
 * @param breakpoints - Optional percentile breakpoints for 'percentile' scale
 */
export function normalizeValue(
  value: number,
  min: number,
  max: number,
  scale: ColorScale,
  breakpoints?: number[],
): number {
  if (max <= min) return 0;

  // Handle zero or negative values for log scale
  if (scale === 'log') {
    const logMin = Math.log10(Math.max(min, 0.01));
    const logMax = Math.log10(Math.max(max, 0.01));
    if (logMax <= logMin) return 0;
    const logVal = Math.log10(Math.max(value, 0.01));
    return (logVal - logMin) / (logMax - logMin);
  }

  if (scale === 'percentile' && breakpoints && breakpoints.length > 0) {
    const pct = breakpoints.findIndex((bp) => value <= bp);
    const index = pct === -1 ? breakpoints.length : pct;
    return index / (breakpoints.length - 1);
  }

  // Linear
  return (value - min) / (max - min);
}

/**
 * Compute percentile rank of a value within a dataset.
 */
export function percentileRank(values: number[], target: number): number {
  const nonNull = values.filter((v) => v !== null && v !== undefined);
  if (nonNull.length === 0) return 0;

  let count = 0;
  for (const v of nonNull) {
    if (v < target) count++;
  }
  return count / nonNull.length;
}

/**
 * Generate percentile breakpoints from a set of values.
 * Returns an array of values at evenly-spaced percentiles.
 */
export function percentileBreakpoints(values: number[], numPoints: number = 10): number[] {
  const sorted = [...values].filter((v) => v > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return [];

  const result: number[] = [];
  for (let i = 0; i <= numPoints; i++) {
    const idx = (i / numPoints) * (sorted.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    const frac = idx - lo;
    result.push(sorted[lo] + (sorted[hi] - sorted[lo]) * frac);
  }
  return result;
}

// ─── Row and column min/max ───────────────────────────────────────────────

/**
 * Compute min/max values for a row (for row-relative color normalization).
 */
export function rowMinMax(row: { cells: Array<{ value: number; hasData: boolean } | null> }): [number, number] {
  let min = Infinity;
  let max = -Infinity;

  for (const cell of row.cells) {
    if (cell && cell.hasData && cell.value > 0) {
      if (cell.value < min) min = cell.value;
      if (cell.value > max) max = cell.value;
    }
  }

  if (min === Infinity) min = 0;
  if (max === -Infinity) max = 0;

  return [min, max];
}

// ─── Text color (for cell label readability) ──────────────────────────────

/**
 * Determine if white or black text is more readable on a given background.
 * Uses luminance contrast ratio (WCAG simplified).
 */
export function getTextColor(bgColor: string): string {
  const match = bgColor.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  if (!match) return '#ffffff';

  const r = parseInt(match[1], 10);
  const g = parseInt(match[2], 10);
  const b = parseInt(match[3], 10);

  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  return luminance > 0.55 ? '#0a0a0a' : '#f0f0f0';
}

// ─── Color legend data ────────────────────────────────────────────────────

/**
 * Build the color legend gradient stops.
 *
 * @param min       Minimum value
 * @param max       Maximum value
 * @param scale     Scale type
 * @param colorFn   Color function (maps 0..1 → color)
 * @param numStops  Number of stops in the legend
 * @returns Array of { value, color, label } for the legend
 */
export function buildColorLegend(
  min: number,
  max: number,
  scale: ColorScale,
  colorFn: ColorFn,
  numStops: number = 8,
): Array<{ value: number; color: string; label: string }> {
  const stops: Array<{ value: number; color: string; label: string }> = [];

  if (max <= min) return stops;

  for (let i = 0; i <= numStops; i++) {
    const t = i / numStops;
    let value: number;

    if (scale === 'log') {
      const logMin = Math.log10(Math.max(min, 0.01));
      const logMax = Math.log10(Math.max(max, 0.01));
      value = Math.pow(10, logMin + (logMax - logMin) * t);
    } else {
      value = min + (max - min) * t;
    }

    const color = colorFn(t);
    const label = formatLegendLabel(value, scale);

    stops.push({ value, color, label });
  }

  return stops;
}

/**
 * Format a legend label based on scale type and magnitude.
 */
function formatLegendLabel(value: number, scale: ColorScale): string {
  if (scale === 'percentile') {
    return `${Math.round(value * 100)}th`;
  }

  if (Math.abs(value) >= 1e6) {
    return `${(value / 1e6).toFixed(1)}M`;
  }
  if (Math.abs(value) >= 1e3) {
    return `${(value / 1e3).toFixed(0)}k`;
  }
  if (Math.abs(value) >= 100) {
    return Math.round(value).toString();
  }
  if (Math.abs(value) >= 10) {
    return value.toFixed(1);
  }
  return value.toFixed(2);
}
