/**
 * App component — root layout for the PGPlanner application.
 *
 * Provides the premium, compact, data-first UI layout described in the spec.
 * Orchestrates data loading, URL-persisted filter state, and renders
 * the Filters, SeasonalityMatrix, and HeatmapLegend components.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AnalyticalMode } from '@/types';
import { DEFAULT_FILTERS } from '@/types';
import { useUrlState } from '@/hooks/useUrlState';
import { Filters } from '@/components/Filters';
import { SeasonalityMatrix } from '@/components/SeasonalityMatrix';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 60, // 1 hour
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  );
}

function AppContent() {
  // ─── URL-persisted filter state ───────────────────────────────────────────

  const [filters, setFilters] = useUrlState(DEFAULT_FILTERS);

  return (
    <div className="h-screen flex flex-col bg-surface-950 text-surface-200 font-sans antialiased">
      {/* Header — premium, minimal */}
      <header className="flex items-center justify-between h-12 px-4 border-b border-border bg-surface-900/50 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-accent-tertiary">
            PGPlanner
          </span>
          <div className="w-px h-4 bg-border" />
          <span className="text-xs text-surface-600">XCAtlas Flight Data Explorer</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-surface-600">
          <AnalysisModeIndicator mode={filters.mode} />
          <div className="w-1 h-1 bg-border rounded-full" />
          <span className="text-xs">12 columns</span>
        </div>
      </header>

      {/* Main layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Filters sidebar */}
        <aside className="w-64 flex-shrink-0 border-r border-border overflow-y-auto bg-surface-950/30">
          <Filters filters={filters} setFilters={setFilters} />
        </aside>

        {/* Main content area */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Seasonality matrix */}
          <div className="flex-1 overflow-auto">
            <SeasonalityMatrix
              filters={filters}
              queryClient={queryClient}
              setFilters={setFilters}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

/** Mode indicator with a small label showing the current analytical mode. */
function AnalysisModeIndicator({ mode }: { mode: AnalyticalMode }) {
  const modeLabels: Record<AnalyticalMode, string> = {
    activity: 'Activity',
    seasonal: 'Seasonal',
    'xc-potential': 'XC Potential',
    consistency: 'Consistency',
  };
  return <span className="text-xs text-surface-600">{modeLabels[mode]}</span>;
}

export default App;
