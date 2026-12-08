import { join } from 'node:path';
import { isIndex, isMetadata, isSite, rawDir, readJson, writeJson, type Month } from './snapshot.ts';

const outputDir = join('data', 'processed');

// ─── Country → continent mapping ────────────────────────────────────────────

// A comprehensive mapping (same as used in the app — must stay in sync)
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
  ET: 'AF', FP: 'AF', GA: 'AF', GH: 'AF', GM: 'AF', GN: 'AF', GQ: 'AF',
  KE: 'AF', LR: 'AF', LS: 'AF', MA: 'AF', MG: 'AF', ML: 'AF', MR: 'AF',
  MU: 'AF', MW: 'AF', MZ: 'AF', NE: 'AF', NG: 'AF', RW: 'AF',
  SN: 'AF', SO: 'AF', SS: 'AF', TD: 'AF', TG: 'AF', TN: 'AF', TZ: 'AF',
  UG: 'AF', ZA: 'AF', ZM: 'AF', ZW: 'AF',
  AF: 'AS', BH: 'AS', BN: 'AS', KH: 'AS', CN: 'AS', CY: 'AS', GE: 'AS',
  HK: 'AS', IN: 'AS', ID: 'AS', IQ: 'AS', IL: 'AS', JP: 'AS', JO: 'AS',
  KR: 'AS', KW: 'AS', KG: 'AS', LA: 'AS', LB: 'AS', LK: 'AS', MY: 'AS',
  MN: 'AS', MV: 'AS', NP: 'AS', OM: 'AS', PK: 'AS', PH: 'AS', PS: 'AS',
  QA: 'AS', SA: 'AS', SG: 'AS', SY: 'AS', TJ: 'AS', TH: 'AS', TL: 'AS',
  TM: 'AS', TW: 'AS', UA: 'AS', UZ: 'AS', VN: 'AS', YE: 'AS', ZR: 'AS',
  AU: 'OC', FJ: 'OC', NC: 'OC', NZ: 'OC', PG: 'OC', SB: 'OC', VU: 'OC',
  AQ: 'AN',
};

const DEFAULT_CONTINENT = 'XX';

function getContinent(countryCode: string): string {
  return COUNTRY_TO_CONTINENT[countryCode.toUpperCase()] ?? DEFAULT_CONTINENT;
}

async function main() {
  const meta = await readJson(join(rawDir, 'meta.json'));
  const index = await readJson(join(rawDir, 'index.json'));
  if (!isMetadata(meta) || !isIndex(index) || index.length !== meta.sites) {
    throw new Error('Invalid local XCAtlas metadata or index');
  }

  const destinations = [];
  const monthlyActivity: Record<number, Month[]> = {};
  for (const entry of index) {
    const [id, name, countryCode, lat, lon, totalFlights, yearCounts] = entry;
    const path = join(rawDir, 'sites', `${id}.json`);
    let detail;
    try {
      detail = await readJson(path);
      if (!isSite(detail, entry)) throw new Error('Site data does not match index');
    } catch (error) {
      throw new Error(`${path}: ${error}`);
    }
    if (totalFlights === 0) continue;
    const yearsAvailable = [...new Set(yearCounts.map(([year]) => year))].sort((a, b) => a - b);
    destinations.push({
      id, name, countryCode, lat, lon, totalFlights,
      continent: getContinent(countryCode),
      yearCounts: Object.fromEntries(yearCounts),
      yearsAvailable,
      yearRange: [yearsAvailable[0] ?? 0, yearsAvailable.at(-1) ?? 0],
      coverageYears: yearsAvailable.length,
    });
    monthlyActivity[id] = detail.all.s;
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
