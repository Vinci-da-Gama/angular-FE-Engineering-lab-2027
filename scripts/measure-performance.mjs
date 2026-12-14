/**
 * Performance measurement for /documents.
 *
 * Uses Playwright + the Chrome DevTools Protocol, so no extra dependencies are needed.
 * Every run uses the same conditions: CPU throttled 4x, "Fast 4G" network profile
 * (4 Mbps down / 3 Mbps up / 40 ms RTT), fresh browser context (no cache, no extensions).
 *
 * Usage:
 *   pnpm mock:api
 *   pnpm --dir apps/web exec ng serve --configuration production --port 3600
 *   node scripts/measure-performance.mjs
 *
 * Angular DevTools profiling (change detection counts) cannot be driven from here;
 * those figures are recorded as "Not measured" in docs/performance-report.md.
 */
import { chromium } from '@playwright/test';

const URL = process.env['PERF_URL'] ?? 'http://localhost:3600/documents';
const RUNS = Number(process.env['PERF_RUNS'] ?? 3);
const CHURN_CYCLES = Number(process.env['PERF_CHURN_CYCLES'] ?? 20);

const FAST_4G = {
  offline: false,
  latency: 40,
  downloadThroughput: (4 * 1024 * 1024) / 8,
  uploadThroughput: (3 * 1024 * 1024) / 8,
};

/** Installed before any page script so no entry is missed. */
function collectVitals() {
  const state = { lcp: 0, cls: 0, longTasks: [], fcp: 0 };
  window.__perf = state;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      state.lcp = entry.startTime;
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) {
        state.cls += entry.value;
      }
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      state.longTasks.push(Math.round(entry.duration));
    }
  }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.name === 'first-contentful-paint') {
        state.fcp = entry.startTime;
      }
    }
  }).observe({ type: 'paint', buffered: true });
}

async function newMeasuredPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Performance.enable');
  await client.send('HeapProfiler.enable');
  await client.send('Network.emulateNetworkConditions', FAST_4G);
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(collectVitals);
  return { context, page, client };
}

/** Reads vitals at a defined point: list rendered and the client app bootstrapped. */
async function readVitals(page, client) {
  const vitals = await page.evaluate(() => {
    const state = window.__perf;
    const resources = performance.getEntriesByType('resource');
    const transferBytes = resources.reduce((sum, entry) => sum + (entry.transferSize || 0), 0);
    const resourceCount = resources.length;
    const topResources = [...resources]
      .sort((a, b) => (b.transferSize || 0) - (a.transferSize || 0))
      .slice(0, 5)
      .map((entry) => ({
        name: entry.name.split('/').pop()?.split('?')[0] ?? entry.name,
        transferSizeKb: Math.round((entry.transferSize || 0) / 1024),
      }));
    return {
      fcp: Math.round(state.fcp),
      lcp: Math.round(state.lcp),
      cls: Number(state.cls.toFixed(4)),
      longTaskCount: state.longTasks.length,
      longTaskMaxMs: state.longTasks.length ? Math.max(...state.longTasks) : 0,
      longTaskTotalMs: state.longTasks.reduce((a, b) => a + b, 0),
      transferBytes,
      resourceCount,
      topResources,
    };
  });

  // Force GC so detached subtrees are collected; otherwise the counters measure garbage.
  await client.send('HeapProfiler.collectGarbage');
  const heap = await client.send('Performance.getMetrics');
  const metric = (name) => heap.metrics.find((m) => m.name === name)?.value ?? 0;
  const dom = await client.send('Memory.getDOMCounters');

  return {
    ...vitals,
    jsHeapUsedKb: Math.round(metric('JSHeapUsedSize') / 1024),
    domDocuments: dom.documents,
    domNodes: dom.nodes,
    jsEventListeners: dom.jsEventListeners,
  };
}

async function coldLoadRun(browser) {
  const { context, page, client } = await newMeasuredPage(browser);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(
    () => customElements.get('facttrail-document-badge') !== undefined,
    null,
    { timeout: 60_000 },
  );
  const hydratedAtMs = await page.evaluate(() => Math.round(performance.now()));
  await page.getByRole('list', { name: 'Documents' }).getByRole('listitem').first().waitFor();
  const result = await readVitals(page, client);
  await context.close();
  return { ...result, hydratedAtMs };
}

/** Opens and closes the form 20 times to look for leaked listeners or DOM growth. */
async function formChurnRun(browser) {
  const { context, page, client } = await newMeasuredPage(browser);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(
    () => customElements.get('facttrail-document-badge') !== undefined,
    null,
    { timeout: 60_000 },
  );
  await page.getByRole('list', { name: 'Documents' }).getByRole('listitem').first().waitFor();

  const before = await readVitals(page, client);

  for (let i = 0; i < CHURN_CYCLES; i++) {
    await page.getByRole('button', { name: 'Add document' }).click();
    await page.getByLabel('Document title', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Add document' }).click();
    await page.getByLabel('Document title', { exact: true }).waitFor({ state: 'detached' });
  }

  const after = await readVitals(page, client);
  await context.close();

  return {
    before: {
      jsHeapUsedKb: before.jsHeapUsedKb,
      domNodes: before.domNodes,
      domDocuments: before.domDocuments,
      jsEventListeners: before.jsEventListeners,
    },
    after: {
      jsHeapUsedKb: after.jsHeapUsedKb,
      domNodes: after.domNodes,
      domDocuments: after.domDocuments,
      jsEventListeners: after.jsEventListeners,
    },
  };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

const browser = await chromium.launch();

const coldRuns = [];
for (let run = 1; run <= RUNS; run++) {
  const result = await coldLoadRun(browser);
  coldRuns.push(result);
  console.log(`cold run ${run}:`, JSON.stringify(result));
}

const churnRuns = [];
for (let run = 1; run <= RUNS; run++) {
  const result = await formChurnRun(browser);
  churnRuns.push(result);
  console.log(`churn run ${run}:`, JSON.stringify(result));
}

await browser.close();

const summary = {
  url: URL,
  runs: RUNS,
  conditions: {
    cpuThrottlingRate: 4,
    network: 'Fast 4G (4 Mbps down / 3 Mbps up / 40 ms RTT)',
    viewport: '1440x900',
    freshContext: true,
    browser: `chromium ${browser.version()}`,
  },
  coldLoad: {
    raw: coldRuns,
    median: Object.fromEntries(
      [
        'fcp',
        'lcp',
        'cls',
        'longTaskCount',
        'longTaskMaxMs',
        'longTaskTotalMs',
        'transferBytes',
        'jsHeapUsedKb',
        'domNodes',
        'jsEventListeners',
        'hydratedAtMs',
      ].map((key) => [key, median(coldRuns.map((run) => run[key]))]),
    ),
  },
  formChurn: { cycles: CHURN_CYCLES, raw: churnRuns },
};

console.log('\n=== SUMMARY ===');
console.log(JSON.stringify(summary, null, 2));
