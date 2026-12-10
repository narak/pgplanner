/**
 * Matrix data transformation utilities.
 *
 * These functions transform preprocessed XCAtlas data into the matrix
 * representation needed by the SeasonalityMatrix component, supporting
 * the four analytical modes from the spec.
 */

import type {
  Destination,
  LocationFilterState,
  MonthlyStat,
  MatrixCell,
  MatrixRow,
  MatrixColumn,
  AnalyticalMode,
  MonthlyActivityData,
} from '@/types';
import { MONTH_NAMES } from '@/types';

// ─── Continent mapping

/** Map of ISO country codes to continent codes. Comprehensive enough for XCAtlas data. */
const COUNTRY_TO_CONTINENT: Record<string, string> = {
  // Europe
  AT: 'EU', BE: 'EU', BG: 'EU', CH: 'EU', CZ: 'EU', DE: 'EU', DK: 'EU',
  EE: 'EU', ES: 'EU', FI: 'EU', FR: 'EU', GB: 'EU', GR: 'EU', HR: 'EU',
  HU: 'EU', IE: 'EU', IS: 'EU', IT: 'EU', LT: 'EU', LU: 'EU', LV: 'EU',
  MT: 'EU', NL: 'EU', NO: 'EU', PL: 'EU', PT: 'EU', RO: 'EU', SE: 'EU',
  SI: 'EU', SK: 'EU', TR: 'EU', UK: 'EU',
  // North America
  CA: 'NA', US: 'NA', MX: 'NA',
  // South America
  AR: 'SA', BO: 'SA', BR: 'SA', CL: 'SA', CO: 'SA', EC: 'SA',
  GF: 'SA', GY: 'SA', PE: 'SA', PY: 'SA', SR: 'SA', UY: 'SA', VE: 'SA',
  // Africa
  AO: 'AF', BF: 'AF', BI: 'AF', BJ: 'AF', BW: 'AF', CM: 'AF', CV: 'AF',
  CF: 'AF', CG: 'AF', CI: 'AF', DJ: 'AF', DZ: 'AF', EG: 'AF',
  ET: 'AF', FP: 'AF', GA: 'AF', GH: 'AF', GM: 'AF', GN: 'AF', GQ: 'AF',
  KE: 'AF', LR: 'AF', LS: 'AF', MA: 'AF', MG: 'AF', ML: 'AF', MR: 'AF',
  MU: 'AF', MW: 'AF', MZ: 'AF', NE: 'AF', NG: 'AF', RW: 'AF',
  SN: 'AF', SO: 'AF', SS: 'AF', TD: 'AF', TG: 'AF', TN: 'AF', TZ: 'AF',
  UG: 'AF', ZA: 'AF', ZM: 'AF', ZW: 'AF',
  // Asia
  AF: 'AS', BH: 'AS', BN: 'AS', KH: 'AS', CN: 'AS', CY: 'AS', GE: 'AS',
  HK: 'AS', IN: 'AS', ID: 'AS', IQ: 'AS', IL: 'AS', JP: 'AS', JO: 'AS',
  KR: 'AS', KW: 'AS', KG: 'AS', LA: 'AS', LB: 'AS', LK: 'AS', MY: 'AS',
  MN: 'AS', MV: 'AS', NP: 'AS', OM: 'AS', PK: 'AS', PH: 'AS', PS: 'AS',
  QA: 'AS', SA: 'AS', SG: 'AS', SY: 'AS', TJ: 'AS', TH: 'AS', TL: 'AS',
  TM: 'AS', TW: 'AS', UA: 'AS', UZ: 'AS', VN: 'AS', YE: 'AS',
  // Oceania
  AU: 'OC', FJ: 'OC', NC: 'OC', NZ: 'OC', PG: 'OC', SB: 'OC', VU: 'OC',
  // Antarctic
  AQ: 'AN',
};

/** Map a country code to a continent code. Defaults to 'XX' (unknown). */
export function countryToContinent(countryCode: string): string {
  return COUNTRY_TO_CONTINENT[countryCode.toUpperCase()] ?? 'XX';
}

// ─── Data loading helpers ─────────────────────────────────────────────────

function datasetUrl(filename: string): string {
  const base = import.meta.env.BASE_URL;
  return `${base.endsWith('/') ? base : `${base}/`}${filename}`;
}

