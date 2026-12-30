/**
 * Every demo the docs can show or link, by id. Pages use them through the
 * `<Demo id="…" />` and `<DemoLinks ids={[…]} />` components.
 *
 * A demo with a `route` runs in the demos app (apps/demos), served at
 * `/demos/`: `route` is its path in that app's router. A demo with only a
 * `source` is example code that can't run in the browser (SSR, build tooling,
 * lint rules), so the docs link its source instead.
 */
export interface DemoEntry {
  /** Shown above the embedded demo and in demo lists. */
  title: string;
  /** Path in the demos app router, without a leading slash. */
  route?: string;
  /** Folder or file of the demo, relative to the repository root. */
  source: string;
  /** For an example without a `route`: what its source shows. */
  description?: string;
  /** Query params the demo reads, as in `{ helper: 'insert' }`. */
  params?: Record<string, string>;
  /**
   * Estimated height of the embedded demo in pixels, kept until the demo
   * loads and reports its real height.
   */
  height?: number;
}

const demosApp = 'apps/demos/src/app/features';

/** A demo that runs in the demos app; `folder` is relative to its features. */
const live = (
  title: string,
  route: string,
  folder: string,
  height?: number,
): DemoEntry => ({ title, route, source: `${demosApp}/${folder}`, height });

/** The transformations demo focused on one helper, for that helper's page. */
const transformation = (helper: string): DemoEntry => ({
  title: `${helper}()`,
  route: 'cdk/transformations',
  source: `${demosApp}/cdk/transformations`,
  params: { helper },
  height: 460,
});

/** Example code in the repository that can't run in the browser. */
const example = (
  title: string,
  source: string,
  description: string,
): DemoEntry => ({ title, source, description });

/** The tests of an ESLint rule: its valid and invalid cases. */
const eslintRule = (rule: string): DemoEntry =>
  example(
    `${rule}: valid and invalid cases`,
    `libs/eslint-plugin/src/lib/rules/${rule}.spec.ts`,
    `The rule's tests, in ESLint's RuleTester format: every case it accepts, and every case it reports, with the expected message.`,
  );

