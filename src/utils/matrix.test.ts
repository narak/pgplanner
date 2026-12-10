import { afterEach, expect, it, vi } from 'vitest';
import { averageMonthlyXc, buildMatrixRows, loadDestinations, loadMonthlyActivity } from './matrix';
import type { Destination } from '../types';

afterEach(() => vi.unstubAllGlobals());

it('renders counts from the ingested month tuples, keeping zero distinct from missing', async () => {
  const months = [null, [0, 0], [1, 16.37, 14], null, [11, 46.53, 23.5, 71.4], ...Array(7).fill(null)];
  vi.stubGlobal('fetch', async () => Response.json({ '778': months }));
  const site: Destination = {
    id: '778', name: 'Cervara di Roma', countryCode: 'IT', continent: 'EU',
    lat: 41.98, lon: 13.07, totalFlights: 12, yearRange: [2025, 2025],
    coverageYears: 1, yearsAvailable: [2025], yearCounts: { '2025': 12 },
  };
  const data = await loadMonthlyActivity();
  const [row] = buildMatrixRows([site], data, 'activity');
  expect(row.cells[0]).toBeNull();
  expect(row.cells[1]).toMatchObject({ value: 0, hasData: true });
  expect(row.cells[2]?.value).toBe(1);
  expect(row.cells[4]?.value).toBe(11);

  const [xcRow] = buildMatrixRows([site], data, 'xc-potential');
  expect(xcRow.cells[2]?.hasData).toBe(false);
  expect(xcRow.cells[4]).toMatchObject({ value: 23.5, hasData: true });
  const [consistencyRow] = buildMatrixRows([site], data, 'consistency');
  expect(consistencyRow.cells[2]?.hasData).toBe(false);
  expect(consistencyRow.cells[4]).toMatchObject({ value: 0, hasData: false });
  expect(averageMonthlyXc(data['778'].months)).toBe(23.5);
});

it('loads both datasets under a deployment base without a trailing slash', async () => {
  vi.stubEnv('BASE_URL', '/pgplanner');
  const fetch = vi.fn(async () => Response.json([]));
  vi.stubGlobal('fetch', fetch);
  try {
    await loadDestinations();
    await loadMonthlyActivity();
    expect(fetch.mock.calls).toEqual([
      ['/pgplanner/destinations.json'],
      ['/pgplanner/monthly-activity.json'],
    ]);
  } finally {
    vi.unstubAllEnvs();
  }
});