/**
 * Load processed destinations data from the public/data directory.
 */
export async function loadDestinations(): Promise<Destination[]> {
  const response = await fetch(datasetUrl('destinations.json'));
  if (!response.ok) throw new Error(`Failed to load destinations: ${response.status}`);
  const raw = await response.json() as Destination[];
  return raw.map((d) => ({
    ...d,
    id: String(d.id),
    yearRange: [d.yearRange[0], d.yearRange[1]],
    yearsAvailable: d.yearsAvailable ?? [],
  }));
}

/**
 * Load processed monthly activity data from the public/data directory.
 */
export async function loadMonthlyActivity(): Promise<MonthlyActivityData> {
  const response = await fetch(datasetUrl('monthly-activity.json'));
  if (!response.ok) {
    throw new Error(`Failed to load monthly activity: ${response.status}`);
  }
  const raw: Record<string, Array<[count: number, longestKm: number, typicalXcKm?: number | null, retiredFlightCountScore?: number | null] | null>> = await response.json();
  const data: MonthlyActivityData = {};
  for (const [id, months] of Object.entries(raw)) {
    if (!Array.isArray(months) || months.length !== 12) {
      throw new Error(`Expected 12 months for site ${id}`);
    }
    data[id] = {
      id,
      months: months.map((month) => month === null ? null : {
        count: month[0],
        longestKm: month[1],
        // Older snapshots used the third slot for a trimmed average.
        typicalXcKm: month.length >= 4 ? month[2] ?? null : null,
      }),
    };
  }
  return data;
}

/** Each calendar month with a score contributes equally. */
export function averageMonthlyXc(months: Array<MonthlyStat | null>): number | null {
  const scores = months.flatMap((month) => month?.typicalXcKm ?? []);
  return scores.length > 0 ? scores.reduce((sum, km) => sum + km, 0) / scores.length : null;
}

// ─── Data transformation ──────────────────────────────────────────────────

/**
 * Build the matrix rows for the current analytical mode.
 *
 * Each mode transforms the raw monthly data differently:
 * - 'activity': raw counts
 * - 'seasonal': count as percentage of yearly total (0-100)
 * - 'xc-potential': median of annual month peaks (km)
 * - 'consistency': unavailable until the source provides flying-day data
 */
export function buildMatrixRows(
  destinations: Destination[],
  activity: MonthlyActivityData,
  mode: AnalyticalMode,
): MatrixRow[] {
  return destinations.map((dest) => {
    const monthly = activity[dest.id];
    if (!monthly) {
      // No monthly data — return empty cells
      return {
        destinationId: dest.id,
        name: dest.name,
        countryCode: dest.countryCode,
        continent: dest.continent,
        lat: dest.lat,
        lon: dest.lon,
        totalFlights: dest.totalFlights,
        yearRange: dest.yearRange,
        coverageYears: dest.coverageYears,
        cells: Array.from({ length: 12 }, (_, i) => ({
          destinationId: dest.id,
          monthIndex: i,
          value: 0,
          hasData: false,
        })),
        rowTotal: 0,
      };
    }

    const cells: Array<MatrixCell | null> = monthly.months.map((m, i) => {
      if (m === null) return null;
      return computeCell(dest, m, mode, i);
    });

    const rowTotal = mode === 'xc-potential'
      ? averageMonthlyXc(monthly.months) ?? 0
      : cells.reduce((sum, cell) => sum + (cell ? cell.value : 0), 0);

    return {
      destinationId: dest.id,
      name: dest.name,
      countryCode: dest.countryCode,
      continent: dest.continent,
      lat: dest.lat,
      lon: dest.lon,
      totalFlights: dest.totalFlights,
      yearRange: dest.yearRange,
      coverageYears: dest.coverageYears,
      cells,
      rowTotal,
    };
  });
}

/**
 * Compute a single cell value based on the analytical mode.
 */
