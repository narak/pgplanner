import { useId, useMemo, useState } from 'react';
import { CONTINENT_OPTIONS, type Destination, type LocationFilterState } from '@/types';

interface Option {
  id: string;
  name: string;
  hint?: string;
}

interface MultiSelectProps {
  label: string;
  plural: string;
  options: Option[];
  value: string[] | null;
  onChange: (value: string[] | null) => void;
}

const OPTION_LIMIT = 60;
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const continents = CONTINENT_OPTIONS.map(([id, name]) => ({ id, name }));

function MultiSelect({ label, plural, options, value, onChange }: MultiSelectProps) {
  const id = useId();
  const [search, setSearch] = useState('');
  const selected = new Set(value ?? []);
  const query = search.trim().toLowerCase();
  const matching = options.filter(({ name, hint, id }) =>
    `${name} ${hint ?? ''} ${id}`.toLowerCase().includes(query));
  const visible = matching.filter(({ id }, index) => index < OPTION_LIMIT || selected.has(id));
  const summary = selected.size === 0 ? `All ${plural}`
    : selected.size === 1 ? options.find(({ id }) => selected.has(id))?.name ?? '1 selected'
      : `${selected.size} selected`;

  return (
    <div className="filter-field location-filter">
      <span id={`${id}-label`}>{label}</span>
      <details className="multi-picker" onKeyDown={(event) => {
        if (event.key !== 'Escape' || !event.currentTarget.open) return;
        event.stopPropagation();
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }}>
        <summary aria-labelledby={`${id}-label ${id}-summary`}>
          <span id={`${id}-summary`}>{summary}</span>
        </summary>
        <div className="multi-options">
          <input type="search" aria-label={`Find ${label.toLowerCase()} options`}
            placeholder={`Search ${plural}`}
            value={search} onChange={(event) => setSearch(event.target.value)} />
          <div className="multi-list" role="group" aria-labelledby={`${id}-label`}>
            {visible.length === 0 && <p>No matching options</p>}
            {visible.map((option) => (
              <label key={option.id}>
                <input type="checkbox" checked={selected.has(option.id)}
                  onChange={(event) => {
                    const next = new Set(selected);
                    if (event.target.checked) next.add(option.id);
                    else next.delete(option.id);
                    onChange(next.size > 0 ? [...next] : null);
                  }} />
                <span>{option.name}{option.hint && <small>{' '}{option.hint}</small>}</span>
              </label>
            ))}
          </div>
          {matching.length > visible.length && <p className="filter-hint">Search to find more options.</p>}
          {selected.size > 0 && (
            <button type="button" className="filter-text-button" onClick={() => onChange(null)}>
              Clear {plural}
            </button>
          )}
        </div>
      </details>
    </div>
  );
}

interface LocationFiltersProps {
  destinations: Destination[];
  value: LocationFilterState;
  onChange: (update: Partial<LocationFilterState>) => void;
}

export function LocationFilters({ destinations, value, onChange }: LocationFiltersProps) {
  const { countries, sites } = useMemo(() => {
    const countries = Array.from(new Set(destinations.map(({ countryCode }) => countryCode).filter(Boolean)), (code) => ({
      id: code,
      name: /^[a-z]{2}$/i.test(code) ? countryNames.of(code) ?? code : code,
      hint: code,
    })).sort((a, b) => a.name.localeCompare(b.name));
    const namesByCode = new Map(countries.map(({ id, name }) => [id, name]));
    const nameCounts = new Map<string, number>();
    for (const { name, countryCode } of destinations) {
      const key = `${name}|${countryCode}`;
      nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
    }
    const sites = destinations.map(({ id, name, countryCode }) => {
      const country = namesByCode.get(countryCode) ?? countryCode;
      const duplicateName = (nameCounts.get(`${name}|${countryCode}`) ?? 0) > 1;
      return { id, name, hint: duplicateName ? `${country} · #${id}` : country };
    }).sort((a, b) => a.name.localeCompare(b.name) || a.hint.localeCompare(b.hint));
    return { countries, sites };
  }, [destinations]);

  return (
    <>
      <MultiSelect label="Destination" plural="destinations" options={sites}
        value={value.destinationIds ?? null} onChange={(destinationIds) => onChange({ destinationIds })} />
      <MultiSelect label="Country" plural="countries" options={countries}
        value={value.countries} onChange={(countries) => onChange({ countries })} />
      <MultiSelect label="Continent" plural="continents" options={continents}
        value={value.continents} onChange={(continents) => onChange({ continents })} />
    </>
  );
}
