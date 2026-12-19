// Runs the scheduler benchmark in Chrome and writes the results.
//
//   npx nx build scheduler-benchmark
//   node apps/scheduler-benchmark/run-benchmark.mjs
//
// Environment: RUNS (measured runs per cell, default 10), CHROME (path to the
// Chrome binary), SCENARIOS (comma separated names), CPU (comma separated
// throttling rates, default "1,4"), REPORT_ONLY (rewrite results.md from
// results.json without measuring).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import CDP from 'chrome-remote-interface';

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, '../../dist/apps/scheduler-benchmark/browser');
const resultsDir = join(here, 'results');
const RUNS = Number(process.env.RUNS ?? 10);
const CPU = (process.env.CPU ?? '1,4').split(',').map(Number);
const CHROME =
  process.env.CHROME ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CLICK_EVERY_MS = 100;

const VARIANTS = ['baseline', 'post-task-per-item', 'use-post-task'];
const ALL_SCENARIOS = [
  {
    name: 'heavy-normal',
    label: 'normal strategy, 300 items × 4 ms (1.2 s of work)',
    base: 'normal',
    items: 300,
    cost: 4,
  },
  {
    name: 'heavy-userBlocking',
    label: 'userBlocking strategy, 300 items × 4 ms (1.2 s of work)',
    base: 'userBlocking',
    items: 300,
    cost: 4,
  },
  {
    name: 'light-normal',
    label: 'normal strategy, 4000 cheap items × 0.05 ms (scheduling overhead)',
    base: 'normal',
    items: 4000,
    cost: 0.05,
  },
  {
    name: 'competing-userBlocking',
    label:
      'userBlocking strategy, 300 items × 4 ms, while another script works in 5 ms chunks',
    base: 'userBlocking',
    items: 300,
    cost: 4,
    competing: 5,
  },
  {
    name: 'competing-normal',
    label:
      'normal strategy, 300 items × 4 ms, while another script works in 5 ms chunks',
    base: 'normal',
    items: 300,
    cost: 4,
    competing: 5,
  },
  {
    name: 'competing-low',
    label:
      'low strategy, 300 items × 4 ms, while another script works in 5 ms chunks',
    base: 'low',
    items: 300,
    cost: 4,
    competing: 5,
  },
].map((scenario) => ({ variants: VARIANTS, ...scenario }));
const SCENARIOS = process.env.SCENARIOS
  ? ALL_SCENARIOS.filter((s) =>
      process.env.SCENARIOS.split(',').includes(s.name),
    )
  : ALL_SCENARIOS;

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
};

function serve() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const path = new URL(req.url, 'http://x').pathname;
      let file = join(dist, path);
      if (!existsSync(file) || path === '/') file = join(dist, 'index.html');
      res.writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      });
      res.end(readFileSync(file));
    });
    server.listen(0, () => resolve(server));
  });
}