function computeCell(
  dest: Destination,
  monthStat: MonthlyStat,
  mode: AnalyticalMode,
  monthIndex: number,
): MatrixCell {
  switch (mode) {
    case 'activity':
      return {
        destinationId: dest.id,
        monthIndex,
        value: monthStat.count,
        hasData: true,
      };

    case 'seasonal': {
      // Seasonal strength: count as percentage of yearly total
      const yearlyTotal = dest.totalFlights;
      const percentage = yearlyTotal > 0 ? (monthStat.count / yearlyTotal) * 100 : 0;
      return {
        destinationId: dest.id,
        monthIndex,
        value: percentage,
        hasData: true,
      };
    }

    case 'xc-potential': {
      return {
        destinationId: dest.id,
        monthIndex,
        value: monthStat.typicalXcKm ?? 0,
        hasData: monthStat.typicalXcKm !== null,
      };
    }

    case 'consistency': {
      return {
        destinationId: dest.id,
        monthIndex,
        value: 0,
        hasData: false,
      };
    }

    default:
      return {
        destinationId: dest.id,
        monthIndex,
        value: monthStat.count,
        hasData: true,
      };
  }
}

// ─── Matrix columns ───────────────────────────────────────────────────────

/**
 * Build column definitions for the matrix, including totals and ranges.
 */
export function buildMatrixColumns(rows: MatrixRow[]): MatrixColumn[] {
  const columns: MatrixColumn[] = [];

  for (let i = 0; i < 12; i++) {
    let columnTotal = 0;
    let min = Infinity;
    let max = -Infinity;

    for (const row of rows) {
      const cell = row.cells[i];
      if (cell !== null) {
        columnTotal += cell.value;
        if (cell.value < min) min = cell.value;
        if (cell.value > max) max = cell.value;
      }
    }

    columns.push({
      monthIndex: i,
      label: MONTH_NAMES[i],
      columnTotal,
      min: min === Infinity ? 0 : min,
      max: max === -Infinity ? 0 : max,
    });
  }

  return columns;
}

// ─── Filtering ────────────────────────────────────────────────────────────

export function matchesLocationFilters(destination: Destination, filters: LocationFilterState): boolean {
  const { destinationIds, countries, continents } = filters;
  return (!destinationIds?.length || destinationIds.includes(destination.id))
    && (!countries?.length || countries.includes(destination.countryCode))
    && (!continents?.length || continents.includes(destination.continent));
}

/**
 * Apply filters to the destination list.
 */
export function applyFilters(
  destinations: Destination[],
  activity: MonthlyActivityData,
  filters: LocationFilterState & {
    search: string;
    yearRange: [number, number] | null;
    minTotalFlights: number | null;
    minAvgMonthlyActivity: number | null;
    minCoverageYears: number | null;
    minXcPotential: number | null;
    minConsistency: number | null;
    selectedMonth: number | null;
    monthRange: [number, number] | null;
  },
): Destination[] {
  return destinations.filter((dest) => {
    // Search filter
    if (filters.search) {
      const query = filters.search.toLowerCase();
      if (!dest.name.toLowerCase().includes(query) && !dest.countryCode.toLowerCase().includes(query)) {
        return false;
      }
    }

    if (!matchesLocationFilters(dest, filters)) return false;

    // Year range filter
    if (filters.yearRange) {
      const [min, max] = filters.yearRange;
      if (!dest.yearsAvailable.some((year) => year >= min && year <= max)) return false;
    }

    // Min total flights
    if (filters.minTotalFlights !== null && dest.totalFlights < filters.minTotalFlights) {
      return false;
    }

    // Min coverage years
    if (filters.minCoverageYears !== null && dest.coverageYears < filters.minCoverageYears) {
      return false;
    }

    // Min average monthly activity
    if (filters.minAvgMonthlyActivity !== null) {
      const monthly = activity[dest.id];
      if (monthly) {
        const avgActivity = dest.totalFlights / 12;
        if (avgActivity < filters.minAvgMonthlyActivity) return false;
      } else {
        return false;
      }
    }

    // Min XC potential
    if (filters.minXcPotential !== null) {
      const monthly = activity[dest.id];
      const score = averageMonthlyXc(monthly?.months ?? []);
      if (score === null || score < filters.minXcPotential) return false;
    }

    // Month filter
    if (filters.selectedMonth !== null) {
      const monthly = activity[dest.id];
      if (!monthly || !monthly.months[filters.selectedMonth]) return false;
    }

    // Month range filter
    if (filters.monthRange) {
      const [start, end] = filters.monthRange;
      const monthly = activity[dest.id];
      if (monthly) {
        const hasActivityInRange = monthly.months
          .slice(start, end + 1)
          .some((m) => m !== null && m.count > 0);
        if (!hasActivityInRange) return false;
      } else {
        return false;
      }
    }

    return true;
  });
}

