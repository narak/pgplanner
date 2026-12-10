/**
 * DestinationDetail component — slide-out panel showing detailed information
 * for a selected destination.
 *
 * Displays:
 * - Monthly seasonal profile (bar chart)
 * - Year-by-month activity heatmap
 * - Annual activity trends
 * - Historical monthly XC potential
 * - Annual flight distance distributions
 * - Historical coverage and data quality indicators
 * - Original source links to XCAtlas
 *
 * The panel overlays the main content and supports keyboard dismissal (ESC).
 * Users can step through destinations without losing filter context.
 */

import { useEffect, useRef } from 'react';
import {
  Destination,
  MonthlyActivity,
  MonthlyStat,
  AnalyticalMode,
} from '@/types';
import { MONTH_NAMES } from '@/types';

interface DestinationDetailProps {
  destination: Destination | null;
  activity: MonthlyActivity | null;
  mode: AnalyticalMode;
  onClose: () => void;
  onNext?: () => void;
  onPrev?: () => void;
}

export function DestinationDetail({
  destination,
  activity,
  mode,
  onClose,
  onNext,
  onPrev,
}: DestinationDetailProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = Boolean(destination && activity);

  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && onNext) onNext();
      if (e.key === 'ArrowLeft' && onPrev) onPrev();
    };
    document.addEventListener('keydown', handleKeydown);
    return () => {
      document.removeEventListener('keydown', handleKeydown);
    };
  }, [onNext, onPrev]);

  if (!destination || !activity) return null;
  const months = activity.months;

  // Compute monthly values based on mode
  const monthlyValues = months.map((m, i) => {
    const value = m === null ? null : computeModeValue(m, destination, mode);
    return { month: i, value: value ?? 0, hasData: value !== null };
  });

  const maxValue = Math.max(...monthlyValues.map((v) => v.value), 0);

  // Determine XC potential bar heights
  const xcPotentialValues = months.map((m) =>
    m?.typicalXcKm ?? 0,
  );
  const maxXcPotential = Math.max(...xcPotentialValues, 1);

  return (
    <dialog ref={dialogRef} aria-labelledby="destination-detail-title" className="destination-dialog"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div>
        {/* Header */}
        <div className="detail-header flex flex-wrap items-center justify-between gap-4 border-b border-border">
          <div className="flex items-center gap-3">
            {onPrev && (
              <button
                onClick={onPrev}
                className="px-3 py-2 text-xs font-mono text-surface-500 hover:text-surface-200 hover:bg-surface-950 rounded border border-border transition-colors"
              >
                ← Prev
              </button>
            )}
            <div>
              <h2 id="destination-detail-title" className="text-lg font-medium text-surface-200">{destination.name}</h2>
              <div className="flex items-center gap-2 text-xs text-surface-600">
                <span>{destination.countryCode}</span>
                <span>·</span>
                <span>{destination.continent}</span>
                <span>·</span>
                <span>{destination.lat.toFixed(4)}°, {destination.lon.toFixed(4)}°</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onNext && (
              <button
                onClick={onNext}
                className="px-3 py-2 text-xs font-mono text-surface-500 hover:text-surface-200 hover:bg-surface-950 rounded border border-border transition-colors"
              >
                Next →
              </button>
            )}
            <button
              onClick={onClose}
              className="px-3 py-2 text-xs font-mono text-surface-500 hover:text-surface-200 hover:bg-surface-950 rounded border border-border transition-colors"
            >
              × Close
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="detail-content space-y-8">
          {/* Summary stats */}
          <div className="grid grid-cols-3 gap-2 text-center sm:gap-4">
            <div className="bg-surface-950/30 rounded px-2 py-4 border border-border/30 sm:px-4">
              <div className="text-xs text-surface-600 mb-0.5">Total Flights</div>
              <div className="text-lg font-mono font-medium text-surface-200">
                {destination.totalFlights.toLocaleString()}
              </div>
            </div>
            <div className="bg-surface-950/30 rounded px-2 py-4 border border-border/30 sm:px-4">
              <div className="text-xs text-surface-600 mb-0.5">Coverage</div>
              <div className="text-lg font-mono font-medium text-surface-200">
                {destination.coverageYears} years
              </div>
            </div>
            <div className="bg-surface-950/30 rounded px-2 py-4 border border-border/30 sm:px-4">
              <div className="text-xs text-surface-600 mb-0.5">Data Quality</div>
              <div className="text-lg font-mono font-medium text-data-success">
                {destination.coverageYears >= 5 ? 'High' : destination.coverageYears >= 2 ? 'Medium' : 'Low'}
              </div>
            </div>
          </div>

          {/* Monthly seasonal profile (bar chart) */}
          <div>
            <h3 className="text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-2">
              Monthly Seasonal Profile — {MODE_LABEL[mode]}
            </h3>
            <div className="space-y-2">
              {monthlyValues.map((v) => (
                <div key={v.month} className="flex items-center gap-2">
                  <span className="w-10 text-xs font-mono text-surface-500 text-right">
                    {MONTH_NAMES[v.month]}
                  </span>
                  <div className="flex-1 h-6 bg-surface-950/30 rounded overflow-hidden">
                    {v.hasData && (
                      <div
                        className="h-full rounded transition-all bg-data-primary/50"
                        style={{
                          width: `${maxValue > 0 ? (v.value / maxValue) * 100 : 0}%`,
                        }}
                      />
                    )}
                  </div>
                  <span className="w-16 text-xs font-mono text-surface-400 text-right">
                    {v.hasData ? formatValue(v.value, mode) : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* XC Potential section */}
          <div>
            <h3 className="text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-2">
              XC Potential by Month
            </h3>
            <p className="mb-3 text-xs text-surface-600">Median (P50) of annual peak distances. Requires 3 years with flights per month.</p>
            <div className="space-y-2">
              {months.map((m, i) => {
                const potential = m?.typicalXcKm;
                if (potential == null) {
                  return (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-10 text-xs font-mono text-surface-600 text-right">
                        {MONTH_NAMES[i]}
                      </span>
                      <span className="text-xs text-surface-700">Insufficient data</span>
                    </div>
                  );
                }
                const pct = (potential / maxXcPotential) * 100;

                return (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-10 text-xs font-mono text-surface-500 text-right">
                      {MONTH_NAMES[i]}
                    </span>
                    <div className="flex-1 h-6 bg-surface-950/30 rounded overflow-hidden">
                      <div
                        className="h-full rounded bg-data-secondary/40"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-24 text-xs font-mono text-surface-400 text-right">
                      {Math.round(potential).toLocaleString()} km
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Year-by-year activity (if available) */}
          <div>
            <h3 className="text-xs font-mono font-medium text-surface-600 uppercase tracking-wider mb-2">
              Yearly Activity
            </h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {destination.yearsAvailable.map((year) => {
                const count = destination.yearCounts[String(year)] || 0;
                const maxYearCount = Math.max(
                  ...destination.yearsAvailable.map(
                    (y) => destination.yearCounts[String(y)] || 0,
                  ),
                );
                const pct = maxYearCount > 0 ? (count / maxYearCount) * 100 : 0;

                return (
                  <div key={year} className="flex items-center gap-2">
                    <span className="w-10 text-xs font-mono text-surface-500 text-right">
                      {year}
                    </span>
                    <div className="flex-1 h-4 bg-surface-950/30 rounded overflow-hidden">
                      <div
                        className="h-full rounded bg-data-primary/30"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-16 text-xs font-mono text-surface-400 text-right">
                      {count.toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Data quality and source links */}
          <div className="pt-3 border-t border-border text-xs">
            <div className="flex gap-4 text-surface-600">
              <span>Years: {destination.yearsAvailable.length > 0 ? `${destination.yearRange[0]}–${destination.yearRange[1]}` : 'Unknown'}</span>
              <span>Coverage: {destination.coverageYears} years</span>
              <span>Total flights: {destination.totalFlights.toLocaleString()}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-surface-700">
              {destination.sourceSites && <span>XCAtlas launches</span>}
              {(destination.sourceSites ?? [{ id: destination.id }]).map(({ id }) => (
                <a key={id}
                  href={`https://xcatlas.org/#spot=${encodeURIComponent(id)}`}
                  target="_blank" rel="noopener noreferrer"
                  className="text-data-info hover:text-data-primary transition-colors">
                  {destination.sourceSites ? `Launch ${id} ↗` : 'View on XCAtlas →'}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}

/** Compute the value for a month based on the analytical mode. */
function computeModeValue(
  m: MonthlyStat,
  dest: Destination,
  mode: AnalyticalMode,
): number | null {
  switch (mode) {
    case 'activity':
      return m.count;
    case 'seasonal':
      return (m.count / dest.totalFlights) * 100;
    case 'xc-potential':
      return m.typicalXcKm;
    case 'consistency':
      return null;
    default:
      return m.count;
  }
}

/** Format value for display. */
function formatValue(value: number, mode: AnalyticalMode): string {
  switch (mode) {
    case 'seasonal':
      return `${value.toFixed(1)}%`;
    case 'activity':
      return Math.round(value).toString();
    case 'xc-potential':
      return Math.round(value).toString();
    case 'consistency':
      return `${value.toFixed(1)}%`;
    default:
      return Math.round(value).toString();
  }
}

/** Mode display labels. */
const MODE_LABEL: Record<AnalyticalMode, string> = {
  activity: 'Flight Activity',
  seasonal: 'Seasonal Strength',
  'xc-potential': 'XC Potential',
  consistency: 'Consistency',
};
