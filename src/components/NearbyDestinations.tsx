import { useMemo, useState, type FormEvent } from 'react';
import { useQueries } from '@tanstack/react-query';
import { MONTH_NAMES, type Destination, type LocationFilterState } from '@/types';
import { averageMonthlyXc, loadDestinations, loadMonthlyActivity, matchesLocationFilters } from '@/utils/matrix';
import { distanceKm, lookupOrigins, validCoordinates, type Origin } from '@/utils/nearby';
import { LocationFilters } from './LocationFilters';
import { DestinationDetail } from './DestinationDetail';

const PAGE_SIZE = 30;
const EMPTY_DESTINATIONS: Destination[] = [];
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

type Sort = 'distance' | 'flights' | 'xc';

export function NearbyDestinations() {
  const [input, setInput] = useState('');
  const [country, setCountry] = useState('IN');
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [choices, setChoices] = useState<Origin[]>([]);
  const [choiceIndex, setChoiceIndex] = useState(0);
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [radius, setRadius] = useState('250');
  const [locationFilters, setLocationFilters] = useState<LocationFilterState>({
    destinationIds: null, countries: null, continents: null,
  });
  const [month, setMonth] = useState('');
  const [minimum, setMinimum] = useState('');
  const [sort, setSort] = useState<Sort>('distance');
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [destinationsQuery, activityQuery] = useQueries({
    queries: [
      { queryKey: ['destinations'], queryFn: loadDestinations },
      { queryKey: ['monthlyActivity'], queryFn: loadMonthlyActivity },
    ],
  });
  const destinations = destinationsQuery.data;
  const activity = activityQuery.data;
  const results = useMemo(() => {
    if (!origin || !destinations || !activity) return [];
    const rows = destinations.flatMap((destination) => {
      if (!matchesLocationFilters(destination, locationFilters)) return [];
      const launches = (destination.sourceSites ?? [destination]).filter(validCoordinates);
      if (launches.length === 0) return [];
      const distance = Math.min(...launches.map((launch) => distanceKm(origin, launch)));
      if (radius !== '' && distance > Number(radius)) return [];
      const months = activity[destination.id]?.months ?? [];
      const stat = month === '' ? null : months[Number(month)];
      const flights = month === '' ? destination.totalFlights : stat?.count ?? null;
      const xc = month === '' ? averageMonthlyXc(months) : stat?.typicalXcKm ?? null;
      if (Number(minimum) > 0 && (flights === null || flights < Number(minimum))) return [];
      return [{ destination, distance, flights, xc }];
    });
    return rows.sort((a, b) => {
      if (sort !== 'distance') {
        const difference = (b[sort] ?? -1) - (a[sort] ?? -1);
        if (difference) return difference;
      }
      return a.distance - b.distance || a.destination.name.localeCompare(b.destination.name);
    });
  }, [origin, destinations, activity, radius, locationFilters, month, minimum, sort]);

  function rankFrom(place: Origin) {
    setOrigin(place);
    setChoices([]);
    setPage(0);
  }

  async function findOrigin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLookingUp(true);
    setLookupError('');
    setChoices([]);
    try {
      const places = await lookupOrigins(input.trim(), country);
      if (input.includes(',')) {
        rankFrom(places[0]);
      } else {
        setChoiceIndex(0);
        setChoices(places);
      }
    } catch (error) {
      setLookupError(error instanceof TypeError || error instanceof DOMException
        ? 'Postal lookup is unavailable. Try again or enter coordinates.'
        : error instanceof Error ? error.message : 'Location lookup failed.');
    } finally {
      setLookingUp(false);
    }
  }

  const pageCount = Math.ceil(results.length / PAGE_SIZE);
  const selectedIndex = results.findIndex(({ destination }) => destination.id === selectedId);
  const selected = results[selectedIndex]?.destination;
  const dataError = destinationsQuery.isError || activityQuery.isError;
  const loading = destinationsQuery.isPending || activityQuery.isPending;

  return (
    <section className="nearby-workspace" aria-labelledby="nearby-title">
      <header>
        <h1 id="nearby-title">Find nearby flying sites</h1>
        <p>Compare launches by distance and historical flight records.</p>
      </header>

      <form className="nearby-location" onSubmit={findOrigin}>
        <label>Coordinates or postal code
          <input required value={input} placeholder="37.7749, -122.4194 or 110001" disabled={lookingUp}
            onChange={(event) => { setInput(event.target.value); setChoices([]); setLookupError(''); }} />
        </label>
        {!input.includes(',') && (
          <label>Postal country code
            <input required pattern="[A-Za-z]{2}" maxLength={2} value={country} disabled={lookingUp}
              onChange={(event) => { setCountry(event.target.value.toUpperCase()); setChoices([]); setLookupError(''); }} />
          </label>
        )}
        <button className="nearby-primary" disabled={lookingUp}>
          {lookingUp ? 'Looking up…' : 'Find sites'}
        </button>
      </form>
      {lookupError && <p role="alert" className="text-data-danger">{lookupError}</p>}
      {choices.length > 0 && (
        <div className="nearby-location">
          <label><span id="postal-choice-label">Confirm postal location</span>
            <select aria-labelledby="postal-choice-label" value={choiceIndex} onChange={(event) => setChoiceIndex(Number(event.target.value))}>
              {choices.map((place, index) => (
                <option key={index} value={index}>{place.label} ({place.lat.toFixed(3)}, {place.lon.toFixed(3)})</option>
              ))}
            </select>
          </label>
          <button className="nearby-primary" onClick={() => rankFrom(choices[choiceIndex])}>Use this location</button>
          <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">Postal data by GeoNames</a>
        </div>
      )}

      {origin && (
        <section className="nearby-results" aria-labelledby="nearby-results-title">
          <div className="nearby-results-heading">
            <div>
              <h2 id="nearby-results-title">Sites near {origin.label}</h2>
              <p>Straight-line distance to the nearest launch · All-time flight records</p>
            </div>
            {!loading && !dataError && <p role="status">{results.length.toLocaleString()} sites</p>}
          </div>
          <div className="nearby-geography">
            <LocationFilters destinations={destinations ?? EMPTY_DESTINATIONS} value={locationFilters}
              onChange={(update) => {
                setLocationFilters((previous) => ({ ...previous, ...update }));
                setPage(0);
              }} />
          </div>
          <div className="nearby-options">
            <label>Radius (km)
              <input type="number" min="0" value={radius} placeholder="Any distance" onChange={(event) => {
                if (event.target.validity.rangeUnderflow) return;
                setRadius(event.target.value); setPage(0);
              }} />
            </label>
            <label><span id="nearby-month-label">Month</span>
              <select aria-labelledby="nearby-month-label" value={month} onChange={(event) => { setMonth(event.target.value); setPage(0); }}>
                <option value="">All months</option>
                {MONTH_NAMES.map((name, index) => <option key={name} value={index}>{name}</option>)}
              </select>
            </label>
            <label>Minimum flights
              <input type="number" min="0" step="1" value={minimum} placeholder="Any" onChange={(event) => {
                if (event.target.validity.rangeUnderflow || event.target.validity.stepMismatch) return;
                setMinimum(event.target.value); setPage(0);
              }} />
            </label>
            <label><span id="nearby-sort-label">Rank by</span>
              <select aria-labelledby="nearby-sort-label" value={sort} onChange={(event) => { setSort(event.target.value as Sort); setPage(0); }}>
                <option value="distance">Nearest first</option>
                <option value="flights">Most recorded flights</option>
                <option value="xc">Highest XC potential</option>
              </select>
            </label>
          </div>

          {dataError ? <p role="alert">Could not load flight records. Reload the page to try again.</p>
            : loading ? <p role="status">Loading flight records…</p>
              : results.length === 0 ? <p>No sites match. Try a larger radius or a lower minimum flight count.</p>
                : <>
                  <div className="nearby-table-scroll" tabIndex={0} role="region" aria-label="Ranked flying sites">
                    <table className="nearby-table" aria-label="Ranked flying sites">
                      <thead>
                        <tr><th scope="col">Rank</th><th scope="col">Destination</th>
                          <th scope="col">Distance (km)</th><th scope="col">Recorded flights</th>
                          <th scope="col">XC potential (km)</th><th scope="col">Years on record</th></tr>
                      </thead>
                      <tbody>
                        {results.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(({ destination, distance, flights, xc }, index) => (
                          <tr key={destination.id}>
                            <td>{page * PAGE_SIZE + index + 1}</td>
                            <th scope="row">
                              <button onClick={() => setSelectedId(destination.id)}>{destination.name}</button>
                              <span>{/^[A-Z]{2}$/.test(destination.countryCode)
                                ? countryNames.of(destination.countryCode) : destination.countryCode}</span>
                            </th>
                            <td>{number.format(distance)}</td>
                            <td>{flights === null ? '—' : number.format(flights)}</td>
                            <td>{xc === null ? '—' : number.format(xc)}</td>
                            <td>{destination.coverageYears}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="nearby-note">XC potential is the median (P50) of annual peak distances, with at least three years with flights per month. All months averages the available monthly scores. — indicates insufficient data.</p>
                  {pageCount > 1 && (
                    <nav className="nearby-pagination" aria-label="Result pages">
                      <button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
                      <span>Page {page + 1} of {pageCount}</span>
                      <button disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>Next</button>
                    </nav>
                  )}
                </>}
        </section>
      )}

      {selected && (
        <DestinationDetail
          destination={selected}
          activity={activity?.[selected.id] ?? { id: selected.id, months: Array(12).fill(null) }}
          mode="activity"
          onClose={() => setSelectedId(null)}
          onPrev={selectedIndex > 0 ? () => setSelectedId(results[selectedIndex - 1].destination.id) : undefined}
          onNext={selectedIndex + 1 < results.length ? () => setSelectedId(results[selectedIndex + 1].destination.id) : undefined}
        />
      )}
    </section>
  );
}