export const demos = {
  // @rx-angular/template
  'rx-let-essentials': live(
    'rxLet: suspense, error and complete',
    'template/rx-let/essentials',
    'template/rx-let/essentials',
    900,
  ),
  'rx-let-basic': live(
    'rxLet: falsy values stay rendered',
    'template/rx-let/basic',
    'template/rx-let/basic',
  ),
  'rx-let-scoping': live(
    'rxLet: one render scope per binding',
    'template/rx-let/scoping',
    'template/rx-let/scoping',
  ),
  'rx-let-error-handling': live(
    'rxLet: handle a failing source',
    'template/rx-let/error-handling',
    'template/rx-let/error-handling',
  ),
  'rx-let-exception-handling': live(
    'rxLet: exceptions while rendering',
    'template/rx-let/exception-handling',
    'template/rx-let/exception-handling',
  ),
  'rx-let-template-bindings': live(
    'rxLet: context templates for an Observable and a signal',
    'template/rx-let/template-bindings',
    'template/rx-let/let-template-binding',
  ),
  'rx-let-template-triggers': live(
    'rxLet: switch templates with triggers',
    'template/rx-let/template-triggers',
    'template/rx-let/template-triggers',
  ),
  'render-callback': live(
    'Render callback: scroll to the new message',
    'template/render-callback',
    'template/render-callback',
    800,
  ),
  'rx-if': live(
    'rxIf: conditions and templates',
    'template/rx-if/essentials',
    'template/rx-if/essentials',
    900,
  ),
  'rx-if-basic': live(
    'rxIf: strategy and renderCallback',
    'template/rx-if/basic',
    'template/rx-if/rx-if-basic.component.ts',
    800,
  ),
  'rx-for-essentials': live(
    'rxFor: trackBy, context variables and live updates',
    'template/rx-for/essentials',
    'template/rx-for/essentials',
    900,
  ),
  'rx-for-list-actions': live(
    'rxFor: insert, move, remove and update with trackBy',
    'template/rx-for/list-actions',
    'template/rx-for/list-actions',
    900,
  ),
  'rx-for-nested-lists': live(
    'rxFor: nested lists with select()',
    'template/rx-for/nested-lists',
    'template/rx-for/nested-lists',
    760,
  ),
  'rx-for-error-handling': live(
    'rxFor: when the source errors',
    'template/rx-for/error-handling',
    'template/rx-for/error-handling',
    760,
  ),
  'rx-for-route-change': live(
    'rxFor vs @for on a route change',
    'template/rx-for/route-change',
    'template/rx-for/route-change',
    820,
  ),
  'rx-virtual-for-essentials': live(
    'rxVirtualFor: 10,000 rows, three scroll strategies',
    'template/rx-virtual-for/essentials',
    'template/rx-virtual-for/essentials',
    800,
  ),
  'rx-virtual-for-showcase': live(
    'rxVirtualFor and cdkVirtualFor side by side',
    'template/rx-virtual-for/showcase',
    'template/rx-virtual-for',
    720,
  ),
  'rx-virtual-for-custom-scroll': live(
    'rxVirtualFor in a custom scroll element',
    'template/rx-virtual-for/custom-scroll',
    'template/rx-virtual-for',
    720,
  ),
  'rx-virtual-for-window-scrolling': live(
    'rxVirtualFor with window scrolling',
    'template/rx-virtual-for/window-scrolling',
    'template/rx-virtual-for',
    720,
  ),
  'rx-virtual-for-reverse-infinite-scroll': live(
    'rxVirtualFor: reverse infinite scroll',
    'template/rx-virtual-for/reverse-infinite-scroll',
    'template/rx-virtual-for',
    720,
  ),
  'rx-virtual-for-scroll-to': live(
    'rxVirtualFor: scroll to an item',
    'template/rx-virtual-for/scroll-to',
    'template/rx-virtual-for',
    720,
  ),
  'rx-virtual-for-monkey-test': live(
    'rxVirtualFor: autosize monkey test',
    'template/rx-virtual-for/monkey-test',
    'template/rx-virtual-for',
    720,
  ),
  'rx-virtual-for-crazy-update': live(
    'rxVirtualFor under rapid updates',
    'template/rx-virtual-for/crazy-update',
    'template/rx-virtual-for',
    720,
  ),
  'rx-virtual-view': live(
    'rxVirtualView: content, placeholders and the observer',
    'template/virtual-view/essentials',
    'template/virtual-view',
  ),
  'rx-virtual-view-hydration': {
    ...live(
      'rxVirtualView: enabled and enableAfterHydration',
      'template/virtual-view/essentials',
      'template/virtual-view',
    ),
    params: { scenario: 'hydration' },
  },
  'rx-virtual-view-movies': live(
    'rxVirtualView: a movie grid, on and off',
    'template/virtual-view/cool-example',
    'template/virtual-view',
    1100,
  ),
  'rx-virtual-view-harness': live(
    'rxVirtualView: where the templates go',
    'template/virtual-view/basic-example',
    'template/virtual-view',
    720,
  ),
  'push-essentials': live(
    'Push pipe: strategies and coalescing',
    'template/push/essentials',
    'template/push/essentials',
    800,
  ),
  'push-basic': live(
    'Push pipe: renderCallback',
    'template/push/basic-example',
    'template/push/push-basic.component.ts',
    700,
  ),
  'push-vs-async': live(
    'Push pipe vs. async pipe',
    'template/push/vs-async',
    'template/push/push-vs-async.component.ts',
    900,
  ),
  'strategies-essentials': live(
    'Render strategies: does the page stay responsive?',
    'template/strategies/essentials',
    'template/strategies/essentials',
    800,
  ),
  'strategies-comparison': live(
    'Render strategies compared',
    'template/strategies/comparison',
    'template/strategies/comparison',
    900,
  ),
  'strategies-pixel-priority': live(
    'Concurrent strategies: pixel priority',
    'template/strategies/pixel-priority',
    'template/strategies/pixel-priority',
    640,
  ),
  'ssr-hydration': example(
    'SSR and hydration example app',
    'apps/ssr-hydration',
    'An Angular SSR app that renders lists with rxFor and rxVirtualView and tracks hydration with HydrationTracker. Run it with `nx serve ssr-hydration` and reload a page to watch it hydrate.',
  ),
  'ssr-hydration-tracker': example(
    'Wait for hydration with HydrationTracker',
    'apps/ssr-hydration/src/app/hydration-demo.ts',
    "`HydrationDemo` injects `HydrationTracker` and reads `isFullyHydrated()` in an effect: content that isn't needed for the first paint loads only once the app is hydrated.",
  ),
  'ssr-virtual-view-hydration': example(
    'rxVirtualView with hydration',
    'apps/ssr-hydration/src/app/vv-demo.ts',
    'Virtual views that stay disabled until the app is hydrated, so the server-rendered markup hydrates as it is, and then start rendering only what is in the viewport.',
  ),
  'scheduled-hydration': example(
    'Scheduled hydration example app',
    'apps/ssr-hydration/src/app/scheduled',
    'A server-rendered catalog that hydrates one task at a time with `provideScheduledHydration()`, next to control pages without it. Run it with `nx serve ssr-hydration` and open a page under `/scheduled` with a full page load.',
  ),

  // @rx-angular/state
  'rx-state': live(
    'rxState: connect, set and signals',
    'state/signal-state',
    'state/signal-state',
    740,
  ),
  'cdk-strategy-provider': live(
    'RxStrategyProvider: schedule() work between frames',
    'cdk/strategy-provider',
    'cdk/strategy-provider',
  ),
  'cdk-schedule-task': live(
    'rxScheduleTask: priority, delay and cancel',
    'cdk/schedule-task',
    'cdk/schedule-task',
    640,
  ),
  'rx-state-class': live(
    'RxState class: connect, set, signal and hold',
    'state/rx-state-class',
    'state/rx-state-class',
    640,
  ),
  'state-selections': live(
    'Selections: which subscriptions emit',
    'state/selections',
    'state/selections',
    1100,
  ),
  'rx-actions': live(
    'rxActions: dispatch, stream and on*',
    'state/rx-actions',
    'state/rx-actions',
    780,
  ),
  'rx-effects': live(
    'rxEffects: side effects that clean up',
    'state/rx-effects',
    'state/rx-effects',
    700,
  ),
  'tutorial-setup': live(
    'Tutorial: set up RxState',
    'tutorials/basics/setup',
    'tutorials/basics/1-setup',
  ),
  'tutorial-input-bindings': live(
    'Tutorial: input bindings',
    'tutorials/basics/input-bindings',
    'tutorials/basics/2-input-bindings',
  ),
  'tutorial-output-bindings': live(
    'Tutorial: output bindings',
    'tutorials/basics/output-bindings',
    'tutorials/basics/3-output-bindings',
  ),
  'tutorial-global-state': live(
    'Tutorial: global state',
    'tutorials/basics/global-state',
    'tutorials/basics/4-global-state',
  ),
  'tutorial-side-effects': live(
    'Tutorial: side effects',
    'tutorials/basics/side-effects',
    'tutorials/basics/5-side-effects',
  ),
  'tutorial-presenter-pattern': live(
    'Tutorial: presenter pattern',
    'tutorials/basics/presenter-pattern',
    'tutorials/basics/6-presenter-pattern',
  ),
  'tutorial-solution': live(
    'Tutorial: the finished component',
    'tutorials/basics/solution',
    'tutorials/basics/solution',
  ),
  'counter-rx-state-in-the-view': live(
    'Dynamic counter: RxState in the view',
    'integrations/dynamic-counter/rx-state-in-the-view',
    'integrations/dynamic-counter/rx-state-in-the-view',
  ),
  'counter-rx-state-as-presenter': live(
    'Dynamic counter: RxState as presenter',
    'integrations/dynamic-counter/rx-state-as-presenter',
    'integrations/dynamic-counter/rx-state-as-presenter',
  ),
  'counter-rx-state-and-subjects': live(
    'Dynamic counter: RxState and subjects',
    'integrations/dynamic-counter/rx-state-and-subjects',
    'integrations/dynamic-counter/rx-state-and-subjects',
  ),
  'counter-rx-state-and-reactive-forms': live(
    'Dynamic counter: RxState and reactive forms',
    'integrations/dynamic-counter/rx-state-and-reactive-forms',
    'integrations/dynamic-counter/rx-state-and-reactive-forms',
  ),
  'pokemon-pagination': live(
    'Pokémon API with pagination',
    'integrations/pokemon-pagination',
    'integrations/pokemon-pagination',
    720,
  ),

  // @rx-angular/cdk
  'cdk-transformations': live(
    'Transformations: immutable array and object updates',
    'cdk/transformations',
    'cdk/transformations',
    720,
  ),
  'cdk-extract': transformation('extract'),
  'cdk-insert': transformation('insert'),
  'cdk-remove': transformation('remove'),
  'cdk-to-dictionary': transformation('toDictionary'),
  'cdk-update': transformation('update'),
  'cdk-upsert': transformation('upsert'),
  'cdk-delete-prop': transformation('deleteProp'),
  'cdk-dictionary-to-array': transformation('dictionaryToArray'),
  'cdk-patch': transformation('patch'),
  'cdk-set-prop': transformation('setProp'),
  'cdk-slice': transformation('slice'),
  'cdk-toggle': transformation('toggle'),
  'cdk-coercing': live(
    'Coercing: a value or an Observable',
    'cdk/coercing',
    'cdk/coercing',
    730,
  ),
  'cdk-notifications': live(
    'Notifications: rxMaterialize',
    'cdk/notifications',
    'cdk/notifications',
    610,
  ),

  // Concepts
  'concept-coalescing': live(
    'coalesceWith: one value per window',
    'concepts/coalescing',
    'concepts/coalescing',
  ),
  'concept-view-vs-embedded-view': live(
    'Component view vs. embedded view',
    'concepts/view-vs-embedded-view',
    'concepts/view-vs-embedded-view',
  ),
  'concept-nested-vs-injected': live(
    'Nested vs. projected components',
    'concepts/nested-vs-injected',
    'concepts/nested-vs-injected',
  ),
  'concept-passing-values': live(
    'Passing values: a value or a signal',
    'concepts/passing-values',
    'concepts/passing-values',
  ),
  'concept-projected-views': live(
    'Projected views: who checks projected content',
    'concepts/projected-views',
    'concepts/projected-views',
  ),

  // @rx-angular/isr
  'ssr-isr': example(
    'ISR example app',
    'apps/ssr-isr',
    'An Angular SSR app with ISR: a static page, a dynamic page revalidated every 10 seconds, and on-demand invalidation. Build it with `nx build ssr-isr` and run its server.',
  ),
  'isr-server': example(
    'server.ts of the ISR example app',
    'apps/ssr-isr/server.ts',
    'Creates the `ISRHandler`, serves pages from the cache with `serveFromCache`, renders and caches the others with `render`, and exposes the invalidation endpoint.',
  ),
  'isr-routes': example(
    'Routes with a revalidate time',
    'apps/ssr-isr/src/app/app.routes.ts',
    'The dynamic route sets `data: { revalidate: 10 }`, so its cached page is rendered again at most every 10 seconds; the static route is cached until invalidated.',
  ),
  'isr-invalidate': example(
    'An invalidation endpoint',
    'apps/ssr-isr/server.ts',
    'The example server routes `POST /api/invalidate` to `isr.invalidate(req, res)`, which checks the `invalidateSecretToken` set on the `ISRHandler`.',
  ),
  'isr-modify-html': example(
    'Transform cached HTML with modifyGeneratedHtml',
    'apps/ssr-isr/server.ts',
    "The example server's `customModifyGeneratedHtml` rewrites part of every page before it's cached and appends a comment with the time it was generated.",
  ),
  'isr-in-memory-cache-handler': example(
    'InMemoryCacheHandler, the default cache handler',
    'libs/isr/server/src/cache-handlers/in-memory-cache-handler.ts',
    'The cache handler ISR uses by default: a `CacheHandler` backed by a `Map`, and the smallest complete implementation of the interface to start from.',
  ),
  'isr-filesystem-cache-handler': example(
    'FileSystemCacheHandler',
    'libs/isr/server/src/cache-handlers/filesystem-cache-handler.ts',
    'A `CacheHandler` that stores pages on disk and can seed the cache with prerendered pages.',
  ),

  // @rx-angular/rebundle
  'rebundle-demo': example(
    'Rebundle example app',
    'apps/rebundle-demo',
    'An Angular app built through the rebundle plugin, with generated lazy routes of 0 to 500 components each. Build it with `nx build rebundle-demo` and compare its chunks with and without the plugin.',
  ),
  'rebundle-setup': example(
    'The plugin in a build target',
    'apps/rebundle-demo/project.json',
    "The example app's `build` target loads rebundle through the `plugins` option of `@nx/angular:application`.",
  ),
  'rebundle-strategies-config': example(
    'Merge strategies, configured and applied',
    'libs/rebundle/src/core/merge-strategy/merge-strategy-factory.spec.ts',
    'Tests that apply the default reachability strategy, a static closure strategy and a common strategy to a chunk graph, and show the chunks each one merges.',
  ),
  'rebundle-common': example(
    'Common strategy: worked examples',
    'libs/rebundle/src/core/merge-strategy/common-strategy.spec.ts',
    'Tests that build a chunk graph, apply the common strategy and show the merge group it creates from the static closures of the selected entry points.',
  ),
  'rebundle-reachability': example(
    'Reachability strategy: worked examples',
    'libs/rebundle/src/core/merge-strategy/reachability-strategy.spec.ts',
    'Tests that build a chunk graph with lazy entry points and shared chunks, and show which chunks each entry point owns.',
  ),
  'rebundle-static-closure': example(
    'Static closure strategy: worked examples',
    'libs/rebundle/src/core/merge-strategy/static-closure-strategy.spec.ts',
    "Tests that build a chunk graph and show the merge group of an entry point's static closure, leaving its dynamic imports out.",
  ),

  // @rx-angular/speculative-link
  'speculative-link-essentials': live(
    'speculativeLink: load a route before the click',
    'speculative-link/essentials',
    'speculative-link/essentials',
    700,
  ),
  'speculative-link-setup': example(
    'The router feature in main.ts',
    'apps/demos/src/main.ts',
    'The demos app passes `withSpeculativeLinkPreloading()` to `provideRouter()`, which registers the preloading strategy for all its routes.',
  ),
  'speculative-link-routes': example(
    'Routes with preResolve and preload: false',
    'apps/demos/src/app/features/speculative-link/essentials/pages.ts',
    'The lazy routes of the demo. Each one declares a `preResolve` that asks a caching store for the data of its page, and two of them set `preload: false`.',
  ),

  // @rx-angular/eslint-plugin
  'eslint-no-explicit-change-detection-apis': eslintRule(
    'no-explicit-change-detection-apis',
  ),
  'eslint-no-rxstate-imperative-in-reactive': eslintRule(
    'no-rxstate-imperative-in-reactive',
  ),
  'eslint-no-rxstate-subscriptions-outside-constructor': eslintRule(
    'no-rxstate-subscriptions-outside-constructor',
  ),
  'eslint-no-zone-critical-browser-apis': eslintRule(
    'no-zone-critical-browser-apis',
  ),
  'eslint-no-zone-critical-lodash-apis': eslintRule(
    'no-zone-critical-lodash-apis',
  ),
  'eslint-no-zone-critical-rxjs-creation-apis': eslintRule(
    'no-zone-critical-rxjs-creation-apis',
  ),
  'eslint-no-zone-critical-rxjs-operators': eslintRule(
    'no-zone-critical-rxjs-operators',
  ),
  'eslint-no-zone-critical-rxjs-schedulers': eslintRule(
    'no-zone-critical-rxjs-schedulers',
  ),
  'eslint-no-zone-run-apis': eslintRule('no-zone-run-apis'),
  'eslint-prefer-no-layout-sensitive-apis': eslintRule(
    'prefer-no-layout-sensitive-apis',
  ),
  'eslint-prefer-no-lodash-clone-deep': eslintRule(
    'prefer-no-lodash-clone-deep',
  ),
  'eslint-prefer-no-lodash-is-equal': eslintRule('prefer-no-lodash-is-equal'),
} satisfies Record<string, DemoEntry>;

export type DemoId = keyof typeof demos;
