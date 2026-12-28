import {
  ChangeDetectionStrategy,
  Component,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { rxEffects } from '@rx-angular/state/effects';
import {
  BehaviorSubject,
  defer,
  EMPTY,
  finalize,
  interval,
  Observable,
  switchMap,
} from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RX_EFFECTS_CODE = `@Component({
  selector: 'app-widget',
  template: \`
    <p>Ticks: {{ ticks() }}</p>
    <p>Chart refreshes: {{ refreshes() }}</p>
    <label>
      <input type="checkbox" checked (change)="setVisible($event)" />
      Chart visible
    </label>
    <button (click)="stopTicks()">Stop the ticks</button>
  \`,
})
export class WidgetComponent {
  readonly ticks = signal(0);
  readonly refreshes = signal(0);
  private readonly chartVisible$ = new BehaviorSubject(true);

  private readonly effects = rxEffects(({ register, onDestroy }) => {
    // poll only while the chart is visible
    register(
      this.chartVisible$.pipe(
        switchMap((visible) => (visible ? interval(2000) : EMPTY)),
      ),
      () => this.refreshes.update((n) => n + 1),
    );

    onDestroy(() => console.log('onDestroy(): cleanup ran'));
  });

  // register() returns a callback that cancels this one effect
  readonly stopTicks = this.effects.register(interval(1000), () =>
    this.ticks.update((n) => n + 1),
  );

  setVisible(event: Event) {
    this.chartVisible$.next((event.target as HTMLInputElement).checked);
  }
}

// The parent destroys the widget: every effect is unsubscribed.
// @if (showWidget()) { <app-widget /> }`;

interface LogEntry {
  id: number;
  text: string;
}

/**
 * Demo only: counts the subscriptions the widget's effects hold open, and
 * collects the log. Updates are queued, so a destroy during change detection
 * never writes a signal the parent template is reading.
 */
@Injectable()
class EffectsMonitor {
  readonly open = signal(0);
  readonly log = signal<LogEntry[]>([]);
  private nextId = 0;

  add(text: string): void {
    queueMicrotask(() =>
      this.log.update((log) =>
        [{ id: this.nextId++, text }, ...log].slice(0, 20),
      ),
    );
  }

  /** Counts a subscription to the source while it is open. */
  track<T>(source$: Observable<T>): Observable<T> {
    return defer(() => {
      queueMicrotask(() => this.open.update((n) => n + 1));
      return source$.pipe(
        finalize(() => queueMicrotask(() => this.open.update((n) => n - 1))),
      );
    });
  }
}

/** The child component that owns the effects. */
@Component({
  selector: 'rxa-effects-widget',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="readout">
      <div class="stat">
        <span class="label">Ticks, every second</span>
        <span class="value">{{ ticks() }}</span>
      </div>
      <div class="stat">
        <span class="label">Chart refreshes, every 2 s</span>
        <span class="value">{{ refreshes() }}</span>
      </div>
    </div>
    <div class="rxa-demo-controls">
      <label class="check">
        <input
          type="checkbox"
          [checked]="visible()"
          (change)="setVisible(!visible())"
        />
        Chart visible
      </label>
      <button
        class="btn btn-outline-danger"
        [disabled]="ticksStopped()"
        (click)="stopTicks()"
      >
        {{ ticksStopped() ? 'Ticks stopped' : 'Stop the ticks' }}
      </button>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .readout {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
        gap: 0.75rem;
        margin-bottom: 0.75rem;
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
      .check {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        margin-right: 0.5rem;
      }
    `,
  ],
})
class EffectsWidgetComponent {
  private readonly monitor = inject(EffectsMonitor);

  protected readonly ticks = signal(0);
  protected readonly refreshes = signal(0);
  protected readonly visible = signal(true);
  protected readonly ticksStopped = signal(false);
  private readonly chartVisible$ = new BehaviorSubject(true);

  private readonly effects = rxEffects(({ register, onDestroy }) => {
    register(
      this.monitor.track(
        this.chartVisible$.pipe(
          switchMap((visible) => (visible ? interval(2000) : EMPTY)),
        ),
      ),
      () => this.refreshes.update((n) => n + 1),
    );

    onDestroy(() =>
      this.monitor.add('onDestroy(): cleanup ran, every effect unsubscribed'),
    );
  });

  private readonly unregisterTicks = this.effects.register(
    this.monitor.track(interval(1000)),
    () => this.ticks.update((n) => n + 1),
  );

  constructor() {
    this.monitor.add('Widget created: rxEffects registered 2 effects');
  }

  stopTicks(): void {
    this.unregisterTicks();
    this.ticksStopped.set(true);
    this.monitor.add('register() callback called: the ticks effect stopped');
  }

  setVisible(visible: boolean): void {
    this.visible.set(visible);
    this.chartVisible$.next(visible);
    this.monitor.add(
      visible
        ? 'Chart visible: switchMap polls again'
        : 'Chart hidden: switchMap swapped the interval for EMPTY',
    );
  }
}

/** rxEffects: register, the unregister callback, and cleanup on destroy. */
@Component({
  selector: 'rxa-rx-effects-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [EffectsMonitor],
  imports: [DocsLinkComponent, CodeHighlightComponent, EffectsWidgetComponent],
  template: `
    <rxa-docs-link
      docs="packages/state/reference/rx-effects"
      source="apps/demos/src/app/features/state/rx-effects"
    />

    <h2>rxEffects: side effects that clean up</h2>
    <p class="text-muted">
      A widget registers two effects with <code>rxEffects</code>: a tick every
      second, and a chart refresh that polls only while the chart is visible.
      Stop one effect with the callback <code>register()</code> returned, or
      destroy the widget and watch the open subscriptions drop to zero with no
      <code>ngOnDestroy</code> in the code.
    </p>

    <div class="card p-3 mb-3">
      <div class="head">
        <div class="stat open">
          <span class="label">Open subscriptions</span>
          <span class="value">{{ monitor.open() }}</span>
        </div>
        <button
          class="btn"
          [class.btn-outline-danger]="showWidget()"
          [class.btn-primary]="!showWidget()"
          (click)="showWidget.set(!showWidget())"
        >
          {{ showWidget() ? 'Destroy the widget' : 'Create the widget' }}
        </button>
      </div>

      <div class="widget">
        @if (showWidget()) {
          <rxa-effects-widget />
        } @else {
          <p class="text-muted mb-0">
            The widget is destroyed. <code>rxEffects</code> unsubscribed its
            effects and ran the <code>onDestroy</code> callback.
          </p>
        }
      </div>
    </div>

    <div class="card p-3 mb-3">
      <h3 class="rxa-demo-section-title">Log, newest first</h3>
      <ol class="log" reversed>
        @for (entry of monitor.log(); track entry.id) {
          <li>{{ entry.text }}</li>
        }
      </ol>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="widget.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .open {
        min-width: 10rem;
      }
      .widget {
        display: flex;
        flex-direction: column;
        justify-content: center;
        min-height: 9.5rem;
        padding: 0.75rem;
        border: 1px dashed var(--rxa-border-strong);
        border-radius: var(--rxa-radius-sm);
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
      .log {
        margin: 0;
        padding-left: 1.5rem;
        max-height: 12rem;
        overflow: auto;
      }
      .log li {
        padding: 0.15rem 0;
      }
    `,
  ],
})
export class RxEffectsComponent {
  protected readonly exampleCode = RX_EFFECTS_CODE;
  protected readonly monitor = inject(EffectsMonitor);
  protected readonly showWidget = signal(true);
}
