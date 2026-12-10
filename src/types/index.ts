/**
 * Core type definitions for PGPlanner.
 *
 * The application consumes preprocessed XCAtlas data.
 * Raw API format:
 *   index.json  → [[id, name, country_code, lat, lon, total_flights, [year, count...]], ...]
 *   sites/{id}  → { all: { s: [[count, longest_km] | null, ...×12] } }
 */

// ─── Raw XCAtlas API types ────────────────────────────────────────────────

/** Entry in the XCAtlas site index: [[id, name, countryCode, lat, lon, totalFlights, yearCounts]] */
export type XCAtlasIndexEntry = [
  string,   // id — unique site identifier (e.g. "DE0001")
  string,   // name — human-readable name
  string,   // country_code — ISO 3166-1 alpha-2
  number,   // lat — latitude in decimal degrees
  number,   // lon — longitude in decimal degrees
  number,   // total_flights — cumulative flight count
  Array<[number, number]>, // [[year, count], ...] — per-year counts
];

/** Monthly stat from the XCAtlas site detail: [count, longest_km] */
export type XCAtlasMonthlyStat = [number, number];

/** The 'all' sub-object from a site detail JSON */
export interface XCAtlasSiteAll {
  /** 12-element array — index 0 = January. Element is null if no data. */
  s: Array<XCAtlasMonthlyStat | null>;
}

/** Full site detail response from https://xcatlas.org/data/sites/{id}.json */
export interface XCAtlasSiteDetail {
  id: string;
  name: string;
  country_code?: string;
  lat?: number;
  lon?: number;
  all?: XCAtlasSiteAll;
  /** Per-year monthly data, if available: { "2020": { s: [...] }, ... } */
  [year: string]: unknown;
}

// ─── Processed (post-ingest) types ────────────────────────────────────────

/** A destination after ingestion. */
export interface Destination {
  /** XCAtlas site ID (e.g. "DE0001") */
  id: string;
  /** Original XCAtlas launches for a grouped destination. */
  sourceSites?: Array<{ id: number; lat: number; lon: number }>;
  /** Display name */
  name: string;
  /** ISO country code (e.g. "DE", "US") */
  countryCode: string;
  /** Continent code derived from country (e.g. "EU", "NA") */
  continent: string;
  /** Latitude */
  lat: number;
  /** Longitude */
  lon: number;
  /** Cumulative recorded flights across all years */
  totalFlights: number;
  /** Per-year flyer counts: { "2010": 120, "2011": 95, ... } */
  yearCounts: Record<string, number>;
  /** Sorted array of years with data */
  yearsAvailable: number[];
  /** [minYear, maxYear] — range of recorded data */
  yearRange: [number, number];
  /** Number of years with any recorded activity */
  coverageYears: number;
}

/** Monthly activity record for one destination. */
export interface MonthlyActivity {
  /** XCAtlas site ID */
  id: string;
  /** 12-element array (index 0 = January). Null for months with no data. */
  months: Array<MonthlyStat | null>;
}

/** A single month's statistics. */
export interface MonthlyStat {
  /** Recorded flight count */
  count: number;
  /** Longest recorded flight in km */
  longestKm: number;
  /** Median of same-month annual peaks, or null when coverage is thin. */
  typicalXcKm: number | null;
}

/** The processed monthly-activity.json file shape. */
export type MonthlyActivityData = Record<string, MonthlyActivity>;

// ─── Application state types ──────────────────────────────────────────────

/** The four analytical modes from the spec. */
export type AnalyticalMode =
  | 'activity'       // Recorded flight activity (raw monthly counts)
  | 'seasonal'       // Relative seasonal strength (% of yearly total per month)
  | 'xc-potential'   // Typical historical XC distance in km
  | 'consistency';   // Reserved for historical flying-day data

/** Heatmap color normalization modes. */
export type ColorNormalization = 'global' | 'row' | 'column';

/**
 * A computed cell value in the seasonality matrix.
 */
export interface MatrixCell {
  /** The destination ID */
  destinationId: string;
  /** Month index (0 = January) */
  monthIndex: number;
  /** The raw value (count, xcPotential, seasonal %, consistency, etc.) */
  value: number;
  /** Whether data exists for this cell (distinguishes zero from missing) */
  hasData: boolean;
}

/**
 * Derived matrix row for a destination, containing computed cell values per month.
 */
export interface MatrixRow {
  destinationId: string;
  name: string;
  countryCode: string;
  continent: string;
  lat: number;
  lon: number;
  totalFlights: number;
  yearRange: [number, number];
  coverageYears: number;
  /** 12-element array; null for months with no data */
  cells: Array<MatrixCell | null>;
  /** Total value across all months (for sorting) */
  rowTotal: number;
}

/**
 * Column definition for the seasonality matrix.
 */
export interface MatrixColumn {
  /** Month index (0-11) or -1 for the destination column */
  monthIndex: number;
  /** Display label (e.g. "Jan", "Feb") */
  label: string;
  /** Total value for this column across visible rows */
  columnTotal: number;
  /** Min value in this column */
  min: number;
  /** Max value in this column */
  max: number;
}

export interface LocationFilterState {
  destinationIds: string[] | null;
  countries: string[] | null;
  continents: string[] | null;
}

/**
 * URL-persisted filter state.
 */
export interface FilterState extends LocationFilterState {
  /** Active analytical mode */
  mode: AnalyticalMode;
  /** Active color normalization */
  colorNorm: ColorNormalization;
  /** Year range filter: [minYear, maxYear] */
  yearRange: [number, number] | null;
  /** Minimum total recorded flights */
  minTotalFlights: number | null;
  /** Minimum average monthly activity */
  minAvgMonthlyActivity: number | null;
  /** Minimum historical coverage (years of data) */
  minCoverageYears: number | null;
  /** Minimum historical XC potential */
  minXcPotential: number | null;
  /** Minimum year-over-year consistency (100 = most consistent) */
  minConsistency: number | null;
  /** Selected month filter (0-11) */
  selectedMonth: number | null;
  /** Selected consecutive month range [start, end] */
  monthRange: [number, number] | null;
  /** Search query */
  search: string;
  /** Pinned destination IDs (for comparison) */
  pinned: string[];
  /** Visible columns (month indices) */
  visibleMonths: number[];
  /** Sorting state */
  sortBy: Array<{ id: string; desc: boolean }>;
}

/**
 * Default filter state.
 */
export const DEFAULT_FILTERS: FilterState = {
  mode: 'activity',
  colorNorm: 'global',
  destinationIds: null,
  continents: null,
  countries: null,
  yearRange: null,
  minTotalFlights: null,
  minAvgMonthlyActivity: null,
  minCoverageYears: null,
  minXcPotential: null,
  minConsistency: null,
  selectedMonth: null,
  monthRange: null,
  search: '',
  pinned: [],
  visibleMonths: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  sortBy: [],
};

/** Month names for display. Index 0 = January. */
export const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/** Full month names. */
export const MONTH_NAMES_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;


export const CONTINENT_OPTIONS = [
  ['AF', 'Africa'],
  ['AN', 'Antarctica'],
  ['AS', 'Asia'],
  ['EU', 'Europe'],
  ['NA', 'North America'],
  ['OC', 'Oceania'],
  ['SA', 'South America'],
  ['XX', 'Unknown'],
] as const;
