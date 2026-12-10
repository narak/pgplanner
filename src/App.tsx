/**
 * App component — root layout for the PGPlanner application.
 *
 * Provides the premium, compact, data-first UI layout described in the spec.
 * Orchestrates data loading, URL-persisted filter state, and renders
 * the Filters, SeasonalityMatrix, and HeatmapLegend components.
 */

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DEFAULT_FILTERS } from '@/types';
import { useUrlState } from '@/hooks/useUrlState';
import { Filters } from '@/components/Filters';
import { NearbyDestinations } from '@/components/NearbyDestinations';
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
  const [filters, setFilters] = useUrlState(DEFAULT_FILTERS);
  const [view, setView] = useState<'matrix' | 'nearby'>('matrix');
  const [hasOpenedNearby, setHasOpenedNearby] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  return (
    <div className="app-shell">
      <header className="app-header">
        <span className="brand">PGPlanner</span>
        <nav className="view-nav" aria-label="Explorer views">
          <button aria-pressed={view === 'matrix'} onClick={() => setView('matrix')}>Seasonality</button>
          <button aria-pressed={view === 'nearby'} onClick={() => {
            setHasOpenedNearby(true);
            setView('nearby');
          }}>Nearby sites</button>
        </nav>
      </header>

      <div className="matrix-workspace" hidden={view !== 'matrix'}>
        <header className="workspace-heading">
          <div><h1>Seasonality matrix</h1><p>All-time flight records</p></div>
        </header>
        <div className="matrix-layout">
          <aside aria-labelledby="filter-toggle" className="filters-rail" data-collapsed={!showFilters}>
            <button id="filter-toggle" className="filter-toggle" type="button"
              aria-expanded={showFilters} aria-controls="filter-controls"
              onClick={() => setShowFilters((open) => !open)}>
              Filters
              <span aria-hidden="true" />
            </button>
            <div id="filter-controls" hidden={!showFilters}>
              <Filters filters={filters} setFilters={setFilters} />
            </div>
          </aside>
          <main className="matrix-main">
            {view === 'matrix' && (
              <SeasonalityMatrix filters={filters} queryClient={queryClient} setFilters={setFilters} />
            )}
          </main>
        </div>
      </div>

      {hasOpenedNearby && (
        <main className="nearby-view" hidden={view !== 'nearby'}>
          <NearbyDestinations />
        </main>
      )}
    </div>
  );
}

export default App;
