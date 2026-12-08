import { afterEach, expect, it, vi } from 'vitest';
import { buildMatrixRows, loadMonthlyActivity } from './matrix';
import type { Destination } from '../types';

afterEach(() => vi.unstubAllGlobals());

it('renders counts from the ingested month tuples, keeping zero distinct from missing', async () => {
  const months = [null, [0, 0], [1, 16.37], null, [11, 46.53], ...Array(7).fill(null)];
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
});
