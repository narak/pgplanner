/**
 * HeatmapLegend component — displays the color scale legend for the matrix.
 *
 * Shows:
 * - A horizontal gradient bar with min/max labels
 * - The current color normalization mode (global / row / column)
 * - The current analytical mode
 *
 * Design: compact horizontal bar below the header, minimal typography.
 */

import { useMemo } from 'react';
import {
  ColorNormalization,
  AnalyticalMode,
  MatrixRow,
} from '@/types';
import { HEATMAP_GRADIENT } from '@/utils/color';

interface HeatmapLegendProps {
  rows: MatrixRow[];
  mode: AnalyticalMode;
  colorNorm: ColorNormalization;
}

/** Mode display labels. */
const MODE_LABELS: Record<AnalyticalMode, string> = {
  activity: 'Flight Activity',
  seasonal: 'Seasonal Strength',
  'xc-potential': 'XC Potential',
  consistency: 'Consistency Score',
};

/** Color normalization labels. */
const NORM_LABELS: Record<ColorNormalization, string> = {
  global: 'Global',
  row: 'Row-Relative',
  column: 'Column-Relative',
};

export function HeatmapLegend({ rows, mode, colorNorm }: HeatmapLegendProps) {
  // Compute global min/max values for the legend
  const { min, max } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;

    for (const row of rows) {
      for (const cell of row.cells) {
        if (cell && cell.hasData && cell.value > 0) {
          min = Math.min(min, cell.value);
          max = Math.max(max, cell.value);
        }
      }
    }

    return {
      min: min === Infinity ? 0 : min,
      max: max === -Infinity ? 0 : max,
    };
  }, [rows]);

  if (mode === 'consistency') {
    return (
      <p className="legend text-xs text-surface-600">
        Flying-day consistency is unavailable. Scoring requires daily records. The archive provides monthly flight totals.
      </p>
    );
  }

  return (
    <div className="legend flex flex-wrap items-center gap-3 text-xs">
      {/* Mode label */}
      <span className="text-xs font-mono font-medium text-surface-400 uppercase tracking-wider whitespace-nowrap">
        {MODE_LABELS[mode]}
      </span>

      {mode === 'xc-potential' && (
        <span className="text-surface-600">Median (P50) of annual peak distances. Requires 3 years with flights per month.</span>
      )}

      {/* Normalization mode */}
      <span className="text-xs text-surface-600">
        Comparison: {NORM_LABELS[colorNorm]}
      </span>

      {/* Gradient bar */}
      <div className="flex flex-1 min-w-24 max-w-64 items-center gap-1">
        <span className="text-xs font-mono text-surface-600">{colorNorm === 'global' ? formatValue(min, mode) : 'Low'}</span>

        <div className="flex-1 h-4 rounded overflow-hidden">
          <div
            className="h-full w-full flex"
            style={{
              background: HEATMAP_GRADIENT,
            }}
          />
        </div>

        <span className="text-xs font-mono text-surface-600">{colorNorm === 'global' ? formatValue(max, mode) : 'High'}</span>
      </div>

      {/* Legend color boxes for missing/zero distinction */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-surface-850/50 border border-border/30" />
          <span className="text-xs font-mono text-surface-600">No data</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-surface-800" />
          <span className="text-xs font-mono text-surface-600">Zero</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Format a numeric value based on the analytical mode.
 */
function formatValue(value: number, mode: AnalyticalMode): string {
  switch (mode) {
    case 'activity':
      return value >= 1e6
        ? `${(value / 1e6).toFixed(1)}M`
        : value >= 1e3
          ? `${Math.round(value / 1e3)}k`
          : `${Math.round(value)}`;
    case 'seasonal':
      return `${value.toFixed(1)}%`;
    case 'xc-potential':
      return value >= 1e6
        ? `${(value / 1e6).toFixed(1)}M`
        : `${Math.round(value)}`;
    case 'consistency':
      return `${value.toFixed(1)}%`;
    default:
      return `${Math.round(value)}`;
  }
}
