import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RxIf } from '@rx-angular/template/if';
import {
  concatWith,
  map,
  mergeMap,
  NEVER,
  Observable,
  Subject,
  takeUntil,
  throwError,
  timer,
} from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';

type Scenario = 'editor' | 'viewer' | 'fail';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RX_IF_CODE = `@Component({
  imports: [RxIf],
  template: \`
    <section
      *rxIf="
        canEdit$();
        else readOnly;
        suspense: checking;
        error: failed;
        complete: done
      "
    >
      You can edit this document.
    </section>
    <ng-template #readOnly>Read-only. Ask an owner for access.</ng-template>
    <ng-template #checking>Checking your permissions…</ng-template>
    <ng-template #failed let-error="error">{{ error.message }}</ng-template>
    <ng-template #done>The permission check completed.</ng-template>

    <!-- A signal (or a static value) works too. -->
    <p *rxIf="showTips; else noTips">Tip: press E to edit.</p>
    <ng-template #noTips>Tips are hidden.</ng-template>
  \`,
})
export class DocumentComponent {
  // Each click swaps in a new Observable<boolean>. rxIf switches to it.
  canEdit$ = signal(checkPermission('editor'));
  showTips = signal(true);
}`;

@Component({
  selector: 'rxa-rx-if-essentials',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxIf, DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-if"
      source="apps/demos/src/app/features/template/rx-if/essentials"
    />

    <h2>rxIf: conditions and templates</h2>
    <p class="text-muted">
      <code>*rxIf</code> shows its template when the condition is truthy and the
      <code>else</code> template when it is falsy. Bound to an Observable, it
      also renders <code>suspense</code>, <code>error</code> and
      <code>complete</code> templates. Each button starts a new permission
      check.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions">
        <button class="btn btn-primary" (click)="check('editor')">
          Check as editor
        </button>
        <button class="btn btn-outline-primary" (click)="check('viewer')">
          Check as viewer
        </button>
        <button class="btn btn-outline-danger" (click)="check('fail')">
          Fail
        </button>
        <button class="btn btn-outline-success" (click)="complete()">
          Complete
        </button>
      </div>

      <div class="stage">
        <div
          class="view"
          data-kind="then"
          *rxIf="
            canEdit$();
            else readOnly;
            suspense: checking;
            error: failed;
            complete: done
          "
        >
          <span class="tag">then · true</span>
          <p class="message">
            <strong>You can edit this document.</strong>
            <span class="text-muted"
              >The check answered <code>true</code>.</span
            >
          </p>
          <div class="doc">
            <span class="doc__title">Release notes.md</span>
            <span class="badge bg-success">Editable</span>
          </div>
        </div>

        <ng-template #readOnly>
          <div class="view" data-kind="else">
            <span class="tag">else · false</span>
            <p class="message">
              <strong>Read-only.</strong>
              <span class="text-muted">
                The check answered <code>false</code>. Ask an owner for access.
              </span>
            </p>
            <div class="doc">
              <span class="doc__title">Release notes.md</span>
              <span class="badge">Read-only</span>
            </div>
          </div>
        </ng-template>

        <ng-template #checking>
          <div class="view" data-kind="suspense" aria-busy="true">
            <span class="tag">suspense template</span>
            <p class="message">
              <strong>Checking your permissions…</strong>
              <span class="text-muted">No value has arrived yet.</span>
            </p>
            <div class="doc">
              <span class="bar shimmer"></span>
            </div>
          </div>
        </ng-template>

        <ng-template #failed let-error="error">
          <div class="view" data-kind="error" role="alert">
            <span class="tag">error template</span>
            <p class="message">
              <strong>Could not check your permissions.</strong>
              <span class="text-muted">{{ describe(error) }}</span>
            </p>
            <button
              class="btn btn-sm btn-outline-danger"
              (click)="check('editor')"
            >
              Retry
            </button>
          </div>
        </ng-template>

        <ng-template #done let-canEdit>
          <div class="view" data-kind="complete">
            <span class="tag">complete template</span>
            <p class="message">
              <strong>The permission check completed.</strong>
              <span class="text-muted">
                @switch (canEdit) {
                  @case (true) {
                    Its last answer was <code>true</code>.
                  }
                  @case (false) {
                    Its last answer was <code>false</code>.
                  }
                  @default {
                    It ended before any answer arrived.
                  }
                }
              </span>
            </p>
            <button
              class="btn btn-sm btn-outline-primary"
              (click)="check('editor')"
            >
              Check again
            </button>
          </div>
        </ng-template>
      </div>
    </div>

    <div class="card p-3 mb-3 signal-row">
      <label class="switch">
        <input
          type="checkbox"
          [checked]="showTips()"
          (change)="showTips.set($any($event.target).checked)"
        />
        <span><code>*rxIf="showTips"</code> binds a signal</span>
      </label>
      <p class="mb-0 tip" *rxIf="showTips; else noTips">
        Tip: <strong>then</strong> template. Press <kbd>E</kbd> to edit.
      </p>
      <ng-template #noTips>
        <p class="mb-0 tip text-muted">
          Tips are hidden: <strong>else</strong> template.
        </p>
      </ng-template>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="document.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .stage {
        margin-top: 0.75rem;
        min-height: 8.5rem;
      }
      .view {
        position: relative;
        min-height: 8.5rem;
        padding: 0.75rem;
        padding-top: 2rem;
        border-radius: var(--rxa-radius-sm);
        /* the phase is named by the tag; the border only takes a hint of its color */
        border: 1px solid
          color-mix(in srgb, var(--kind-color) 35%, var(--rxa-border));
        background: var(--rxa-surface-2);
      }
      .view[data-kind='then'] {
        --kind-color: var(--rxa-info);
        --kind-bg: var(--rxa-info-bg);
      }
      .view[data-kind='else'] {
        --kind-color: var(--rxa-text-muted);
        --kind-bg: var(--rxa-surface-3);
      }
      .view[data-kind='suspense'] {
        --kind-color: var(--rxa-warn);
        --kind-bg: var(--rxa-warn-bg);
      }
      .view[data-kind='error'] {
        --kind-color: var(--rxa-danger);
        --kind-bg: var(--rxa-danger-bg);
      }
      .view[data-kind='complete'] {
        --kind-color: var(--rxa-success);
        --kind-bg: var(--rxa-success-bg);
      }
      .tag {
        position: absolute;
        top: 0.5rem;
        left: 0.75rem;
        font-family: var(--rxa-mono);
        font-size: 0.72rem;
        font-weight: 600;
        padding: 0.1rem 0.5rem;
        border-radius: var(--rxa-radius-pill);
        color: var(--kind-color);
        background: var(--kind-bg);
      }
      .message {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        margin: 0 0 0.75rem;
      }
      .doc {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        min-height: 2.4rem;
        padding: 0.35rem 0.35rem 0.35rem 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
      }
      .doc__title {
        font-family: var(--rxa-mono);
        font-size: 0.85rem;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .bar {
        display: block;
        height: 0.6rem;
        width: min(12rem, 70%);
        border-radius: var(--rxa-radius-pill);
      }
      .shimmer {
        background: linear-gradient(
          90deg,
          var(--rxa-surface-3) 25%,
          var(--rxa-border) 50%,
          var(--rxa-surface-3) 75%
        );
        background-size: 200% 100%;
        animation: shimmer 1.2s linear infinite;
      }
      @keyframes shimmer {
        from {
          background-position: 200% 0;
        }
        to {
          background-position: -200% 0;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .shimmer {
          animation: none;
        }
      }
      .signal-row {
        display: grid;
        gap: 0.5rem;
      }
      .switch {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        cursor: pointer;
      }
      .switch input {
        width: 1rem;
        height: 1rem;
        accent-color: var(--rxa-brand);
      }
      .tip {
        margin: 0;
        padding-left: 1.5rem;
      }
    `,
  ],
})
export class RxIfEssentialsComponent {
  protected readonly exampleCode = RX_IF_CODE;

  /** Completes the permission check that is currently live. */
  private readonly complete$ = new Subject<void>();

  /** The current permission check. Each click swaps in a new Observable. */
  protected readonly canEdit$ = signal<Observable<boolean>>(
    this.permission('editor'),
  );

  /** A signal, bound to rxIf directly. */
  protected readonly showTips = signal(true);

  check(scenario: Scenario): void {
    this.canEdit$.set(this.permission(scenario));
  }

  complete(): void {
    this.complete$.next();
  }

  protected describe(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  /**
   * A simulated live permission check: it answers after a delay and then stays
   * open, like a websocket or a store, until "Complete" ends it.
   */
  private permission(scenario: Scenario): Observable<boolean> {
    const answer$: Observable<boolean> =
      scenario === 'fail'
        ? timer(900).pipe(
            mergeMap(() =>
              throwError(() => new Error('503 Service Unavailable')),
            ),
          )
        : timer(900).pipe(map(() => scenario === 'editor'));
    return answer$.pipe(concatWith(NEVER), takeUntil(this.complete$));
  }
}
