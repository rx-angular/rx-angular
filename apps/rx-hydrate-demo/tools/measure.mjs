// Measures how long the main thread is blocked while the demo hydrates: in one
// task, in `*rxHydrate` boundaries, and with `provideChunkedHydration()`.
//
//   nx build rx-hydrate-demo
//   node apps/rx-hydrate-demo/tools/measure.mjs
//
// Options: --dist <build dir>  --runs 15  --cpu 6  --rails 80  --products 30
//          --json <file to write the numbers to>
//          --marker  keep the green edge of hydrated rails on
import { writeFileSync } from 'node:fs';
import { parseArgs, sleep, startChrome, startServer } from './harness.mjs';

const args = parseArgs();
const dist = args.dist ?? 'dist/apps/rx-hydrate-demo';
const runs = Number(args.runs ?? 15);
const cpu = Number(args.cpu ?? 6);
const rails = Number(args.rails ?? 80);
const products = Number(args.products ?? 30);
// Without the marker that shows hydrated rails, unless asked for: painting it
// between the tasks is the demo's work and not the directive's.
const query =
  `rails=${rails}&products=${products}` + (args.marker ? '' : '&marker=off');

const variants = [
  { name: 'baseline', path: `/baseline?${query}` },
  { name: 'rxHydrate immediate', path: `/sliced?${query}&strategy=immediate` },
  {
    name: 'rxHydrate userBlocking',
    path: `/sliced?${query}&strategy=userBlocking`,
  },
  { name: 'rxHydrate normal', path: `/sliced?${query}&strategy=normal` },
  { name: 'rxHydrate low', path: `/sliced?${query}&strategy=low` },
  { name: 'rxHydrate idle', path: `/sliced?${query}&strategy=idle` },
  { name: 'rxHydrate nested', path: `/nested?${query}&strategy=normal` },
  // The directives, with `provideChunkedHydration()`.
  { name: 'rxFor normal', path: `/rx-for?${query}&strategy=normal` },
  { name: 'rxFor idle', path: `/rx-for?${query}&strategy=idle` },
  { name: 'rxIf normal', path: `/rx-if?${query}&strategy=normal` },
  { name: 'rxLet with rxFor', path: `/rx-let?${query}&strategy=normal` },
  // Not `/unprovided`: it renders the page again after the application is
  // stable, which is where this script stops looking.
];

const READ = `(() => {
  const { longTasks, boundaries, stableAt } = window.__rxHydrateProbe;
  return {
    longTasks: longTasks.length,
    longestTask: Math.max(0, ...longTasks.map((task) => task.duration)),
    blockingTime: longTasks.reduce((sum, task) => sum + Math.max(0, task.duration - 50), 0),
    stableAt,
    boundaries: boundaries.length,
    rails: document.querySelectorAll('app-rail[data-live]').length,
  };
})()`;

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};

const server = await startServer(dist);
// Nothing below runs without Chrome, the server included.
const chrome = await startChrome().catch((error) => {
  server.stop();
  throw error;
});
const samples = Object.fromEntries(variants.map(({ name }) => [name, []]));

async function load(variant) {
  const page = await chrome.newPage();
  await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.send('Page.navigate', { url: server.origin + variant.path });
  await page.waitFor('window.__rxHydrateProbe?.stableAt != null', 120_000);
  // Long tasks are reported a little after they end.
  await sleep(300);
  const reading = await page.evaluate(READ);
  await page.close();
  if (reading.rails !== rails) {
    throw new Error(
      `${variant.name}: ${reading.rails} of ${rails} rails hydrated`,
    );
  }
  return reading;
}

/**
 * A variant measures hydration only if the server sent the whole catalog.
 * Whatever is missing is rendered by the browser instead.
 */
async function assertServerRendered(variant) {
  const response = await fetch(server.origin + variant.path);
  const sent = (await response.text()).match(/<app-rail/g)?.length ?? 0;
  if (sent !== rails) {
    throw new Error(
      `${variant.name}: the server sent ${sent} of ${rails} rails`,
    );
  }
}

try {
  // One load of each first, so the server has rendered every route once.
  for (const variant of variants) {
    await assertServerRendered(variant);
    await load(variant);
  }
  // The variants take turns, so drift over time hits all of them alike.
  for (let run = 0; run < runs; run++) {
    for (const variant of variants) {
      samples[variant.name].push(await load(variant));
    }
    process.stderr.write(`run ${run + 1}/${runs}\r`);
  }
} finally {
  await chrome.stop();
  server.stop();
}

const results = variants.map(({ name }) => {
  const of = (key) => median(samples[name].map((sample) => sample[key]));
  return {
    variant: name,
    'long tasks': of('longTasks'),
    'longest task (ms)': Math.round(of('longestTask')),
    'blocking time (ms)': Math.round(of('blockingTime')),
    'stable after (ms)': Math.round(of('stableAt')),
    boundaries: of('boundaries'),
  };
});

console.log(
  `\n${dist}: ${rails} rails of ${products} products, ${cpu}x CPU throttling, median of ${runs} runs`,
);
console.table(results);

if (typeof args.json === 'string') {
  writeFileSync(
    args.json,
    JSON.stringify(
      { dist, rails, products, cpu, runs, results, samples },
      null,
      2,
    ),
  );
}