// ─── Sorting helpers ──────────────────────────────────────────────────────

/**
 * Sort rows based on multi-column sort state.
 */
export function sortRows(
  rows: MatrixRow[],
  sortBy: Array<{ id: string; desc: boolean }>,
): MatrixRow[] {
  if (sortBy.length === 0) {
    // Default sort: by total flights descending
    return [...rows].sort((a, b) => b.totalFlights - a.totalFlights);
  }

  return [...rows].sort((a, b) => {
    for (const sort of sortBy) {
      let aVal: unknown;
      let bVal: unknown;

      if (sort.id === 'rowTotal') {
        aVal = a.rowTotal;
        bVal = b.rowTotal;
      } else if (sort.id === 'totalFlights') {
        aVal = a.totalFlights;
        bVal = b.totalFlights;
      } else if (sort.id === 'name') {
        aVal = a.name;
        bVal = b.name;
      } else if (sort.id === 'countryCode') {
        aVal = a.countryCode;
        bVal = b.countryCode;
      } else if (sort.id === 'continent') {
        aVal = a.continent;
        bVal = b.continent;
      } else if (sort.id === 'coverageYears') {
        aVal = a.coverageYears;
        bVal = b.coverageYears;
      } else if (sort.id === 'yearRange') {
        aVal = a.yearRange[0];
        bVal = b.yearRange[0];
      } else {
        // Month column: m0, m1, ... m11
        const monthMatch = sort.id.match(/^m(\d+)$/);
        if (monthMatch) {
          const idx = parseInt(monthMatch[1], 10);
          const aCell = a.cells[idx];
          const bCell = b.cells[idx];
          if (!aCell?.hasData && !bCell?.hasData) continue;
          if (!aCell?.hasData) return 1;
          if (!bCell?.hasData) return -1;
          aVal = aCell.value;
          bVal = bCell.value;
        }
      }

      if (aVal === bVal) continue;

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sort.desc ? bVal - aVal : aVal - bVal;
      }

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sort.desc
          ? bVal.localeCompare(aVal)
          : aVal.localeCompare(bVal);
      }

      return 0;
    }
    return 0;
  });
}

// ─── Value normalization for color scales ─────────────────────────────────

/**
 * Get the numeric value from a cell, returning 0 for null cells.
 */
export function cellValue(cell: MatrixCell | null): number {
  return cell ? cell.value : 0;
}

/**
 * Check if a cell has actual data (distinguishes zero from missing).
 */
export function hasCellValue(cell: MatrixCell | null): boolean {
  return cell !== null && cell.hasData;
}

/**
 * Compute min/max values for a column across visible rows.
 */
export function columnMinMax(rows: MatrixRow[], monthIndex: number): [number, number] {
  let min = Infinity;
  let max = -Infinity;

  for (const row of rows) {
    const cell = row.cells[monthIndex];
    if (cell && cell.hasData && cell.value > 0) {
      if (cell.value < min) min = cell.value;
      if (cell.value > max) max = cell.value;
    }
  }

  if (min === Infinity) min = 0;
  if (max === -Infinity) max = 0;

  return [min, max];
}

/**
 * Compute min/max values for a row.
 */
export function rowMinMax(row: MatrixRow): [number, number] {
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

// ─── CSV export ───────────────────────────────────────────────────────────

/**
 * Export filtered rows as CSV.
 */
export function exportToCsv(rows: MatrixRow[], columns: MatrixColumn[]): string {
  const headers = [
    'Destination',
    'Country',
    'Continent',
    'Total Flights',
    'Years',
    ...columns.map((c) => MONTH_NAMES[c.monthIndex]),
    'Total',
  ];

  const lines = [headers.join(',')];

  for (const row of rows) {
    const values = [
      row.name,
      row.countryCode,
      row.continent,
      row.totalFlights,
      `${row.yearRange[0]}–${row.yearRange[1]}`,
      ...columns.map((c) => {
        const cell = row.cells[c.monthIndex];
        return cell?.hasData ? cell.value.toFixed(2) : '';
      }),
      row.rowTotal.toFixed(2),
    ];
    lines.push(values.join(','));
  }

  return lines.join('\n');
}
