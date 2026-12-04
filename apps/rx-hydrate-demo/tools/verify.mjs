// Checks, in a real browser, that `*rxHydrate` boundaries claim the DOM the
// server rendered instead of rendering it again.
//
//   nx build rx-hydrate-demo --configuration=development
//   node apps/rx-hydrate-demo/tools/verify.mjs
//
// It needs a development build: Angular only counts hydrated nodes and
// discarded server views in dev mode. A discarded view is silent otherwise.
import { parseArgs, sleep, startChrome, startServer } from './harness.mjs';

const args = parseArgs();
const dist = args.dist ?? 'dist/apps/rx-hydrate-demo-dev';
const RAILS = 12;
const PRODUCTS = 6;
const query = `rails=${RAILS}&products=${PRODUCTS}`;

// A catalog that takes the scheduler more than one task to render. A server
// that does not wait for the queue sends a part of it.
const LARGE_RAILS = 80;
const largeQuery = `rails=${LARGE_RAILS}&products=30`;
const SCHEDULED_PAGES = [
  '/rx-for',
  '/rx-for-experimental',
  '/rx-let',
  '/rx-if',
  '/signals',
  '/virtual-view',
  '/unprovided',
];

// Runs before the page's own scripts: remembers which rails came from the
// server, so a rail that was rendered again can be told from one that was kept.
const TAG_SERVER_DOM = `
  document.addEventListener('readystatechange', () => {
    if (document.readyState === 'interactive') {
      for (const rail of document.querySelectorAll('app-rail')) {
        rail.__fromServer = true;
      }
      window.__serverRails = document.querySelectorAll('app-rail').length;
    }
  });
`;

const READ = `(() => {
  const rails = [...document.querySelectorAll('app-rail')];
  return {
    serverRails: window.__serverRails,
    rails: rails.length,
    keptRails: rails.filter((rail) => rail.__fromServer).length,
    liveRails: rails.filter((rail) => rail.hasAttribute('data-live')).length,
    boundaries: window.__rxHydrateProbe.boundaries.length,
    stableAt: window.__rxHydrateProbe.stableAt,
    lastBoundaryAt: Math.max(0, ...window.__rxHydrateProbe.boundaries),
    hydratedNodes: ngDevMode.hydratedNodes,
    hydratedComponents: ngDevMode.hydratedComponents,
    viewsRemoved: ngDevMode.dehydratedViewsRemoved,
  };
})()`;

const cases = [
  {
    name: 'baseline hydrates everything in the first pass',
    path: `/baseline?${query}`,
    expect: { keptRails: RAILS, viewsRemoved: 0, boundaries: 0 },
  },
  {
    name: 'a view created late with stability held is hydrated',
    path: `/sliced?${query}`,
    expect: { keptRails: RAILS, viewsRemoved: 0, boundaries: RAILS },
    sameNodesAsBaseline: true,
    stableAfterLastBoundary: true,
  },
  {
    name: 'without the pending task the server DOM is deleted',
    path: `/unheld?${query}`,
    expect: { keptRails: 0, viewsRemoved: RAILS },
  },
  {
    name: 'nested boundaries keep stability across the hand-over',
    path: `/nested?${query}`,
    expect: {
      keptRails: RAILS,
      viewsRemoved: 0,
      boundaries: RAILS + Math.ceil(RAILS / 5),
    },
    sameNodesAsBaseline: true,
    stableAfterLastBoundary: true,
  },
  ...[
    'immediate',
    'userBlocking',
    'low',
    'idle',
    'native',
    'local',
    'noop',
    'nope',
  ].map((strategy) => ({
    name: `strategy "${strategy}" hydrates`,
    path: `/sliced?${query}&strategy=${strategy}`,
    expect: { keptRails: RAILS, viewsRemoved: 0, boundaries: RAILS },
    sameNodesAsBaseline: true,
  })),
  {
    name: '@defer blocks with hydrate triggers hydrate inside of boundaries',
    path: `/defer?${query}&strategy=idle`,
    expect: { keptRails: RAILS, viewsRemoved: 0, boundaries: RAILS },
    sameNodesAsBaseline: true,
  },
  ...[
    ['rxFor hydrates every item', '/rx-for'],
    ['rxFor with the experimental reconciler hydrates', '/rx-for-experimental'],
    ['a rxFor inside of a rxLet hydrates', '/rx-let'],
    ['rxIf hydrates', '/rx-if'],
    ['rxLet and rxFor hydrate with signals as their source', '/signals'],
  ].map(([name, path]) => ({
    name,
    path: `${path}?${query}`,
    expect: { keptRails: RAILS, viewsRemoved: 0 },
    sameNodesAsBaseline: true,
  })),
  // Not `local`: the server has no animation frame to render a list on.
  ...['immediate', 'userBlocking', 'low', 'idle', 'native'].map((strategy) => ({
    name: `rxFor hydrates with strategy "${strategy}"`,
    path: `/rx-for?${query}&strategy=${strategy}`,
    expect: { keptRails: RAILS, viewsRemoved: 0 },
    sameNodesAsBaseline: true,
  })),
  {
    name: 'rxVirtualView claims its content before it virtualizes',
    path: `/virtual-view?${query}`,
    expect: { viewsRemoved: 0 },
    sameNodesAsBaseline: true,
    // Rails that are out of view are replaced by their placeholder afterwards.
    virtualized: true,
  },
  {
    name: 'without provideChunkedHydration() the directives lose their server DOM',
    path: `/unprovided?${query}`,
    expect: { keptRails: 0 },
    expectRemoved: true,
  },
];

