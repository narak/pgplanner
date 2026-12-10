import { join } from 'node:path';
import { medianAnnualPeak } from './flight-metrics.ts';
import { isIndex, isMetadata, isSite, rawDir, readJson, writeJson, type IndexEntry, type Month } from './snapshot.ts';

// XCAtlas lists these takeoffs separately under the same destination name.
const DESTINATION_GROUPS = [[2036, 1834, 6156, 1889, 4216, 4884]];
const primaryBySite = new Map(DESTINATION_GROUPS.flatMap(([primary, ...sites]) =>
  sites.map((id) => [id, primary] as const)));

const outputDir = join('data', 'processed');

// ─── Country → continent mapping ────────────────────────────────────────────

// Country-level classifications for countries represented in XCAtlas.
const COUNTRY_TO_CONTINENT: Record<string, string> = {
  AT: 'EU', BE: 'EU', BG: 'EU', CH: 'EU', CZ: 'EU', DE: 'EU', DK: 'EU',
  EE: 'EU', ES: 'EU', FI: 'EU', FR: 'EU', GB: 'EU', GR: 'EU', HR: 'EU',
  HU: 'EU', IE: 'EU', IS: 'EU', IT: 'EU', LT: 'EU', LU: 'EU', LV: 'EU',
  MT: 'EU', NL: 'EU', NO: 'EU', PL: 'EU', PT: 'EU', RO: 'EU', SE: 'EU',
  SI: 'EU', SK: 'EU', TR: 'EU', UK: 'EU',
  CA: 'NA', US: 'NA', MX: 'NA',
  AR: 'SA', BO: 'SA', BR: 'SA', CL: 'SA', CO: 'SA', EC: 'SA',
  GF: 'SA', GY: 'SA', PE: 'SA', PY: 'SA', SR: 'SA', UY: 'SA', VE: 'SA',
  AO: 'AF', BF: 'AF', BI: 'AF', BJ: 'AF', BW: 'AF', CM: 'AF', CV: 'AF',
  CF: 'AF', CG: 'AF', CI: 'AF', DJ: 'AF', DZ: 'AF', EG: 'AF',
  ET: 'AF', GA: 'AF', GH: 'AF', GM: 'AF', GN: 'AF', GQ: 'AF',
  KE: 'AF', LR: 'AF', LS: 'AF', MA: 'AF', MG: 'AF', ML: 'AF', MR: 'AF',
  MU: 'AF', MW: 'AF', MZ: 'AF', NE: 'AF', NG: 'AF', RW: 'AF',
  SN: 'AF', SO: 'AF', SS: 'AF', TD: 'AF', TG: 'AF', TN: 'AF', TZ: 'AF',
  UG: 'AF', ZA: 'AF', ZM: 'AF', ZW: 'AF',
  AF: 'AS', BH: 'AS', BN: 'AS', KH: 'AS', CN: 'AS', CY: 'AS', GE: 'AS',
  HK: 'AS', IN: 'AS', ID: 'AS', IQ: 'AS', IL: 'AS', JP: 'AS', JO: 'AS',
  KR: 'AS', KW: 'AS', KG: 'AS', LA: 'AS', LB: 'AS', LK: 'AS', MY: 'AS',
  MN: 'AS', MV: 'AS', NP: 'AS', OM: 'AS', PK: 'AS', PH: 'AS', PS: 'AS',
  QA: 'AS', SA: 'AS', SG: 'AS', SY: 'AS', TJ: 'AS', TH: 'AS', TL: 'AS',
  TM: 'AS', TW: 'AS', UZ: 'AS', VN: 'AS', YE: 'AS',
  AU: 'OC', FJ: 'OC', NC: 'OC', NZ: 'OC', PG: 'OC', SB: 'OC', VU: 'OC',
  AL: 'EU', BA: 'EU', BY: 'EU', LI: 'EU', MC: 'EU', MD: 'EU', ME: 'EU',
  MK: 'EU', RS: 'EU', RU: 'EU', SM: 'EU', UA: 'EU', XK: 'EU',
  CR: 'NA', CU: 'NA', DO: 'NA', GT: 'NA', HN: 'NA', PR: 'NA',
  NA: 'AF', RE: 'AF', SC: 'AF', PF: 'OC',
  AE: 'AS', AM: 'AS', AZ: 'AS', IR: 'AS', KZ: 'AS',
  AQ: 'AN',
};

