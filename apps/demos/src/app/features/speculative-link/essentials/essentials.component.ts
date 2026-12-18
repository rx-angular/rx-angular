import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  output,
  signal,
} from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { SpeculativeLink } from '@rx-angular/speculative-link';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';
import { CHUNK_MS, DATA_MS, PAGES, PageStore } from './pages';

const BASE = '/speculative-link/essentials/';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const EXAMPLE_CODE = `// app.config.ts: preload the routes of visible links
export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, withSpeculativeLinkPreloading())],
};

// app.routes.ts
export const routes: Routes = [
  {
    path: 'orders',
    loadComponent: () => import('./orders.component'),
    data: {
      // runs when a link to the route enters the viewport
      preResolve: (() => inject(OrdersStore).prefetch()) satisfies PreResolveFn,
    },
  },
  {
    path: 'reports',
    loadComponent: () => import('./reports.component'),
    data: { preload: false }, // loads on navigation only
  },
];

// nav.component.ts
@Component({
  imports: [RouterLink, SpeculativeLink],
  template: \`
    <a routerLink="/orders" speculativeLink="/orders">Orders</a>
    <a routerLink="/reports" speculativeLink="/reports">Reports</a>
  \`,
})
export class NavComponent {}`;

/**
 * Reports whether its element is in the viewport, with the options the
 * library's own observer uses: the browser viewport, 10% of the element.
 */
@Directive({ selector: '[rxaInViewport]' })
export class InViewportDirective {
  readonly rxaInViewport = output<boolean>();

  constructor() {
    const observer = new IntersectionObserver(
      (entries) => this.rxaInViewport.emit(entries.at(-1)!.isIntersecting),
      { threshold: 0.1 },
    );
    observer.observe(inject(ElementRef).nativeElement);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }
}

/**
 * Links to lazy routes in a scrolling list. A link that enters the viewport
 * loads the chunk of its route and runs the route's preResolve, so a click on
 * it shows the page at once. Reload the page to start over: a loaded route
 * stays loaded.
 */
