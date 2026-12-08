import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { isIndex, isMetadata, isSite, rawDir, readJson, writeJson, type IndexEntry } from './snapshot.ts';

const baseUrl = 'https://xcatlas.org/data/';
const concurrency = 4;

async function download(file: string): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    let retryable = true;
    let wait = 1000 * 2 ** attempt;
    try {
      const response = await fetch(baseUrl + file, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) {
        retryable = [408, 429].includes(response.status) || response.status >= 500;
        const retryAfter = response.headers.get('retry-after');
        if (retryAfter) {
          const ms = /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now();
          if (Number.isFinite(ms)) wait = Math.max(wait, ms);
        }
        await response.body?.cancel();
        throw new Error(`${file}: HTTP ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      if (!retryable || attempt >= 3) throw error;
      console.warn(`Retrying ${file} in ${wait / 1000}s: ${error}`);
      await delay(wait);
    }
  }
}

// Keep the full upstream JSON. Validation checks the fields we rely on, but
// never projects away year-by-year data, histograms, or source links.
async function cacheFile<T>(file: string, valid: (data: unknown) => data is T) {
  const path = join(rawDir, file);
  try {
    const cached = await readJson(path);
    if (valid(cached)) return { data: cached, reused: true };
  } catch (error) {
    if (!(error instanceof SyntaxError) && (error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const data = await download(file);
  if (!valid(data)) throw new Error(`Invalid XCAtlas response: ${file}`);
  await writeJson(path, data);
  return { data, reused: false };
}

async function main() {
  const { data: meta } = await cacheFile('meta.json', isMetadata);
  const { data: index } = await cacheFile('index.json', (value): value is IndexEntry[] =>
    isIndex(value) && value.length === meta.sites);
  console.log(`XCAtlas snapshot ${meta.generatedAt}: ${index.length} sites → ${rawDir}`);
  let reused = 0;
  let failed = 0;
  for (let i = 0; i < index.length; i += concurrency) {
    const batch = index.slice(i, i + concurrency);
    await Promise.all(batch.map(async (entry) => {
      const file = `sites/${entry[0]}.json`;
      try {
        const result = await cacheFile(file, (value) => isSite(value, entry));
        if (result.reused) reused++;
      } catch (error) {
        failed++;
        console.error(`${file}: ${error}`);
      }
    }));
    const done = i + batch.length;
    if (done % 100 === 0 || done === index.length) {
      console.log(`${done}/${index.length} checked; ${done - reused - failed} downloaded, ${reused} cached, ${failed} failed`);
    }
  }
  if (failed) throw new Error(`${failed} site files unavailable. Rerun npm run fetch to retry.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