const DEFAULT_CONTINENT = 'XX';

function getContinent(countryCode: string): string {
  return COUNTRY_TO_CONTINENT[countryCode.toUpperCase()] ?? DEFAULT_CONTINENT;
}

type ProcessedMonth = [...NonNullable<Month>, typicalXcKm: number | null, retiredFlightCountScore: null] | null;

function roundScore(score: number | null): number | null {
  return score === null ? null : Math.round(score * 100) / 100;
}

function mergeMonths(series: Month[][]): Month[] {
  if (series.length === 1) return series[0];
  return Array.from({ length: 12 }, (_, index) => {
    let merged: Month = null;
    for (const months of series) {
      const month = months[index];
      if (month === null) continue;
      merged = merged === null ? month : [merged[0] + month[0], Math.max(merged[1], month[1])];
    }
    return merged;
  });
}

type SourceSite = { entry: IndexEntry; all: Month[]; years: Record<string, Month[]> };

async function main() {
  const meta = await readJson(join(rawDir, 'meta.json'));
  const index = await readJson(join(rawDir, 'index.json'));
  if (!isMetadata(meta) || !isIndex(index) || index.length !== meta.sites) {
    throw new Error('Invalid local XCAtlas metadata or index');
  }

  const groups = new Map<number, SourceSite[]>();
  for (const entry of index) {
    const [id, , , , , totalFlights, yearCounts] = entry;
    const path = join(rawDir, 'sites', `${id}.json`);
    let detail;
    try {
      detail = await readJson(path);
      if (!isSite(detail, entry)) throw new Error('Site data does not match index');
    } catch (error) {
      throw new Error(`${path}: ${error}`);
    }
    if (totalFlights === 0) continue;
    const primary = primaryBySite.get(id) ?? id;
    const sites = groups.get(primary) ?? [];
    sites.push({
      entry,
      all: detail.all.s,
      years: Object.fromEntries(yearCounts.map(([year]) => [year, detail.years[year].s])),
    });
    groups.set(primary, sites);
  }

  const destinations = [];
  const monthlyActivity: Record<number, ProcessedMonth[]> = {};
  for (const [primary, sites] of groups) {
    const representative = sites.find(({ entry }) => entry[0] === primary) ?? sites[0];
    const [id, name, countryCode, lat, lon] = representative.entry;
    const yearCounts = new Map<number, number>();
    for (const site of sites) {
      for (const [year, count] of site.entry[6]) {
        yearCounts.set(year, (yearCounts.get(year) ?? 0) + count);
      }
    }
    const yearsAvailable = [...yearCounts.keys()].sort((a, b) => a - b);
    destinations.push({
      id, name, countryCode, lat, lon,
      totalFlights: sites.reduce((sum, site) => sum + site.entry[5], 0),
      continent: getContinent(countryCode),
      yearCounts: Object.fromEntries(yearCounts),
      yearsAvailable,
      yearRange: [yearsAvailable[0] ?? 0, yearsAvailable.at(-1) ?? 0],
      coverageYears: yearsAvailable.length,
      ...(sites.length > 1 && {
        sourceSites: sites.map(({ entry: [siteId, , , lat, lon] }) => ({ id: siteId, lat, lon })),
      }),
    });

    const yearlyMonths = yearsAvailable.map((year) => mergeMonths(sites.flatMap((site) =>
      site.years[year] ? [site.years[year]] : [])));
    monthlyActivity[id] = mergeMonths(sites.map((site) => site.all)).map((month, monthIndex) => {
      if (month === null) return null;
      const typicalXcKm = medianAnnualPeak(yearlyMonths.map((months) => months[monthIndex]));
      return [...month, roundScore(typicalXcKm), null];
    });
  }

  destinations.sort((a, b) => b.totalFlights - a.totalFlights);
  await writeJson(join(outputDir, 'destinations.json'), destinations);
  await writeJson(join(outputDir, 'monthly-activity.json'), monthlyActivity);
  console.log(`Processed ${destinations.length} destinations → ${outputDir}`);
}

main().catch((error) => {
  console.error(`Ingestion failed: ${error}. For incomplete snapshots, run npm run fetch first.`);
  process.exitCode = 1;
});
