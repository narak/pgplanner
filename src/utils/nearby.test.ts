import { afterEach, expect, it, vi } from 'vitest';
import { distanceKm, lookupOrigins } from './nearby';

afterEach(() => vi.unstubAllGlobals());

it('measures the shorter distance across the antimeridian', () => {
  expect(distanceKm({ lat: 0, lon: 179 }, { lat: 0, lon: -179 })).toBeCloseTo(222.39, 2);
});

it('validates coordinate input locally', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  await expect(lookupOrigins('0, -180', '')).resolves.toEqual([{ lat: 0, lon: -180, label: '0, -180' }]);
  await expect(lookupOrigins(', 1', 'IN')).rejects.toThrow(/latitude/);
  await expect(lookupOrigins('0, 181', 'IN')).rejects.toThrow(/longitude/);
  expect(fetch).not.toHaveBeenCalled();
});

it('returns postal locations for confirmation', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({
    places: [
      { latitude: '28.63', longitude: '77.22', 'place name': 'New Delhi', state: 'Delhi' },
      { latitude: '', longitude: '77.22', 'place name': 'Invalid', state: 'Delhi' },
    ],
  }));
  vi.stubGlobal('fetch', fetch);
  await expect(lookupOrigins('110001', 'IN')).resolves.toEqual([
    { lat: 28.63, lon: 77.22, label: 'New Delhi, Delhi, 110001' },
  ]);
  expect(fetch).toHaveBeenCalledWith('https://api.zippopotam.us/in/110001', expect.anything());
});
