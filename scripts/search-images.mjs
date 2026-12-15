// Runs image search for every catalog product, category and hero image.
// Sources:
//   1. z-ai image-search — captures the CLI's stdout JSON (the -o flag does not
//      reliably write files) and re-hosts images on OSS.
//   2. Openverse (api.openverse.org) — CC-licensed images for commercial use,
//      as a fallback. Openverse is keyword-based, so long descriptive queries
//      are distilled to their content words.
// Results are cached as JSON under .imagecache/ in the same shape either way.
//
// Run: node scripts/search-images.mjs   (safe to re-run — cached keys skipped)
import { CATALOG_CATEGORIES, CATALOG_PRODUCTS } from '../server/src/db/catalog.ts';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';

const CACHE_DIR = '/home/z/my-project/.imagecache';
const DELAY_MS = 5_000;
const MAX_ZAI_ATTEMPTS = 2;
const CONSECUTIVE_FAILURE_ABORT = 8;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fileExists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function resultLooksValid(outFile) {
  try {
    const raw = JSON.parse(await readFile(outFile, 'utf8'));
    return raw?.success === true && Array.isArray(raw.results) && raw.results.length > 0;
  } catch {
    return false;
  }
}

function runZai(query, count) {
  return new Promise((resolve) => {
    const child = spawn(
      'z-ai',
      ['image-search', '-q', query, '-c', String(count), '--gl', 'us', '--no-rank'],
      { stdio: ['ignore', 'pipe', 'ignore'] },
    );
    let stdout = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.on('error', () => resolve(null));
    child.on('close', () => {
      try {
        const start = stdout.indexOf('{');
        if (start === -1) return resolve(null);
        const parsed = JSON.parse(stdout.slice(start));
        resolve(parsed);
      } catch {
        resolve(null);
      }
    });
    setTimeout(() => {
      try { child.kill(); } catch {}
      resolve(null);
    }, 120_000).unref();
  });
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'on', 'in', 'with', 'and', 'or', 'for', 'of', 'at', 'by',
  'premium', 'product', 'photography', 'photo', 'shot', 'closeup', 'close',
  'background', 'studio', 'dark', 'white', 'black', 'minimal', 'modern',
  'moody', 'lighting', 'displayed', 'flat', 'lay', 'style', 'shot', 'view',
  'showing', 'holding', 'held', 'city', 'lifestyle', 'setup', 'scene',
]);

function distillKeywords(query) {
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  const unique = [...new Set(words)];
  return unique.slice(0, 4).join(' ') || 'electronics';
}

async function runOpenverse(query, count, outFile) {
  const url = new URL('https://api.openverse.org/v1/images/');
  url.searchParams.set('q', distillKeywords(query));
  url.searchParams.set('license_type', 'commercial');
  url.searchParams.set('page_size', '20');
  url.searchParams.set('mature', 'false');
  try {
    const response = await fetch(url, { headers: { 'User-Agent': 'UrbanCartDemo/1.0' } });
    if (!response.ok) return false;
    const data = await response.json();
    const results = (data.results ?? [])
      .filter((r) => typeof r.url === 'string' && r.url.startsWith('http'))
      .filter((r) => !r.width || r.width >= 500)
      .slice(0, count)
      .map((r) => ({
        original_url: r.url,
        source: `Openverse/${r.provider ?? 'web'}`,
        license: `${(r.license ?? 'cc').toUpperCase()} ${r.license_version ?? ''}`.trim(),
        original_width: r.width ? `${r.width}px` : null,
        original_height: r.height ? `${r.height}px` : null,
      }));
    if (results.length === 0) return false;
    await writeFile(
      outFile,
      JSON.stringify({ success: true, query, count: results.length, ranked: false, results }, null, 2),
    );
    return true;
  } catch {
    return false;
  }
}

const tasks = [];
for (const product of CATALOG_PRODUCTS) {
  tasks.push({ key: `products/${product.slug}`, query: product.imageQueries[0], count: 5 });
}
for (const category of CATALOG_CATEGORIES) {
  tasks.push({ key: `categories/${category.slug}`, query: category.imageQuery, count: 3 });
}
tasks.push({
  key: 'hero/main',
  query: 'premium wireless headphones and smartwatch flat lay on dark stone surface moody lighting',
  count: 4,
});
tasks.push({
  key: 'hero/about',
  query: 'modern city street at dusk with people carrying shopping bags lifestyle',
  count: 4,
});

await mkdir(`${CACHE_DIR}/products`, { recursive: true });
await mkdir(`${CACHE_DIR}/categories`, { recursive: true });
await mkdir(`${CACHE_DIR}/hero`, { recursive: true });

let done = 0;
let failed = 0;
let consecutiveFailures = 0;
const failures = [];

for (const task of tasks) {
  const outFile = `${CACHE_DIR}/${task.key}.json`;
  done += 1;

  if (await fileExists(outFile)) {
    if (await resultLooksValid(outFile)) {
      console.log(`[${done}/${tasks.length}] skip ${task.key} (cached)`);
      continue;
    }
  }

  let ok = false;
  let usedOpenverse = false;

  for (let attempt = 1; attempt <= MAX_ZAI_ATTEMPTS && !ok; attempt += 1) {
    const parsed = await runZai(task.query, task.count);
    if (parsed?.success === true && Array.isArray(parsed.results) && parsed.results.length > 0) {
      await writeFile(outFile, JSON.stringify(parsed, null, 2));
      ok = await resultLooksValid(outFile);
    }
    if (!ok && attempt < MAX_ZAI_ATTEMPTS) await sleep(attempt * 12_000);
  }

  if (!ok) {
    ok = await runOpenverse(task.query, task.count, outFile);
    usedOpenverse = ok;
  }

  if (!ok) {
    failed += 1;
    consecutiveFailures += 1;
    failures.push(task.key);
  } else {
    consecutiveFailures = 0;
  }
  console.log(`[${done}/${tasks.length}] ${ok ? (usedOpenverse ? 'ov  ' : 'ok  ') : 'FAIL'} ${task.key}`);

  if (consecutiveFailures >= CONSECUTIVE_FAILURE_ABORT) {
    console.log(`\nAborting: ${CONSECUTIVE_FAILURE_ABORT} consecutive failures — upstream seems down.`);
    console.log('Re-run this script later; cached results are kept.');
    process.exit(2);
  }
  await sleep(DELAY_MS);
}

console.log(`\nDONE. ${tasks.length - failed}/${tasks.length} succeeded.`);
if (failures.length > 0) console.log('Failed:', failures.join(', '));
