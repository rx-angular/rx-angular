import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { RxStrategyProvider } from '@rx-angular/cdk/render-strategies';
import { rxEffects } from '@rx-angular/state/effects';
import {
  AutoSizeVirtualScrollStrategy,
  RxVirtualFor,
  RxVirtualScrollViewportComponent,
} from '@rx-angular/template/virtual-scrolling';
import { EMPTY, interval, Subject, switchMap } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { RemountDirective } from '../../../../shared/remount/remount.directive';
import { VF_DEMO_STYLES } from './vf-demo-kit';

interface Row {
  id: number;
  title: string;
  value: number;
  /** Every fourth row has a longer text, so the rows differ in height. */
  body: string | null;
}

const ROW_COUNT = 200;
/** When the first render is still running, see the constructor. */
const REMOVE_AFTER = 350;
const CHURN_INTERVAL = 16;

const TITLES = ['Valve', 'Sensor', 'Relay', 'Beacon', 'Gauge', 'Pump'];
const BODY =
  'Reading taken every second. The value changes on every update, the row height stays the same.';

function makeRows(): Row[] {
  return Array.from({ length: ROW_COUNT }, (_, id) => ({
    id,
    title: `${TITLES[id % TITLES.length]} ${id}`,
    value: 50,
    body: id % 4 === 0 ? BODY : null,
  }));
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RAPID_UPDATES_CODE = `@Component({
  imports: [
    RxVirtualScrollViewportComponent,
    RxVirtualFor,
    AutoSizeVirtualScrollStrategy,
  ],
  template: \`
    <rx-virtual-scroll-viewport autosize [tombstoneSize]="48">
      <div
        class="row"
        *rxVirtualFor="
          let row of rows;
          trackBy: 'id';
          strategy: 'normal';
          renderCallback: rendered$
        "
      >
        {{ row.title }} {{ row.value }}
      </div>
    </rx-virtual-scroll-viewport>
  \`,
})
export class RapidUpdatesComponent {
  readonly rows = signal(makeRows(200));
  // emits once per finished render, not once per update
  readonly rendered$ = new Subject<Row[]>();

  constructor() {
    // remove every second row while the first render is still running
    setTimeout(() => {
      this.rows.update((rows) => rows.filter((row) => row.id % 2 === 0));
    }, 350);
  }

  // called every 16 ms while churning: a new value for every row
  churn() {
    this.rows.update((rows) =>
      rows.map((row) => ({ ...row, value: Math.random() * 100 })),
    );
  }
}`;

@Component({
  selector: 'rxa-virtual-for-crazy-update',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RemountDirective,
    DecimalPipe,
    RxVirtualFor,
    RxVirtualScrollViewportComponent,
    AutoSizeVirtualScrollStrategy,
    CodeHighlightComponent,
    DocsLinkComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-virtual-for"
      source="apps/demos/src/app/features/template/rx-virtual-for/virtual-rendering"
    />

    <h2>rxVirtualFor under rapid updates</h2>
    <p class="text-muted">
      {{ rowCount }} rows of different heights in an autosize viewport, with a
      source that changes faster than the list can render. On load, every second
      row is removed {{ removeAfter }} ms in, while the first render is still
      running. Start the churn to replace every row each {{ churnInterval }} ms.
      Notice that only about one screen of rows is in the DOM however often the
      source changes, each render works on the latest list, and the rows never
      overlap or leave gaps.
    </p>

    <div class="card p-3 mb-3">
      <div class="vf-toolbar">
        <div class="actions">
          <button
            type="button"
            class="btn btn-sm"
            [class.btn-primary]="churning()"
            [class.btn-outline-primary]="!churning()"
            [attr.aria-pressed]="churning()"
            (click)="churning.set(!churning())"
          >
            {{ churning() ? 'Stop churn' : 'Start churn' }}
          </button>
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            (click)="removeHalf()"
          >
            Remove every second row
          </button>
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            (click)="replay()"
          >
            Replay the load
          </button>
        </div>
        <label class="field">
          Render strategy
          <select
            class="rxa-demo-input"
            (change)="strategy.set($any($event.target).value)"
          >
            @for (name of strategyNames; track name) {
              <option [value]="name" [selected]="name === strategy()">
                {{ name }}
              </option>
            }
          </select>
        </label>
      </div>

      <dl class="vf-stats">
        <div class="rxa-stat">
          <dt>Updates sent</dt>
          <dd>{{ updates() | number }}</dd>
        </div>
        <div class="rxa-stat vf-stat--accent">
          <dt>Renders finished</dt>
          <dd>{{ renders() | number }}</dd>
        </div>
        <div class="rxa-stat">
          <dt>Rows in the source</dt>
          <dd>{{ rows().length }}</dd>
        </div>
        <div class="rxa-stat">
          <dt>Rows in the DOM</dt>
          <dd>{{ domRows() }}</dd>
        </div>
      </dl>

      <div class="rxa-viewport-card list">
        <ng-container *rxaRemount="run()">
          <rx-virtual-scroll-viewport autosize [tombstoneSize]="48">
            <div
              class="vrow vrow--auto"
              *rxVirtualFor="
                let row of rows;
                trackBy: 'id';
                strategy: strategy();
                renderCallback: rendered$
              "
            >
              <span class="vrow__id">#{{ row.id }}</span>
              <span class="vrow__line">
                <span class="vrow__title">{{ row.title }}</span>
                <span class="value">{{ row.value | number: '1.2-2' }}</span>
              </span>
              @if (row.body) {
                <span class="vrow__body">{{ row.body }}</span>
              }
            </div>
          </rx-virtual-scroll-viewport>
        </ng-container>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="rapid-updates.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    VF_DEMO_STYLES,
    `
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
      .field select {
        min-width: 9rem;
        min-height: 32px;
        padding: 0.3rem 0.5rem;
        font-size: 0.85rem;
      }
      .list {
        position: relative;
        height: 400px;
      }
      .vrow__line {
        display: flex;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .value {
        line-height: 1.5rem;
        font-family: var(--rxa-mono);
        font-size: 0.82rem;
        font-variant-numeric: tabular-nums;
        text-align: right;
      }
    `,
  ],
})
export class VirtualForCrazyUpdateComponent {
  protected readonly exampleCode = RAPID_UPDATES_CODE;
  protected readonly rowCount = ROW_COUNT;
  protected readonly removeAfter = REMOVE_AFTER;
  protected readonly churnInterval = CHURN_INTERVAL;
  protected readonly strategyNames = inject(RxStrategyProvider).strategyNames;

