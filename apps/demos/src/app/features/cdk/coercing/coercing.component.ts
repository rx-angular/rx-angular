import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { coerceAllFactory } from '@rx-angular/cdk/coercing';
import { interval, map, Observable, tap } from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const COERCING_CODE = `export class PriceComponent {
  // next() takes a number or an Observable of numbers
  private readonly price = coerceAllFactory<number>();

  // values$ is one stream of distinct numbers
  readonly current = toSignal(this.price.values$);

  // a live price feed: 100, 101, 102, … one a second
  private readonly price$ = interval(1000).pipe(map((i) => 100 + i));

  sendNumber(value: number) {
    this.price.next(value);
  }

  sendFeed() {
    this.price.next(this.price$);
  }
}`;

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const UNDER_THE_HOOD_CODE = `// coerceAllFactory() pipes a Subject through coerceDistinctWith():
const input$ = new Subject<Observable<number> | number>();
const values$ = input$.pipe(coerceDistinctWith());

// coerceDistinctWith() runs these steps:
input$.pipe(
  map(coerceObservable), // 10 becomes of(10), an Observable stays as it is
  distinctUntilChanged(), // the same Observable twice in a row is dropped
  switchAll(), // only the latest source stays subscribed
  distinctUntilChanged(), // a value equal to the last one is dropped
);`;

interface LogEntry {
  id: number;
  kind: 'in' | 'out';
  text: string;
}

/**
 * coerceAllFactory() turning numbers and Observables of numbers, pushed into
 * the same next(), into one stream of distinct values.
 */
@Component({
  selector: 'rxa-coercing-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/cdk/reference/coercing"
      source="apps/demos/src/app/features/cdk/coercing"
    />

    <h2>Coercing: a value or an Observable</h2>
    <p class="text-muted">
      A price that can be set to a plain number or to an Observable of numbers.
      Both go into the same <code>next()</code> of
      <code>coerceAllFactory()</code>, and <code>values$</code> stays one stream
      of distinct numbers. Compare the <code>next()</code> calls in the log with
      what <code>values$</code> emits.
    </p>

    <div class="card p-3 mb-3">
      <div class="readout">
        <div class="stat">
          <span class="label"><code>values$</code>, latest value</span>
          <span class="value">{{ current() ?? 'none yet' }}</span>
        </div>
        <div class="stat">
          <span class="label"><code>next()</code> calls</span>
          <span class="value">{{ calls() }}</span>
        </div>
        <div class="stat">
          <span class="label"><code>values$</code> emissions</span>
          <span class="value">{{ emissions() }}</span>
        </div>
      </div>

      <div class="controls">
        <div class="group">
          <span class="caption">A static value</span>
          <div class="rxa-demo-controls">
            <button class="btn btn-outline-primary" (click)="sendNumber(10)">
              next(10)
            </button>
            <button class="btn btn-outline-primary" (click)="sendNumber(20)">
              next(20)
            </button>
          </div>
        </div>
        <div class="group">
          <span class="caption">An Observable</span>
          <div class="rxa-demo-controls">
            <button class="btn btn-primary" (click)="sendFeed()">
              next(price$)
            </button>
          </div>
        </div>
      </div>

      <p class="hint text-muted small">
        Try <b>next(10)</b> twice: the second call emits nothing, because 10
        equals the last value. Then <b>next(price$)</b> starts the feed, a
        second <b>next(price$)</b> is ignored (same Observable), and
        <b>next(20)</b> unsubscribes the feed.
      </p>
    </div>

    <div class="card p-3 mb-3">
      <div class="log-head">
        <h3 class="rxa-demo-section-title mb-0">Log, newest first</h3>
        <button
          class="btn btn-sm btn-outline-secondary"
          [disabled]="!log().length"
          (click)="clear()"
        >
          Clear
        </button>
      </div>
      @if (log().length) {
        <ol class="log">
          @for (entry of log(); track entry.id) {
            <li>
              <span
                class="badge"
                [class.bg-info]="entry.kind === 'in'"
                [class.bg-success]="entry.kind === 'out'"
              >
                {{ entry.kind === 'in' ? 'next()' : 'values$' }}
              </span>
              <span>{{ entry.text }}</span>
            </li>
          }
        </ol>
      } @else {
        <p class="text-muted mb-0">
          Every <code>next()</code> call and every value of
          <code>values$</code> shows up here.
        </p>
      }
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="price.component.ts" [code]="exampleCode" />
      <rxa-code
        title="What coerceAllFactory() does"
        [code]="underTheHoodCode"
      />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .readout {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
        margin-bottom: 1rem;
      }
      .readout > * {
        min-width: 0;
      }
      .stat {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        padding: 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .value {
        font-size: clamp(1.25rem, 5vw, 1.75rem);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--rxa-text);
      }
      .label {
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .controls {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
      }
      .group {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 0.35rem;
      }
      .caption {
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
      }
      .hint {
        margin: 1rem 0 0;
      }
      .log-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        margin-bottom: 0.5rem;
      }
      .log {
        list-style: none;
        margin: 0;
        padding: 0;
        max-height: 15rem;
        overflow: auto;
      }
      .log li {
        display: flex;
        align-items: baseline;
        gap: 0.6rem;
        padding: 0.35rem 0;
        border-bottom: 1px solid var(--rxa-border);
        font-size: 0.9rem;
      }
      .log li:last-child {
        border-bottom: none;
      }
      .log .badge {
        flex: none;
        min-width: 4.5rem;
        justify-content: center;
        font-family: var(--rxa-mono);
      }
      rxa-code + rxa-code {
        display: block;
        margin-top: 1rem;
      }
    `,
  ],
})
export class CoercingComponent {
  protected readonly exampleCode = COERCING_CODE;
  protected readonly underTheHoodCode = UNDER_THE_HOOD_CODE;

  private readonly price = coerceAllFactory<number>();
  private readonly price$: Observable<number> = interval(1000).pipe(
    map((i) => 100 + i),
  );

  protected readonly calls = signal(0);
  protected readonly emissions = signal(0);
  protected readonly log = signal<LogEntry[]>([]);
  private nextId = 0;

  // values$ is cold: one subscription feeds both the readout and the log.
  protected readonly current = toSignal(
    this.price.values$.pipe(
      tap((value) => {
        this.emissions.update((n) => n + 1);
        this.addLog('out', `emitted ${value}`);
      }),
    ),
  );

  sendNumber(value: number): void {
    this.calls.update((n) => n + 1);
    this.addLog('in', `next(${value}), a static value`);
    this.price.next(value);
  }

  sendFeed(): void {
    this.calls.update((n) => n + 1);
    this.addLog('in', 'next(price$), an Observable');
    this.price.next(this.price$);
  }

  clear(): void {
    this.log.set([]);
  }

  private addLog(kind: LogEntry['kind'], text: string): void {
    this.log.update((log) =>
      [{ id: this.nextId++, kind, text }, ...log].slice(0, 30),
    );
  }
}
