/** Heatmap palette and contrast helpers. */

/**
 * Forma sequential ramp: mineral graphite through bronze to amber.
 * Used by the main color function.
 */
const BASE_STOPS = [
  '#252e30', '#50483b', '#85693f', '#bb8e50', '#efb764',
];

export const HEATMAP_GRADIENT = `linear-gradient(to right, ${BASE_STOPS.join(', ')})`;

/** Linear interpolation between hex colors in an array. */
function lerpColor(stops: string[], t: number): string {
  const idx = t * (stops.length - 1);
  const i = Math.min(Math.floor(idx), stops.length - 2);
  const frac = idx - i;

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
    return lerpColor(BASE_STOPS, clamped);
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

  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return luminance > 0.179 ? '#000' : '#fff';
}
