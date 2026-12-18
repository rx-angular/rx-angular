import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { ListRoute, RouteRenderMeter } from './route-rows';

type Tab = ListRoute | 'empty';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const ROUTE_CHANGE_CODE = `// Both routes read the row count from the URL: /native;count=5000
const rows$ = (route: ActivatedRoute) =>
  route.params.pipe(map(({ count }) => createRows(Number(count))));

// @for creates all rows in one go: the route shows when the last row is done.
@Component({
  imports: [InvoiceRowComponent],
  template: \`
    @for (row of rows(); track row.id) {
      <app-invoice-row [row]="row" />
    }
  \`,
})
export class NativeListComponent {
  readonly rows = toSignal(rows$(inject(ActivatedRoute)), { initialValue: [] });
}

// rxFor renders the rows in chunks that fit the frame budget. The route shows
// at once, and leaving it cancels the chunks that are not done yet.
@Component({
  imports: [RxFor, InvoiceRowComponent],
  template: \`
    <app-invoice-row
      *rxFor="let row of rows; trackBy: 'id'; renderCallback: rendered"
      [row]="row"
    />
  \`,
})
export class RxForListComponent {
  readonly rows = toSignal(rows$(inject(ActivatedRoute)), { initialValue: [] });
  // Emits once the last row is in the DOM.
  readonly rendered = new Subject<Row[]>();
}`;

const ROW_COUNTS = [2000, 5000, 10000];

