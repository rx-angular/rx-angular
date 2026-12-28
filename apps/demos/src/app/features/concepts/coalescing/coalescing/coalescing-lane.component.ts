import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { coalesceWith } from '@rx-angular/cdk/coalescing';
import { animationFrames, interval, Observable, tap } from 'rxjs';

export type CoalescingWindow =
  | 'interval(0)'
  | 'animationFrames()'
  | 'interval(500)';

export function windowFor(window: CoalescingWindow): Observable<unknown> {
  switch (window) {
    case 'animationFrames()':
      return animationFrames();
    case 'interval(500)':
      return interval(500);
    default:
      return interval(0);
  }
}

interface Run {
  id: number;
  value: number;
  /** How long the window held the value back, null when it ran right away. */
  heldMs: number | null;
}

const LOG_SIZE = 5;

/**
 * One subscriber of the demo's Subject. Like a component in a Zone.js app,
 * it calls detectChanges() for every value it gets.
 */
@Component({
  selector: 'rxa-coalescing-lane',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="lane-head">
      <h4 class="lane-title">{{ title() }}</h4>
      <code class="lane-operator">{{ operator() }}</code>
    </div>
    <p class="runs">
      <span class="runs-value">{{ runs }}</span>
      <span class="runs-label">
        <code>detectChanges()</code> {{ runs === 1 ? 'call' : 'calls' }}
      </span>
    </p>
    <ol class="log" [attr.aria-label]="'Last runs of ' + title()">
      @for (run of log; track run.id) {
        <li>
          <span
            >got <code>{{ run.value }}</code></span
          >
          <span class="when">
            {{
              run.heldMs === null ? 'right away' : 'after ' + run.heldMs + ' ms'
            }}
          </span>
        </li>
      } @empty {
        <li class="empty">No runs yet.</li>
      }
    </ol>
  `,
  styles: [
    `
      :host {
        display: grid;
        align-content: start;
        gap: 0.5rem;
        min-width: 0;
        padding: 0.75rem;
        border: 1px solid var(--rxa-border-strong);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
      }
      .lane-head {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.25rem 0.6rem;
      }
      .lane-title {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 600;
      }
      .lane-operator {
        font-size: 0.8rem;
        overflow-wrap: anywhere;
      }
      .runs {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.25rem 0.5rem;
        margin: 0;
      }
      .runs-value {
        font-size: 1.75rem;
        font-weight: 700;
        line-height: 1.1;
        font-variant-numeric: tabular-nums;
      }
      .runs-label {
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
      }
      .log {
        display: grid;
        align-content: start;
        gap: 0.2rem;
        margin: 0;
        padding: 0;
        list-style: none;
        font-size: 0.85rem;
        min-height: 7.5rem;
      }
      .log li {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 0 0.75rem;
        padding: 0.15rem 0;
        border-top: 1px solid var(--rxa-border);
      }
      .log li:first-child {
        border-top: 0;
      }
      .when {
        color: var(--rxa-text-muted);
        font-variant-numeric: tabular-nums;
      }
      .empty {
        color: var(--rxa-text-muted);
      }
    `,
  ],
})
export class CoalescingLaneComponent {
  private readonly cdRef = inject(ChangeDetectorRef);

  readonly title = input.required<string>();
  readonly source = input.required<Observable<number>>();
  /** null: subscribe without coalesceWith. */
  readonly window = input.required<CoalescingWindow | null>();
  readonly scope = input<Record<string, unknown> | undefined>(undefined);

  protected runs = 0;
  protected log: Run[] = [];
  private nextId = 0;

  constructor() {
    effect((onCleanup) => {
      const source = this.source();
      const window = this.window();
      const scope = this.scope();
      untracked(() => {
        this.clear();
        let pendingSince: number | null = null;
        const values$ =
          window === null
            ? source
            : source.pipe(
                tap(() => (pendingSince ??= performance.now())),
                coalesceWith(windowFor(window), scope),
              );
        const subscription = values$.subscribe((value) => {
          const heldMs =
            pendingSince === null
              ? null
              : Math.round(performance.now() - pendingSince);
          pendingSince = null;
          this.record(value, heldMs);
        });
        onCleanup(() => subscription.unsubscribe());
      });
    });
  }

  protected operator(): string {
    const window = this.window();
    if (window === null) {
      return 'subscribe()';
    }
    return `coalesceWith(${window}${this.scope() ? ', scope' : ''})`;
  }

  clear(): void {
    this.runs = 0;
    this.log = [];
    this.cdRef.markForCheck();
  }

  private record(value: number, heldMs: number | null): void {
    this.runs++;
    this.log = [{ id: this.nextId++, value, heldMs }, ...this.log].slice(
      0,
      LOG_SIZE,
    );
    this.cdRef.detectChanges();
  }
}
