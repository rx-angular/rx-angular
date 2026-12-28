import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  rxMaterialize,
  RxNotification,
  toRxSuspenseNotification,
} from '@rx-angular/cdk/notifications';
import {
  Observable,
  startWith,
  Subject,
  switchMap,
  take,
  tap,
  throwError,
  timer,
} from 'rxjs';
import { map, mergeMap } from 'rxjs/operators';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

type Scenario = 'single' | 'stream' | 'error';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const NOTIFICATIONS_CODE = `@Component({
  selector: 'app-profile',
  template: \`
    @if (notification(); as n) {
      @switch (n.kind) {
        @case ('suspense') {
          <p>Waiting for the first value…</p>
        }
        @case ('next') {
          <p>Value: {{ n.value }}</p>
        }
        @case ('error') {
          <p>Failed: {{ n.error }}</p>
        }
        @case ('complete') {
          <p>Done: the source completed.</p>
        }
      }
    }
  \`,
})
export class ProfileComponent {
  private readonly load$ = new Subject<Scenario>();

  readonly notification = toSignal(
    this.load$.pipe(
      switchMap((scenario) =>
        request(scenario).pipe(
          // next, error and complete become RxNotifications
          rxMaterialize(),
          // the wait before the first value becomes a suspense notification
          startWith(toRxSuspenseNotification<string>()),
        ),
      ),
    ),
  );

  load(scenario: Scenario) {
    this.load$.next(scenario);
  }
}`;

/** A request that answers after a delay, as the scenario asks. */
function request(scenario: Scenario): Observable<string> {
  switch (scenario) {
    case 'single':
      return timer(800).pipe(map(() => 'Ada Lovelace'));
    case 'stream':
      return timer(500, 500).pipe(
        take(3),
        map((i) => `page ${i + 1} of 3`),
      );
    case 'error':
      return timer(800).pipe(
        mergeMap(() => throwError(() => new Error('503 Service Unavailable'))),
      );
  }
}

interface LogEntry {
  id: number;
  kind: string;
  detail: string;
}

/** The four kinds of RxNotification: suspense, next, error and complete. */
@Component({
  selector: 'rxa-notifications-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/cdk/reference/notifications"
      source="apps/demos/src/app/features/cdk/notifications"
    />

    <h2>Notifications: rxMaterialize</h2>
    <p class="text-muted">
      <code>rxMaterialize()</code> turns the events of an Observable into
      <code>RxNotification</code> objects, and
      <code>toRxSuspenseNotification()</code> marks the wait before the first
      value. Load a value, a stream or an error, and watch the
      <code>kind</code> of each notification: <code>suspense</code>,
      <code>next</code>, <code>error</code> or <code>complete</code>, the names
      of the templates <code>rxLet</code>, <code>rxFor</code> and
      <code>rxIf</code> render.
    </p>

    <div class="card p-3 mb-3">
      <div class="rxa-demo-controls">
        <button class="btn btn-primary" (click)="load('single')">
          Load one value
        </button>
        <button class="btn btn-outline-primary" (click)="load('stream')">
          Stream three values
        </button>
        <button class="btn btn-outline-danger" (click)="load('error')">
          Load and fail
        </button>
      </div>

      <div class="current" aria-live="polite">
        @if (notification(); as n) {
          <span class="badge fs-6 kind" [attr.data-kind]="n.kind">
            {{ n.kind }}
          </span>
          @switch (n.kind) {
            @case ('suspense') {
              <span>Waiting for the first value…</span>
            }
            @case ('next') {
              <span>Value: {{ n.value }}</span>
            }
            @case ('error') {
              <span>Failed: {{ errorText(n.error) }}</span>
            }
            @case ('complete') {
              <span>Done: the source completed.</span>
            }
          }
        } @else {
          <span class="badge fs-6 kind">none yet</span>
          <span class="text-muted">Pick a scenario above.</span>
        }
      </div>
      <p class="text-muted small mb-0 mt-2">
        A new click switches to a new request: the old one is dropped. On an
        error, <code>rxMaterialize()</code> also logs it to the console.
      </p>
    </div>

    <div class="card p-3 mb-3">
      <div class="log-head">
        <h3 class="rxa-demo-section-title mb-0">Notifications, newest first</h3>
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
              <span class="badge kind" [attr.data-kind]="entry.kind">
                {{ entry.kind }}
              </span>
              <span>{{ entry.detail }}</span>
            </li>
          }
        </ol>
      } @else {
        <p class="text-muted mb-0">Nothing loaded yet.</p>
      }
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="profile.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .current {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
        margin-top: 1rem;
        padding: 0.75rem;
        min-height: 3.25rem;
        border-radius: var(--rxa-radius-sm);
        border: 1px solid var(--rxa-border);
        background: var(--rxa-surface-2);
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
        max-height: 14rem;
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
      /* A neutral pill with a status dot: the text keeps full contrast. */
      .kind {
        --dot: var(--rxa-text-muted);
        flex: none;
        min-width: 6rem;
        font-family: var(--rxa-mono);
        border: 1px solid var(--rxa-border);
      }
      .kind::before {
        content: '';
        flex: none;
        width: 0.55rem;
        height: 0.55rem;
        border-radius: 50%;
        background: var(--dot);
      }
      .kind[data-kind='suspense'] {
        --dot: var(--rxa-warn);
      }
      .kind[data-kind='next'] {
        --dot: var(--rxa-success);
      }
      .kind[data-kind='error'] {
        --dot: var(--rxa-danger);
      }
      .kind[data-kind='complete'] {
        --dot: var(--rxa-info);
      }
    `,
  ],
})
export class NotificationsComponent {
  protected readonly exampleCode = NOTIFICATIONS_CODE;

  protected readonly log = signal<LogEntry[]>([]);
  private readonly load$ = new Subject<Scenario>();
  private nextId = 0;

  protected readonly notification = toSignal(
    this.load$.pipe(
      switchMap((scenario) =>
        request(scenario).pipe(
          rxMaterialize(),
          startWith(toRxSuspenseNotification<string>()),
        ),
      ),
      tap((notification) => this.addLog(notification)),
    ),
  );

  load(scenario: Scenario): void {
    this.load$.next(scenario);
  }

  clear(): void {
    this.log.set([]);
  }

  protected errorText(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  private addLog(notification: RxNotification<string>): void {
    // RxNotificationKind is a const enum; compare its string values.
    const kind = notification.kind as string;
    const detail =
      kind === 'next'
        ? `value: ${notification.value}`
        : kind === 'error'
          ? this.errorText(notification.error)
          : kind === 'suspense'
            ? 'waiting for the first value'
            : 'the source completed';
    this.log.update((log) =>
      [{ id: this.nextId++, kind, detail }, ...log].slice(0, 30),
    );
  }
}
