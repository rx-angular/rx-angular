import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RxLet } from '@rx-angular/template/let';
import { BehaviorSubject, Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { errorMessage, RX_LET_DEMO_STYLES } from '../shared/rx-let-demo-kit';

interface Reading {
  n: number;
  celsius: number;
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const ERROR_CODE = `@Component({
  imports: [RxLet],
  template: \`
    <!-- 1. the error template replaces the view -->
    <p *rxLet="feed$(); let reading; error: failed; suspense: connecting">
      {{ reading.celsius }} °C
    </p>
    <ng-template #failed let-error="error" let-last>
      {{ error.message }}. Last reading: {{ last?.celsius }} °C
      <button (click)="retry()">Retry</button>
    </ng-template>
    <ng-template #connecting>Connecting…</ng-template>

    <!-- 2. the error context variable keeps the view -->
    <div *rxLet="feed$(); let reading; let e = error">
      @if (e) {
        <p role="alert">{{ e.message }}</p>
      }
      <p>{{ reading?.celsius }} °C</p>
    </div>
  \`,
})
export class SensorComponent {
  // An errored Observable never emits again: a retry binds a new one.
  feed$ = signal<Subject<Reading>>(new BehaviorSubject({ celsius: 21.4 }));

  fail() {
    this.feed$().error(new Error('Sensor disconnected'));
  }

  retry() {
    const feed = new Subject<Reading>();
    this.feed$.set(feed); // suspense until the new feed emits
    setTimeout(() => feed.next({ celsius: 20.9 }), 900);
  }
}`;

@Component({
  selector: 'rxa-rx-let-error-handling',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxLet, DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-let"
      source="apps/demos/src/app/features/template/rx-let/error-handling"
    />

    <h2>rxLet: handle a failing source</h2>
    <p class="text-muted">
      When the source errors, <code>*rxLet</code> shows its
      <code>error</code> template and passes it the error and the last value.
      The <code>error</code> context variable gives you the same error inside
      the normal view. An errored Observable never emits again, so a retry binds
      a new one. Send readings, make the feed fail, then retry.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions">
        <button
          class="btn btn-primary"
          [disabled]="failed()"
          (click)="sendReading()"
        >
          Send reading
        </button>
        <button
          class="btn btn-outline-danger"
          [disabled]="failed()"
          (click)="fail()"
        >
          Make the feed fail
        </button>
        <button
          class="btn btn-outline-secondary"
          [disabled]="!failed()"
          (click)="retry()"
        >
          Retry
        </button>
      </div>
      <p class="hint" aria-live="polite">
        @if (failed()) {
          The feed errored and is closed: it can't emit again. Retry binds a new
          feed, which connects and sends a first reading.
        } @else {
          The feed is open. Each reading is a <code>next</code> value.
        }
      </p>

      <div class="rxa-demo-columns panels mt-3">
        <section aria-labelledby="error-template">
          <h3 class="panel-title" id="error-template">
            With an <code>error</code> template
          </h3>
          <div
            class="view"
            data-kind="next"
            *rxLet="
              feed$();
              let reading;
              error: failedTpl;
              suspense: connectingTpl
            "
          >
            <span class="tag"><span>next template</span></span>
            <span class="big">{{ reading.celsius }} °C</span>
            <span class="text-muted small">Reading {{ reading.n }}</span>
          </div>
        </section>

        <section aria-labelledby="error-variable">
          <h3 class="panel-title" id="error-variable">
            With the <code>error</code> context variable
          </h3>
          <div
            class="view"
            [attr.data-kind]="e ? 'error' : 'next'"
            *rxLet="feed$(); let reading; let e = error; let s = suspense"
          >
            <span class="tag">
              <span>next template</span>
              <span class="ctx">error: {{ e ? 'Error' : 'false' }}</span>
            </span>
            @if (e) {
              <p class="banner" role="alert">
                {{ message(e) }}. Showing the last reading.
              </p>
            }
            @if (s || !reading) {
              <span class="big text-muted">Connecting…</span>
            } @else {
              <span class="big">{{ reading.celsius }} °C</span>
              <span class="text-muted small">Reading {{ reading.n }}</span>
            }
          </div>
        </section>
      </div>

      <ng-template #failedTpl let-error="error" let-last>
        <div class="view" data-kind="error" role="alert">
          <span class="tag"><span>error template</span></span>
          <p class="message">
            <strong>{{ message(error) }}</strong>
            <span class="text-muted">
              Last reading: {{ last ? last.celsius + ' °C' : 'none' }}
            </span>
          </p>
          <button class="btn btn-sm btn-outline-danger" (click)="retry()">
            Retry
          </button>
        </div>
      </ng-template>

      <ng-template #connectingTpl>
        <div class="view" data-kind="suspense" aria-busy="true">
          <span class="tag"><span>suspense template</span></span>
          <span class="big text-muted">Connecting…</span>
          <span class="shimmer bar" aria-hidden="true"></span>
        </div>
      </ng-template>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="sensor.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    RX_LET_DEMO_STYLES,
    `
      .view {
        min-height: 8.5rem;
      }
      .banner {
        margin: 0 0 0.5rem;
        padding: 0.4rem 0.6rem;
        font-size: 0.875rem;
        border: 1px solid
          color-mix(in srgb, var(--rxa-danger) 35%, var(--rxa-border));
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-danger-bg);
        color: var(--rxa-text);
      }
      .bar {
        height: 0.6rem;
        width: min(10rem, 70%);
        margin-top: 0.5rem;
      }
    `,
  ],
})
export class ErrorHandlingComponent {
  protected readonly exampleCode = ERROR_CODE;
  protected readonly failed = signal(false);

  private count = 1;
  protected readonly feed$ = signal<Subject<Reading>>(
    new BehaviorSubject<Reading>(this.reading()),
  );

  sendReading(): void {
    this.feed$().next(this.reading());
  }

  fail(): void {
    this.failed.set(true);
    this.feed$().error(new Error('Sensor disconnected'));
  }

  retry(): void {
    this.failed.set(false);
    const feed = new Subject<Reading>();
    this.feed$.set(feed);
    // a new connection: suspense until its first reading arrives
    setTimeout(() => feed.next(this.reading()), 900);
  }

  protected message(error: unknown): string {
    return errorMessage(error);
  }

  private reading(): Reading {
    return {
      n: this.count++,
      celsius: Math.round((18 + Math.random() * 6) * 10) / 10,
    };
  }
}
