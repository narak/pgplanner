/**
 * Filters component — compact, data-first filter controls.
 *
 * Provides filter widgets for:
 * - Analytical mode switching (activity / seasonal / xc-potential / consistency)
 * - Color normalization (global / row / column)
 * - Color scale (linear / log / percentile)
 * - Continent / country selection
 * - Year range
 * - Minimum thresholds (total flights, avg monthly activity, coverage years)
 * - Month selection / range selection
 * - Search
 * - Visible columns selection
 * - Pinned destinations
 *
 * Design: minimal vertical stack, monospace labels, compact height.
 */

import {
  FilterState,
  AnalyticalMode,
  ColorNormalization,
  ColorScale,
} from '@/types';
import { MONTH_NAMES } from '@/types';

interface FiltersProps {
  filters: FilterState;
  setFilters: (updater: Partial<FilterState> | ((prev: FilterState) => FilterState)) => void;
}

/** Mode configuration: label, description, and value. */
const MODES: Array<{ value: AnalyticalMode; label: string; desc: string }> = [
  { value: 'activity', label: 'Activity', desc: 'Recorded flight counts' },
  { value: 'seasonal', label: 'Seasonal', desc: 'Relative seasonal strength' },
  { value: 'xc-potential', label: 'XC Potential', desc: 'Longest recorded flight (km)' },
  { value: 'consistency', label: 'Consistency', desc: 'Year-over-year stability' },
];

/** Color normalization options. */
const NORM_OPTIONS: Array<{ value: ColorNormalization; label: string }> = [
  { value: 'global', label: 'Global' },
  { value: 'row', label: 'Row-relative' },
  { value: 'column', label: 'Column-relative' },
];

/** Color scale options. */
const SCALE_OPTIONS: Array<{ value: ColorScale; label: string }> = [
  { value: 'linear', label: 'Linear' },
  { value: 'log', label: 'Logarithmic' },
  { value: 'percentile', label: 'Percentile' },
];