const server = await startServer(dist);
// Nothing below runs without Chrome, the server included.
const chrome = await startChrome().catch((error) => {
  server.stop();
  throw error;
});
let failed = 0;
let baselineNodes = null;

try {
  for (const testCase of cases) {
    const page = await chrome.newPage();
    const problems = [];
    page.on('Runtime.exceptionThrown', ({ exceptionDetails }) =>
      problems.push(
        exceptionDetails.exception?.description ?? exceptionDetails.text,
      ),
    );
    page.on('Runtime.consoleAPICalled', ({ type, args }) => {
      if (type === 'error' || type === 'warning') {
        problems.push(
          args.map((arg) => arg.value ?? arg.description).join(' '),
        );
      }
    });
    await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: TAG_SERVER_DOM,
    });
    await page.send('Page.navigate', { url: server.origin + testCase.path });
    await page.waitFor('window.__rxHydrateProbe?.stableAt != null');
    // Views that nobody claimed are deleted right after the app is stable,
    // and the directives that lost theirs render again a little later. So do
    // `@defer` blocks that hydrate on a timer or when the browser is idle.
    if (!testCase.virtualized) {
      await page
        .waitFor(
          `document.querySelectorAll('app-rail[data-live]').length === ${RAILS}`,
          5_000,
        )
        // A page that never gets there is reported by the checks below.
        .catch(() => undefined);
    }
    await sleep(300);
    const reading = await page.evaluate(READ);
    await page.close();

    const errors = [...problems];
    if (reading.serverRails !== RAILS) {
      errors.push(
        `server sent ${reading.serverRails} rails, expected ${RAILS}`,
      );
    }
    if (testCase.virtualized) {
      if (reading.rails === 0 || reading.keptRails !== reading.rails) {
        errors.push(
          `${reading.keptRails} of the ${reading.rails} rails in view came from the server`,
        );
      }
    } else if (reading.rails !== RAILS || reading.liveRails !== RAILS) {
      errors.push(
        `${reading.rails} rails, ${reading.liveRails} live, expected ${RAILS}`,
      );
    }
    for (const [key, value] of Object.entries(testCase.expect)) {
      if (reading[key] !== value) {
        errors.push(`${key} is ${reading[key]}, expected ${value}`);
      }
    }
    if (testCase.expectRemoved && reading.viewsRemoved === 0) {
      errors.push('expected server views to be removed');
    }
    if (testCase.path.startsWith('/baseline')) {
      baselineNodes = reading.hydratedNodes;
    }
    if (testCase.sameNodesAsBaseline && reading.hydratedNodes < baselineNodes) {
      errors.push(
        `hydrated ${reading.hydratedNodes} nodes, baseline hydrated ${baselineNodes}`,
      );
    }
    if (
      testCase.stableAfterLastBoundary &&
      reading.stableAt < reading.lastBoundaryAt
    ) {
      errors.push('the app was stable before the last boundary had hydrated');
    }

    failed += errors.length ? 1 : 0;
    console.log(`${errors.length ? 'FAIL' : 'ok  '}  ${testCase.name}`);
    console.log(
      `      kept ${reading.keptRails}/${reading.serverRails} rails, ` +
        `${reading.hydratedNodes} nodes hydrated, ` +
        `${reading.viewsRemoved} server views removed, ` +
        `${reading.boundaries} boundaries`,
    );
    for (const error of errors) console.log(`      - ${error}`);
  }

  failed += (await check(
    'the server waits for every scheduled view',
    serverWaitsForTheQueue,
  ))
    ? 0
    : 1;
  failed += (await check(
    'clicks made before hydration are replayed',
    eventReplay,
  ))
    ? 0
    : 1;
  failed += (await check(
    'a boundary reached by navigation renders at once',
    navigation,
  ))
    ? 0
    : 1;
} finally {
  await chrome.stop();
  server.stop();
}

