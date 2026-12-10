import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export const rawDir = join('data', 'raw');
export type IndexEntry = [
  id: number, name: string, country: string, lat: number, lon: number,
  flights: number, years: [year: number, count: number][],
];
export type Month = [flights: number, longestKm: number] | null;

export async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, 'utf8'));
}

export async function writeJson(path: string, data: unknown) {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temp, JSON.stringify(data) + '\n');
    await rename(temp, path);
  } finally {
    await rm(temp, { force: true });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function isMetadata(value: unknown): value is { sites: number; generatedAt: string } {
  return isRecord(value) && isCount(value.sites) && typeof value.generatedAt === 'string';
}

export function isIndex(value: unknown): value is IndexEntry[] {
  if (!Array.isArray(value)) return false;
  const ids = new Set<number>();
  return value.every((entry) => {
    if (!Array.isArray(entry)) return false;
    const [id, name, country, lat, lon, flights, years] = entry;
    if (!isCount(id) || ids.has(id)) return false;
    ids.add(id);
    return typeof name === 'string' && typeof country === 'string' &&
      Number.isFinite(lat) && Number.isFinite(lon) && isCount(flights) &&
      Array.isArray(years) && years.every((pair) =>
        Array.isArray(pair) && isCount(pair[0]) && isCount(pair[1]));
  });
}

function hasMonths(value: unknown): value is { s: Month[] } {
  return isRecord(value) && Array.isArray(value.s) && value.s.length === 12 &&
    value.s.every((m) => m === null ||
      (Array.isArray(m) && m.length === 2 && isCount(m[0]) && Number.isFinite(m[1])));
}

export function isSite(value: unknown, entry: IndexEntry): value is { all: { s: Month[] }; years: Record<string, { s: Month[] }> } {
  if (!isRecord(value) || value.id !== entry[0] || value.flights !== entry[5] ||
      !hasMonths(value.all) || !isRecord(value.years)) return false;
  const years = value.years;
  return entry[6].every(([year, count]) => {
    const period = years[year];
    return isRecord(period) && period.f === count && hasMonths(period);
  });
}