  protected readonly rows = signal<Row[]>(makeRows());
  protected readonly rendered$ = new Subject<Row[]>();
  protected readonly strategy = signal('normal');
  protected readonly churning = signal(false);
  /** Bumped by "Replay the load": a new viewport renders from scratch. */
  protected readonly run = signal(0);

  /** The first list counts as an update too. */
  protected readonly updates = signal(1);
  protected readonly renders = signal(0);
  protected readonly domRows = signal(0);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private removeTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.scheduleRemoveHalf();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.removeTimer));

    rxEffects(({ register }) => {
      register(this.rendered$, () => {
        this.renders.update((count) => count + 1);
        this.domRows.set(
          this.host.nativeElement.querySelectorAll('.vrow').length,
        );
      });
      register(
        toObservable(this.churning).pipe(
          switchMap((on) => (on ? interval(CHURN_INTERVAL) : EMPTY)),
        ),
        () => this.churn(),
      );
    });
  }

  removeHalf(): void {
    this.setRows(this.rows().filter((_, index) => index % 2 === 0));
  }

  replay(): void {
    this.churning.set(false);
    this.rows.set(makeRows());
    this.updates.set(1);
    this.renders.set(0);
    this.run.update((run) => run + 1);
    this.scheduleRemoveHalf();
  }

  private scheduleRemoveHalf(): void {
    clearTimeout(this.removeTimer);
    this.removeTimer = setTimeout(() => this.removeHalf(), REMOVE_AFTER);
  }

  private churn(): void {
    this.setRows(
      this.rows().map((row) => ({ ...row, value: Math.random() * 100 })),
    );
  }

  private setRows(rows: Row[]): void {
    this.rows.set(rows);
    this.updates.update((count) => count + 1);
  }
}
