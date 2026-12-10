import { expect, it } from 'vitest';
import { medianAnnualPeak } from './flight-metrics';

it('uses the median annual XC peak', () => {
  expect(medianAnnualPeak([[8, 40], [10, 52], [12, 55], [14, 61], [90, 180]])).toBe(55);
  expect(medianAnnualPeak([[6, 40], [8, 50], [10, 60], [12, 80]])).toBe(55);
});

it('requires three years with flights', () => {
  expect(medianAnnualPeak([[0, 0], [8, 45], [12, 60], null])).toBeNull();
});