async function launchChrome() {
  const port = 9300 + Math.floor(Math.random() * 500);
  const profile = join(tmpdir(), `scheduler-bench-${process.pid}`);
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1280,900',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--disable-extensions',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  for (let i = 0; i < 50; i++) {
    try {
      const client = await CDP({ port });
      return { chrome, client };
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw new Error('Chrome did not start');
}

async function waitFor(Runtime, expression, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const { result } = await Runtime.evaluate({
      expression,
      returnByValue: true,
    });
    if (result.value) return result.value;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Timed out waiting for ${expression}`);
}

async function measure(client, url) {
  const { Page, Runtime, Input } = client;
  await Page.navigate({ url });
  await waitFor(Runtime, 'window.__benchReady === true');
  // Let the page settle after bootstrap.
  await new Promise((r) => setTimeout(r, 300));
  const center = await waitFor(Runtime, 'window.__bench.probeCenter()');

  let done = false;
  const run = Runtime.evaluate({
    expression: 'window.__bench.run()',
    awaitPromise: true,
    returnByValue: true,
  }).finally(() => (done = true));

  // Real clicks through the browser's input pipeline while the list renders.
  const clicking = (async () => {
    while (!done) {
      const started = Date.now();
      await Input.dispatchMouseEvent({
        type: 'mousePressed',
        x: center.x,
        y: center.y,
        button: 'left',
        clickCount: 1,
      });
      await Input.dispatchMouseEvent({
        type: 'mouseReleased',
        x: center.x,
        y: center.y,
        button: 'left',
        clickCount: 1,
      });
      const wait = CLICK_EVERY_MS - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    }
  })();

  const { result, exceptionDetails } = await run;
  await clicking;
  if (exceptionDetails) {
    throw new Error(
      exceptionDetails.exception?.description ?? exceptionDetails.text,
    );
  }
  return result.value;
}

function percentile(values, p) {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

/** Per-run numbers that the summary compares. */
function flatten(raw) {
  const delays = raw.probes.map((p) => p.delay);
  const latencies = raw.probes.map((p) => p.latency);
  return {
    total: raw.total,
    longestFrame: raw.longestFrame,
    droppedFrames: raw.droppedFrames,
    longFrames: raw.longFrames,
    blockingTime: raw.blockingTime,
    clicks: raw.probes.length,
    inputDelayP95: percentile(delays, 0.95),
    inputDelayMax: delays.length ? Math.max(...delays) : NaN,
    clickLatencyP95: percentile(latencies, 0.95),
    // Share of the render's time that the competing script got, if any.
    competingShare: Number.isFinite(raw.competingWork)
      ? (raw.competingWork / raw.total) * 100
      : NaN,
  };
}

/** Bootstrap 95% interval of the difference of medians, b minus a. */
function medianDiffCI(a, b, iterations = 2000) {
  const diffs = [];
  const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
  for (let i = 0; i < iterations; i++) {
    const sa = a.map(() => pick(a));
    const sb = b.map(() => pick(b));
    diffs.push(percentile(sb, 0.5) - percentile(sa, 0.5));
  }
  return [percentile(diffs, 0.025), percentile(diffs, 0.975)];
}

const METRICS = [
  ['total', 'Render done (ms)'],
  ['longestFrame', 'Longest frame (ms)'],
  ['droppedFrames', 'Frames missed'],
  ['blockingTime', 'Blocking time (ms)'],
  ['inputDelayP95', 'Input delay p95 (ms)'],
  ['clickLatencyP95', 'Click → next frame p95 (ms)'],
  ['competingShare', 'Main thread for the other script (%)'],
];

function fmt(x) {
  if (!Number.isFinite(x)) return '–';
  return Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(1);
}

function summarize(results, meta) {
  let md = `# Scheduler benchmark results\n\n`;
  md += `${meta.date} · Chrome ${meta.chrome} · ${meta.runs} runs per cell after 1 warm-up · clicks every ${CLICK_EVERY_MS} ms\n\n`;
  md += `Each cell is the median over runs, with the 25th–75th percentile in brackets. `;
  md += `Δ is the difference of medians against \`baseline\`, with a bootstrap 95% interval. `;
  md += `A Δ whose interval contains 0 is not a measurable difference.\n\n`;
  for (const scenario of SCENARIOS) {
    for (const cpu of CPU) {
      md += `## ${scenario.label}, CPU ${cpu}× slower\n\n`;
      md += `| Metric | ${scenario.variants.join(' | ')} |\n`;
      md += `|---|${scenario.variants.map(() => '---').join('|')}|\n`;
      const cell = (variant) =>
        results
          .filter(
            (r) =>
              r.scenario === scenario.name &&
              r.cpu === cpu &&
              r.variant === variant,
          )
          .map((r) => r.metrics);
      const baseline = cell('baseline');
      for (const [key, label] of METRICS) {
        if (!baseline.some((m) => Number.isFinite(m[key]))) continue;
        const cols = scenario.variants.map((variant) => {
          const values = cell(variant)
            .map((m) => m[key])
            .filter(Number.isFinite);
          const median = percentile(values, 0.5);
          let text = `${fmt(median)} [${fmt(percentile(values, 0.25))}–${fmt(percentile(values, 0.75))}]`;
          if (variant !== 'baseline') {
            const base = baseline.map((m) => m[key]).filter(Number.isFinite);
            if (base.length && values.length) {
              const diff = median - percentile(base, 0.5);
              const [lo, hi] = medianDiffCI(base, values);
              text += `<br>Δ ${diff >= 0 ? '+' : ''}${fmt(diff)} (${fmt(lo)}…${fmt(hi)})`;
            }
          }
          return text;
        });
        md += `| ${label} | ${cols.join(' | ')} |\n`;
      }
      md += `\n`;
    }
  }
  return md;
}

async function main() {
  if (process.env.REPORT_ONLY) {
    // Rewrites results.md from the stored results.json.
    const { meta, results } = JSON.parse(
      readFileSync(join(resultsDir, 'results.json'), 'utf8'),
    );
    writeFileSync(join(resultsDir, 'results.md'), summarize(results, meta));
    return;
  }
  if (!existsSync(join(dist, 'index.html'))) {
    throw new Error('Build first: npx nx build scheduler-benchmark');
  }
  const server = await serve();
  const base = `http://localhost:${server.address().port}`;
  const { chrome, client } = await launchChrome();
  const { Page, Runtime, Emulation, Browser } = client;
  await Page.enable();
  await Runtime.enable();
  const { product } = await Browser.getVersion();
  const results = [];
  try {
    for (const scenario of SCENARIOS) {
      for (const cpu of CPU) {
        await Emulation.setCPUThrottlingRate({ rate: cpu });
        // Round-robin over the variants, so drift hits every variant alike.
        for (let run = 0; run <= RUNS; run++) {
          for (const variant of scenario.variants) {
            const url = `${base}/?variant=${variant}&base=${scenario.base}&items=${scenario.items}&cost=${scenario.cost}&competing=${scenario.competing ?? 0}`;
            const raw = await measure(client, url);
            if (run === 0) continue; // warm-up
            results.push({
              scenario: scenario.name,
              cpu,
              variant,
              run,
              raw,
              metrics: flatten(raw),
            });
            process.stdout.write(
              `${scenario.name} cpu${cpu} ${variant.padEnd(18)} #${run} total ${raw.total.toFixed(0)} ms, longest frame ${raw.longestFrame.toFixed(0)} ms, clicks ${raw.probes.length}\n`,
            );
          }
        }
      }
    }
  } finally {
    await client.close();
    chrome.kill();
    server.close();
  }
  const meta = {
    date: new Date().toISOString(),
    chrome: product.replace('HeadlessChrome/', ''),
    runs: RUNS,
    cpu: CPU,
  };
  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(
    join(resultsDir, 'results.json'),
    JSON.stringify({ meta, results }),
  );
  writeFileSync(join(resultsDir, 'results.md'), summarize(results, meta));
  process.stdout.write(`\nWrote ${join(resultsDir, 'results.md')}\n`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
