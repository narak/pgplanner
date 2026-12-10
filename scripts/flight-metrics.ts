import type { Month } from './snapshot.ts';

/** The median peak distance for the same calendar month across years with flights. */
export function medianAnnualPeak(samples: Month[]): number | null {
  const peaks = samples.flatMap((sample) => sample && sample[0] > 0 ? [sample[1]] : []);
  if (peaks.length < 3) return null;

  peaks.sort((a, b) => a - b);
  const midpoint = (peaks.length - 1) / 2;
  return (peaks[Math.floor(midpoint)] + peaks[Math.ceil(midpoint)]) / 2;
}