export function Filters({ filters, setFilters }: FiltersProps) {
  return (
    <div className="flex flex-col gap-3 p-3 text-xs">
      {/* ─── Analytical mode ───── */}
      <div>
        <label className="block text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-1.5">
          Mode
        </label>
        <div className="flex flex-col gap-1">
          {MODES.map((mode) => (
            <button
              key={mode.value}
              onClick={() => setFilters({ mode: mode.value })}
              className={`
                flex flex-col items-start gap-0.5 px-2 py-1.5 rounded
                text-left transition-all
                ${
                  filters.mode === mode.value
                    ? 'bg-data-primary/15 text-data-primary border border-data-primary/30'
                    : 'text-surface-500 hover:text-surface-300 hover:bg-surface-900/30'
                }
              `}
            >
              <span className="font-medium text-xs">{mode.label}</span>
              <span className="text-xs opacity-60">{mode.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ─── Color normalization ───── */}
      <div>
        <label className="block text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-1.5">
          Color Scale
        </label>
        <div className="flex flex-col gap-1">
          {NORM_OPTIONS.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="colorNorm"
                checked={filters.colorNorm === opt.value}
                onChange={() => setFilters({ colorNorm: opt.value })}
                className="w-3 h-3 text-data-primary focus:ring-data-primary/30"
              />
              <span
                className={
                  filters.colorNorm === opt.value
                    ? 'text-surface-200'
                    : 'text-surface-500'
                }
              >
                {opt.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* ─── Scale type ───── */}
      <div>
        <label className="block text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-1.5">
          Scale Type
        </label>
        <div className="flex gap-1 flex-wrap">
          {SCALE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFilters({ colorScale: opt.value })}
              className={`
                px-2 py-1 rounded text-xs font-mono transition-colors
                ${
                  filters.colorScale === opt.value
                    ? 'bg-surface-800 text-surface-100'
                    : 'text-surface-600 hover:text-surface-300 hover:bg-surface-900/30'
                }
              `}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Search ───── */}
      <div>
        <label className="block text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-1.5">
          Search
        </label>
        <input
          type="text"
          placeholder="Destination or country…"
          value={filters.search}
          onChange={(e) => setFilters({ search: e.target.value })}
          className="w-full px-2 py-1 text-xs bg-surface-900/50 border border-border rounded focus:outline-none focus:border-accent-secondary font-mono text-surface-200 placeholder-surface-600"
        />
      </div>

      {/* ─── Minimum total flights ───── */}
      <div>
        <label className="block text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-1.5">
          Min. Total Flights
        </label>
        <input
          type="number"
          min="0"
          placeholder="Any"
          value={filters.minTotalFlights ?? ''}
          onChange={(e) => {
            const val = e.target.value ? Number(e.target.value) : null;
            setFilters({ minTotalFlights: val });
          }}
          className="w-full px-2 py-1 text-xs bg-surface-900/50 border border-border rounded focus:outline-none focus:border-accent-secondary font-mono text-surface-200 placeholder-surface-600"
        />
      </div>

      {/* ─── Year range ───── */}
      <div>
        <label className="block text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-1.5">
          Year Range
        </label>
        <div className="flex gap-1">
          <input
            type="number"
            min="1990"
            max="2030"
            placeholder="From"
            value={filters.yearRange?.[0] ?? ''}
            onChange={(e) => {
              const from = e.target.value ? Number(e.target.value) : null;
              setFilters({
                yearRange: from !== null ? [from, filters.yearRange?.[1] ?? new Date().getFullYear()] : null,
              });
            }}
            className="flex-1 px-2 py-1 text-xs bg-surface-900/50 border border-border rounded focus:outline-none focus:border-accent-secondary font-mono text-surface-200 placeholder-surface-600"
          />
          <input
            type="number"
            min="1990"
            max="2030"
            placeholder="To"
            value={filters.yearRange?.[1] ?? ''}
            onChange={(e) => {
              const to = e.target.value ? Number(e.target.value) : null;
              setFilters({
                yearRange: to !== null ? [filters.yearRange?.[0] ?? 1990, to] : null,
              });
            }}
            className="flex-1 px-2 py-1 text-xs bg-surface-900/50 border border-border rounded focus:outline-none focus:border-accent-secondary font-mono text-surface-200 placeholder-surface-600"
          />
        </div>
      </div>

      {/* ─── Min coverage years ───── */}
      <div>
        <label className="block text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-1.5">
          Min. Coverage (Years)
        </label>
        <input
          type="number"
          min="0"
          max="50"
          placeholder="Any"
          value={filters.minCoverageYears ?? ''}
          onChange={(e) => {
            const val = e.target.value ? Number(e.target.value) : null;
            setFilters({ minCoverageYears: val });
          }}
          className="w-full px-2 py-1 text-xs bg-surface-900/50 border border-border rounded focus:outline-none focus:border-accent-secondary font-mono text-surface-200 placeholder-surface-600"
        />
      </div>

      {/* ─── Month range ───── */}
      <div>
        <label className="block text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-1.5">
          Month Range
        </label>
        <div className="flex gap-1">
          <input
            type="number"
            min="1"
            max="12"
            placeholder="From"
            value={(filters.monthRange?.[0] ?? -1) + 1 || ''}
            onChange={(e) => {
              const from = e.target.value ? Number(e.target.value) - 1 : null;
              setFilters({
                monthRange: from !== null
                  ? [from, filters.monthRange?.[1] ?? 11]
                  : null,
              });
            }}
            className="flex-1 px-2 py-1 text-xs bg-surface-900/50 border border-border rounded focus:outline-none focus:border-accent-secondary font-mono text-surface-200 placeholder-surface-600"
          />
          <input
            type="number"
            min="1"
            max="12"
            placeholder="To"
            value={(filters.monthRange?.[1] ?? -1) + 1 || ''}
            onChange={(e) => {
              const to = e.target.value ? Number(e.target.value) - 1 : null;
              setFilters({
                monthRange: to !== null
                  ? [filters.monthRange?.[0] ?? 0, to]
                  : null,
              });
            }}
            className="flex-1 px-2 py-1 text-xs bg-surface-900/50 border border-border rounded focus:outline-none focus:border-accent-secondary font-mono text-surface-200 placeholder-surface-600"
          />
        </div>
      </div>

      {/* ─── Visible months ───── */}
      <div>
        <label className="block text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-1.5">
          Visible Months
        </label>
        <div className="flex flex-wrap gap-0.5">
          {Array.from({ length: 12 }, (_, i) => (
            <button
              key={i}
              onClick={() => {
                const isVisible = filters.visibleMonths.includes(i);
                if (isVisible) {
                  setFilters({
                    visibleMonths: filters.visibleMonths.filter((m) => m !== i),
                  });
                } else {
                  setFilters({
                    visibleMonths: [...filters.visibleMonths, i].sort((a, b) => a - b),
                  });
                }
              }}
              className={`
                w-6 h-6 rounded text-xs font-mono
                ${
                  filters.visibleMonths.includes(i)
                    ? 'bg-accent-tertiary text-surface-950'
                    : 'bg-surface-900/50 text-surface-700 hover:text-surface-400'
                }
              `}
            >
              {MONTH_NAMES[i]}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Active filters summary ───── */}
      <div className="mt-auto pt-2 border-t border-border">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-mono text-surface-600">
            {filters.pinned.length > 0
              ? `${filters.pinned.length} pinned`
              : 'No pinned destinations'}
          </span>
          <button
            onClick={() => setFilters((prev) => ({ ...prev, sortBy: [] }))}
            className="text-xs font-mono text-surface-600 hover:text-surface-300 text-left"
          >
            Clear sorting
          </button>
        </div>
      </div>
    </div>
  );
}