@Component({
  selector: 'rxa-route-change',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RouterOutlet,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  providers: [RouteRenderMeter],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-for"
      source="apps/demos/src/app/features/template/rx-for/route-change"
    />

    <h2>rxFor vs &#64;for on a route change</h2>
    <p class="text-muted">
      Each tab is a child route that renders a list of invoices.
      <code>&#64;for</code> creates every row before the route can show, so the
      page freezes on a large list. <code>*rxFor</code> shows the route at once
      and renders the rows in chunks, and leaving the route early cancels the
      rows it has not rendered yet. Open each tab and compare the numbers.
    </p>

    <div class="card p-3 mb-3">
      <div class="controls">
        <div class="control">
          <span class="caption" id="rows-label">Rows</span>
          <div class="segmented" role="group" aria-labelledby="rows-label">
            @for (count of rowCounts; track count) {
              <button
                class="btn btn-sm"
                [attr.aria-pressed]="rows() === count"
                [class.btn-secondary]="rows() === count"
                [class.btn-outline-secondary]="rows() !== count"
                (click)="setRows(count)"
              >
                {{ count.toLocaleString('en-US') }}
              </button>
            }
          </div>
        </div>
        <nav class="control" aria-labelledby="route-label">
          <span class="caption" id="route-label">Route</span>
          <div class="segmented">
            @for (tab of tabs; track tab.id) {
              <a
                class="btn btn-sm"
                [class.btn-secondary]="active() === tab.id"
                [class.btn-outline-secondary]="active() !== tab.id"
                [attr.aria-current]="active() === tab.id ? 'page' : null"
                [routerLink]="link(tab.id)"
                (click)="navigate(tab.id)"
                >{{ tab.label }}</a
              >
            }
          </div>
        </nav>
      </div>

      <div class="table-wrap">
        <table class="results">
          <caption class="text-muted">
            Measured from your click, in this browser.
          </caption>
          <thead>
            <tr>
              <th scope="col">Route</th>
              <th scope="col" class="num">Rows</th>
              <th scope="col" class="num">Route shown</th>
              <th scope="col" class="num">All rows rendered</th>
              <th scope="col" class="num">Longest frame</th>
            </tr>
          </thead>
          <tbody>
            @for (tab of listTabs; track tab.id) {
              <tr>
                <th scope="row">{{ tab.label }}</th>
                @if (meter.results()[tab.id]; as result) {
                  <td class="num">{{ result.rows.toLocaleString('en-US') }}</td>
                  <td class="num">{{ ms(result.shown) }}</td>
                  <td class="num">{{ ms(result.done) }}</td>
                  <td class="num" [class.slow]="result.longestFrame > 50">
                    {{ ms(result.longestFrame) }}
                  </td>
                } @else {
                  <td class="num text-muted" colspan="4">Open the tab</td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>

      <p class="status" aria-live="polite">
        @if (meter.running()) {
          Rendering… Switch to <em>Empty</em> to leave the route early.
        } @else if (meter.leftEarly(); as left) {
          You left the <code>*rxFor</code> route after
          {{ left.rendered.toLocaleString('en-US') }} of
          {{ left.rows.toLocaleString('en-US') }} rows. rxFor cancelled the
          rest.
        } @else {
          A frame longer than 50 ms is a freeze you can feel.
        }
      </p>

      <div class="viewport" #viewport>
        <router-outlet />
        @if (active() === 'empty') {
          <p class="text-muted empty">
            No list on this route. Open <em>&#64;for</em> or <em>*rxFor</em>.
          </p>
        }
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="invoice-lists.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .controls {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem 1.5rem;
      }
      .control {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 0;
      }
      .caption {
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
      .segmented {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
      }
      .table-wrap {
        margin-top: 0.75rem;
        overflow-x: auto;
      }
      .results {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.875rem;
        caption-side: bottom;
      }
      .results caption {
        padding-top: 0.35rem;
        font-size: 0.8rem;
      }
      .results th,
      .results td {
        padding: 0.35rem 0.5rem;
        border-bottom: 1px solid var(--rxa-border);
        text-align: left;
      }
      .results thead th {
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
      .results .num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .results .text-muted.num {
        text-align: left;
      }
      .slow {
        color: var(--rxa-danger);
        font-weight: 600;
      }
      .status {
        margin: 0.6rem 0;
        min-height: 2.6em;
        font-size: 0.875rem;
      }
      .viewport {
        container-type: inline-size;
        height: 18rem;
        overflow: auto;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
      }
      .empty {
        margin: 1rem;
      }
    `,
  ],
})
export class RouteChangeComponent {
  protected readonly exampleCode = ROUTE_CHANGE_CODE;
  protected readonly rowCounts = ROW_COUNTS;
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'empty', label: 'Empty' },
    { id: 'native', label: '@for' },
    { id: 'rx-for', label: '*rxFor' },
  ];
  protected readonly listTabs = this.tabs.filter(
    (tab): tab is { id: ListRoute; label: string } => tab.id !== 'empty',
  );

  protected readonly meter = inject(RouteRenderMeter);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly viewport =
    viewChild.required<ElementRef<HTMLElement>>('viewport');

  protected readonly rows = signal(5000);
  protected readonly active = signal<Tab>(this.tabFromUrl(this.router.url));

  constructor() {
    // Load both routes up front, so the timing does not include a download.
    import('./routed-ng-for.component');
    import('./routed-rx-for.component');

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) =>
        this.active.set(this.tabFromUrl(event.urlAfterRedirects)),
      );
    inject(DestroyRef).onDestroy(() => this.meter.stop());
  }

  protected link(tab: Tab): unknown[] {
    return tab === 'empty' ? ['./'] : [tab, { count: this.rows() }];
  }

  protected navigate(tab: Tab): void {
    const count = Number(/;count=(\d+)/.exec(this.router.url)?.[1]);
    if (tab === this.active() && (tab === 'empty' || count === this.rows())) {
      // Same URL: the router does nothing, so there is nothing to measure.
      return;
    }
    const rendered =
      this.viewport().nativeElement.querySelector('.route-rows')
        ?.childElementCount ?? 0;
    this.meter.start(tab, tab === 'empty' ? 0 : this.rows(), rendered);
  }

  protected setRows(count: number): void {
    this.rows.set(count);
    const tab = this.active();
    if (tab !== 'empty') {
      // Render the open route again with the new row count.
      this.navigate(tab);
      this.router.navigate(this.link(tab), { relativeTo: this.route });
    }
  }

  protected ms(value: number): string {
    return `${Math.round(value).toLocaleString('en-US')} ms`;
  }

  private tabFromUrl(url: string): Tab {
    const last = url.split('?')[0].split('/').pop() ?? '';
    return last.startsWith('native')
      ? 'native'
      : last.startsWith('rx-for')
        ? 'rx-for'
        : 'empty';
  }
}
