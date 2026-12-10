import { useQuery } from '@tanstack/react-query';
import { loadDestinations } from '@/utils/matrix';
import { MONTH_NAMES, type Destination, type FilterState } from '@/types';
import { LocationFilters } from './LocationFilters';

interface FiltersProps {
  filters: FilterState;
  setFilters: (updater: Partial<FilterState> | ((prev: FilterState) => FilterState)) => void;
}

const EMPTY_DESTINATIONS: Destination[] = [];

export function Filters({ filters, setFilters }: FiltersProps) {
  const { data: destinations = EMPTY_DESTINATIONS } = useQuery({
    queryKey: ['destinations'],
    queryFn: loadDestinations,
  });
  const coverageCount = [filters.yearRange, filters.monthRange, filters.minTotalFlights, filters.minCoverageYears]
    .filter((value) => value !== null).length;

  return (
    <div className="filter-panel">
      <div className="filter-essentials">
        <LocationFilters destinations={destinations} value={filters} onChange={setFilters} />
        {filters.search && (
          <button type="button" className="filter-text-button" onClick={() => setFilters({ search: '' })}>
            Clear saved search “{filters.search}”
          </button>
        )}

        <div className="filter-field">
          <label htmlFor="matrix-metric">Matrix metric</label>
          <select id="matrix-metric" value={filters.mode}
            onChange={(event) => setFilters({ mode: event.target.value as FilterState['mode'] })}>
            <option value="activity">Recorded flight activity</option>
            <option value="seasonal">Relative seasonal strength</option>
            <option value="xc-potential">XC potential</option>
            <option value="consistency" disabled>Consistency · unavailable</option>
          </select>
        </div>
      </div>

      <details className="filter-section">
        <summary><span>Season &amp; coverage</span>{coverageCount > 0 && <small>{coverageCount} active</small>}</summary>
        <div className="filter-section-content">
          <fieldset className="filter-field">
            <legend>Active months</legend>
            <div className="filter-pair">
              <label>From
                <select aria-label="First active month" value={filters.monthRange?.[0] ?? ''}
                  onChange={(event) => setFilters({
                    monthRange: event.target.value === '' ? null : [Number(event.target.value), filters.monthRange?.[1] ?? 11],
                  })}>
                  <option value="">Any</option>
                  {MONTH_NAMES.map((name, index) => <option key={name} value={index}>{name}</option>)}
                </select>
              </label>
              <label>To
                <select aria-label="Last active month" value={filters.monthRange?.[1] ?? ''}
                  onChange={(event) => setFilters({
                    monthRange: event.target.value === '' ? null : [filters.monthRange?.[0] ?? 0, Number(event.target.value)],
                  })}>
                  <option value="">Any</option>
                  {MONTH_NAMES.map((name, index) => <option key={name} value={index}>{name}</option>)}
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className="filter-field">
            <legend>Years on record</legend>
            <p className="filter-hint">Matches sites with records in this range. Metrics use all years.</p>
            <div className="filter-pair">
              <label>From
                <input aria-label="First year on record" type="number" min="1990" max="2030" placeholder="Any"
                  value={filters.yearRange?.[0] ?? ''}
                  onChange={(event) => setFilters({
                    yearRange: event.target.value === '' ? null
                      : [Number(event.target.value), filters.yearRange?.[1] ?? new Date().getFullYear()],
                  })} />
              </label>
              <label>To
                <input aria-label="Last year on record" type="number" min="1990" max="2030" placeholder="Any"
                  value={filters.yearRange?.[1] ?? ''}
                  onChange={(event) => setFilters({
                    yearRange: event.target.value === '' ? null : [filters.yearRange?.[0] ?? 1990, Number(event.target.value)],
                  })} />
              </label>
            </div>
          </fieldset>

          <div className="filter-pair">
            <label>Minimum flights
              <input type="number" min="0" placeholder="Any" value={filters.minTotalFlights ?? ''}
                onChange={(event) => setFilters({ minTotalFlights: event.target.value === '' ? null : Number(event.target.value) })} />
            </label>
            <label>Minimum years
              <input type="number" min="0" max="50" placeholder="Any" value={filters.minCoverageYears ?? ''}
                onChange={(event) => setFilters({ minCoverageYears: event.target.value === '' ? null : Number(event.target.value) })} />
            </label>
          </div>
        </div>
      </details>

      <details className="filter-section">
        <summary><span>Matrix display</span>
          {filters.visibleMonths.length !== MONTH_NAMES.length && <small>{filters.visibleMonths.length} months shown</small>}
        </summary>
        <div className="filter-section-content">
          <label className="filter-field" htmlFor="heatmap-comparison">Compare heatmap colors
            <select id="heatmap-comparison" value={filters.colorNorm}
              onChange={(event) => setFilters({ colorNorm: event.target.value as FilterState['colorNorm'] })}>
              <option value="global">Across all destinations</option>
              <option value="row">Within each destination</option>
              <option value="column">Within each month</option>
            </select>
          </label>
          <fieldset className="filter-field">
            <legend>Visible months</legend>
            <div className="filter-months">
              {MONTH_NAMES.map((name, index) => (
                <button type="button" key={name} aria-pressed={filters.visibleMonths.includes(index)}
                  onClick={() => setFilters((prev) => ({
                    ...prev,
                    visibleMonths: prev.visibleMonths.includes(index)
                      ? prev.visibleMonths.filter((month) => month !== index)
                      : [...prev.visibleMonths, index].sort((a, b) => a - b),
                  }))}>{name}</button>
              ))}
            </div>
          </fieldset>
          {filters.sortBy.length > 0 && (
            <button type="button" className="filter-text-button" onClick={() => setFilters({ sortBy: [] })}>
              Clear sorting
            </button>
          )}
          {filters.pinned.length > 0 && <p className="filter-hint">{filters.pinned.length} pinned</p>}
        </div>
      </details>
    </div>
  );
}