@Component({
  selector: 'rxa-speculative-link-essentials',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RouterOutlet,
    SpeculativeLink,
    InViewportDirective,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/speculative-link"
      source="apps/demos/src/app/features/speculative-link/essentials"
    />

    <h2>speculativeLink: load a route before the click</h2>
    <p class="text-muted">
      Every link leads to a lazy route. Here its chunk takes
      {{ chunkMs }} ms to load and its data {{ dataMs }} ms, as on a slow
      network. Scroll the list: a link that enters the viewport loads both, and
      a click on it shows the page at once. The routes with
      <code>preload: false</code> load on the click.
    </p>

    @if (saveData) {
      <p class="alert alert-warning">
        Your browser asks to save data or reports a 2G connection, so nothing
        preloads here.
      </p>
    }

    <ol class="flow" aria-label="What happens to a link">
      <li><b>1</b> The link enters the viewport</li>
      <li><b>2</b> The router loads the chunk of its route</li>
      <li><b>3</b> Meanwhile, <code>preResolve</code> fetches the data</li>
      <li><b>4</b> A click shows the page at once</li>
    </ol>

    <div class="rxa-demo-columns mb-3">
      <div class="card p-3">
        <h3 class="rxa-demo-section-title">Links</h3>
        <nav class="list" aria-label="Pages">
          @for (page of pages; track page.id) {
            <a
              class="link"
              [routerLink]="page.id"
              [speculativeLink]="base + page.id"
              (rxaInViewport)="seen(page.id, $event)"
              (click)="store.clicked(page.id)"
            >
              <span class="name">
                {{ page.title }}
                @if (page.preload === false) {
                  <code>preload: false</code>
                }
              </span>
              <span class="steps">
                <span [class.on]="visible()[page.id]">1 in viewport</span>
                <span [attr.data-state]="store.chunk()[page.id]">2 chunk</span>
                <span [attr.data-state]="store.data()[page.id]">3 data</span>
              </span>
            </a>
          }
        </nav>
      </div>

      <div class="card p-3">
        <h3 class="rxa-demo-section-title">Page</h3>
        <div class="outlet" aria-live="polite">
          <router-outlet #outlet="outlet" />
          @if (!outlet.isActivated && !store.opened()) {
            <p class="text-muted mb-0">Click a link to open its page.</p>
          }
        </div>
        @if (store.opened(); as opened) {
          <p class="result" [class.slow]="!opened.warm">
            Shown after <b>{{ opened.ms }} ms</b>.
            {{
              opened.warm
                ? 'The chunk and the data were loaded before the click.'
                : 'The click had to wait for the chunk and the data.'
            }}
          </p>
        }
        <h3 class="rxa-demo-section-title">Log</h3>
        <ul class="log">
          @for (entry of store.log(); track $index) {
            <li>
              <span>{{ seconds(entry.at) }}</span>
              <code>/{{ entry.page }}</code> {{ entry.text }}
            </li>
          } @empty {
            <li class="text-muted">Nothing loaded yet.</li>
          }
        </ul>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="app.config.ts, app.routes.ts" [code]="code" />
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    .flow {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0 0 1rem;
      padding: 0;
      list-style: none;
      font-size: 0.8rem;
    }
    .flow li {
      flex: 1 1 150px;
      padding: 0.5rem 0.65rem;
      border: 1px solid var(--rxa-border);
      border-radius: var(--rxa-radius-sm);
      background: var(--rxa-surface-2);
    }
    .flow b,
    .steps span {
      font-variant-numeric: tabular-nums;
    }
    .flow b {
      margin-right: 0.25rem;
      color: var(--rxa-brand);
    }
    .list {
      height: 264px;
      overflow-y: auto;
      border: 1px solid var(--rxa-border);
      border-radius: var(--rxa-radius-sm);
      background: var(--rxa-surface-2);
    }
    .link {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      padding: 0.65rem 0.75rem;
      border-bottom: 1px solid var(--rxa-border);
      color: var(--rxa-text);
      text-decoration: none;
    }
    .link:hover,
    .link:focus-visible {
      background: var(--rxa-surface-3);
    }
    .name {
      font-weight: 600;
    }
    .name code {
      margin-left: 0.35rem;
      font-size: 0.7rem;
      font-weight: 400;
    }
    .steps {
      display: flex;
      flex-wrap: wrap;
      gap: 0.3rem;
    }
    .steps span {
      padding: 0.1rem 0.5rem;
      border: 1px solid var(--rxa-border);
      border-radius: var(--rxa-radius-pill);
      color: var(--rxa-text-muted);
      font-size: 0.7rem;
      transition:
        background-color 0.2s,
        color 0.2s;
    }
    .steps .on,
    .steps [data-state='ready'] {
      border-color: transparent;
      background: var(--rxa-success-bg);
      color: var(--rxa-success);
    }
    .steps [data-state='loading'] {
      border-color: transparent;
      background: var(--rxa-warn-bg);
      color: var(--rxa-warn);
    }
    .outlet {
      min-height: 3.6rem;
    }
    .result {
      margin: 0.5rem 0 1rem;
      padding: 0.5rem 0.65rem;
      border-radius: var(--rxa-radius-sm);
      background: var(--rxa-success-bg);
      font-size: 0.85rem;
    }
    .result.slow {
      background: var(--rxa-warn-bg);
    }
    .log {
      height: 132px;
      margin: 0;
      padding: 0;
      overflow-y: auto;
      list-style: none;
      font-size: 0.75rem;
    }
    .log li {
      padding: 0.15rem 0;
    }
    .log span {
      display: inline-block;
      min-width: 3.2rem;
      color: var(--rxa-text-muted);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class SpeculativeLinkEssentialsComponent {
  protected readonly store = inject(PageStore);

  protected readonly pages = PAGES;
  protected readonly base = BASE;
  protected readonly chunkMs = CHUNK_MS;
  protected readonly dataMs = DATA_MS;
  protected readonly code = EXAMPLE_CODE;
  protected readonly visible = signal<Record<string, boolean>>({});

  /** By default, the library loads nothing under these conditions. */
  protected readonly saveData = (() => {
    const connection = (navigator as { connection?: any }).connection;
    return !!(
      connection?.saveData || connection?.effectiveType?.includes('2g')
    );
  })();

  protected seen(page: string, visible: boolean): void {
    this.visible.update((all) => ({ ...all, [page]: visible }));
    if (visible) {
      this.store.note(page, 'link entered the viewport');
    }
  }

  protected seconds(ms: number): string {
    return `${(ms / 1000).toFixed(1)} s`;
  }
}