const total = cases.length + 3;
console.log(
  failed ? `\n${failed} of ${total} failed` : `\nAll ${total} passed`,
);
process.exit(failed ? 1 : 0);

async function check(name, run) {
  const page = await chrome.newPage();
  let errors;
  try {
    errors = await run(page);
  } catch (error) {
    errors = [String(error)];
  }
  await page.close();
  console.log(`${errors.length ? 'FAIL' : 'ok  '}  ${name}`);
  for (const error of errors) console.log(`      - ${error}`);
  return errors.length === 0;
}

/**
 * Reads what the server sends for a large catalog, without a browser. The
 * directives render on the scheduler on the server too, and the page is
 * serialized when the application is stable.
 */
async function serverWaitsForTheQueue() {
  const errors = [];
  for (const path of SCHEDULED_PAGES) {
    const response = await fetch(`${server.origin}${path}?${largeQuery}`);
    const rails = (await response.text()).match(/<app-rail/g)?.length ?? 0;
    if (rails !== LARGE_RAILS) {
      errors.push(`${path}: server sent ${rails} of ${LARGE_RAILS} rails`);
    }
  }
  return errors;
}

/**
 * Holds back the application's script, clicks a button in the shell and one
 * inside of a boundary, then lets the script through. Angular records the
 * clicks and replays them once the application is stable, which with
 * `*rxHydrate` is after the last boundary has hydrated.
 */
async function eventReplay(page) {
  let heldRequest;
  const held = new Promise((paused) =>
    page.on('Fetch.requestPaused', ({ requestId }) => {
      heldRequest = requestId;
      paused();
    }),
  );
  await page.send('Fetch.enable', { patterns: [{ urlPattern: '*/main*.js' }] });
  await page.send('Page.navigate', { url: `${server.origin}/sliced?${query}` });
  await held;
  await page.waitFor(`document.querySelectorAll('.card__like').length > 0`);

  for (const selector of ['.shell__counter', '.card__like']) {
    const { x, y } = await page.evaluate(`(() => {
      const box = document.querySelector('${selector}').getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    })()`);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await page.send('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        button: 'left',
        clickCount: 1,
      });
    }
  }
  const before = await page.evaluate(
    `document.querySelector('.shell__counter').textContent.trim()`,
  );

  await page.send('Fetch.continueRequest', { requestId: heldRequest });
  await page.send('Fetch.disable');
  await page.waitFor('window.__rxHydrateProbe?.stableAt != null');
  await sleep(300);
  const after = await page.evaluate(`({
    counter: document.querySelector('.shell__counter').textContent.trim(),
    like: document.querySelector('.card__like').textContent.trim(),
    viewsRemoved: ngDevMode.dehydratedViewsRemoved,
  })`);

  const errors = [];
  if (before !== 'Shell clicks: 0') {
    errors.push(`the click was handled before the app loaded: "${before}"`);
  }
  if (after.counter !== 'Shell clicks: 1') {
    errors.push(`shell button shows "${after.counter}"`);
  }
  if (after.like !== 'Liked') {
    errors.push(`button inside the boundary shows "${after.like}"`);
  }
  if (after.viewsRemoved !== 0) {
    errors.push(`${after.viewsRemoved} server views removed`);
  }
  return errors;
}

/**
 * Loads the home page and navigates to the sliced page in the browser. That
 * page has no server DOM to claim, so its boundaries must render with the
 * page and not be queued: every rail arrives in one DOM change.
 */
async function navigation(page) {
  await page.send('Page.navigate', { url: `${server.origin}/` });
  await page.waitFor('window.__rxHydrateProbe?.stableAt != null');
  await page.evaluate(`(() => {
    window.__railBatches = 0;
    new MutationObserver((records) => {
      const rails = records.some((record) =>
        [...record.addedNodes].some(
          (node) => node.nodeType === 1 && (node.matches('app-rail') || node.querySelector('app-rail')),
        ),
      );
      if (rails) window.__railBatches++;
    }).observe(document.body, { childList: true, subtree: true });
    document.querySelector('a[href="/sliced"]').click();
  })()`);
  await page.waitFor(
    `document.querySelectorAll('app-rail[data-live]').length > 0`,
  );
  await sleep(300);
  const reading = await page.evaluate(`({
    rails: document.querySelectorAll('app-rail').length,
    boundaries: window.__rxHydrateProbe.boundaries.length,
    batches: window.__railBatches,
  })`);

  const errors = [];
  if (reading.rails !== 30 || reading.boundaries !== 30) {
    errors.push(
      `${reading.rails} rails and ${reading.boundaries} boundaries, expected 30`,
    );
  }
  if (reading.batches !== 1) {
    errors.push(`rails arrived in ${reading.batches} DOM changes, expected 1`);
  }
  return errors;
}
