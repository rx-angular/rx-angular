import {
  ChangeDetectionStrategy,
  Component,
  computed,
  Signal,
  signal,
} from '@angular/core';
import { RxLet } from '@rx-angular/template/let';
import { Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { errorMessage, RX_LET_DEMO_STYLES } from '../shared/rx-let-demo-kit';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const BINDINGS_CODE = `@Component({
  imports: [RxLet],
  template: \`
    <!-- the same templates for both sources -->
    <p *rxLet="count$; let n; suspense: waiting; error: failed; complete: done">
      {{ n }}
    </p>
    <p *rxLet="count; let n; suspense: waiting; error: failed; complete: done">
      {{ n }}
    </p>

    <ng-template #waiting>No value yet</ng-template>
    <ng-template #failed let-error="error" let-last>
      {{ error.message }}. Last value: {{ last }}
    </ng-template>
    <ng-template #done let-last>Completed. Last value: {{ last }}</ng-template>
  \`,
})
export class CounterComponent {
  // Observable: next(), error() and complete()
  count$ = new Subject<number>();

  // Signal: undefined means suspense, a throwing read means error,
  // and a signal never completes
  private value = signal<number | undefined>(undefined);
  private failure = signal<Error | null>(null);
  count = computed(() => {
    const failure = this.failure();
    if (failure) throw failure;
    return this.value();
  });
}`;

type Phase = 'open' | 'error' | 'complete';

@Component({
  selector: 'rxa-let-template-binding',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxLet, DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-let"
      source="apps/demos/src/app/features/template/rx-let/let-template-binding"
    />

    <h2>rxLet: context templates for an Observable and a signal</h2>
    <p class="text-muted">
      Both panels use the same <code>suspense</code>, <code>error</code> and
      <code>complete</code> templates. The Observable can reach all four phases.
      A signal shows suspense while it is <code>undefined</code> and error when
      reading it throws, but it never completes. Drive each source and watch
      which template renders.
    </p>

    <div class="rxa-demo-columns pair mb-3">
      <section class="card p-3" aria-labelledby="tb-observable">
        <h3 class="panel-title" id="tb-observable">
          Observable: <code>new Subject&lt;number&gt;()</code>
        </h3>
        <div class="actions">
          <button
            class="btn btn-sm btn-primary"
            [disabled]="observablePhase() !== 'open'"
            (click)="observableNext()"
          >
            Next value
          </button>
          <button
            class="btn btn-sm btn-outline-danger"
            [disabled]="observablePhase() !== 'open'"
            (click)="observableError()"
          >
            Error
          </button>
          <button
            class="btn btn-sm btn-outline-success"
            [disabled]="observablePhase() !== 'open'"
            (click)="observableComplete()"
          >
            Complete
          </button>
          <button
            class="btn btn-sm btn-outline-secondary"
            (click)="observableReset()"
          >
            New source
          </button>
        </div>
        <div class="stage">
          <div
            class="view"
            data-kind="next"
            *rxLet="
              count$();
              let n;
              suspense: waiting;
              error: failed;
              complete: done
            "
          >
            <span class="tag"><span>next template</span></span>
            <span class="big">{{ n }}</span>
          </div>
        </div>
        <p class="hint">
          @switch (observablePhase()) {
            @case ('open') {
              Open: send values, then end it with an error or complete.
            }
            @case ('error') {
              The Subject errored: it can't emit again. Bind a new source.
            }
            @case ('complete') {
              The Subject completed: it can't emit again. Bind a new source.
            }
          }
        </p>
      </section>

      <section class="card p-3" aria-labelledby="tb-signal">
        <h3 class="panel-title" id="tb-signal">
          Signal: <code>computed(() =&gt; …)</code>
        </h3>
        <div class="actions">
          <button
            class="btn btn-sm btn-primary"
            [disabled]="signalPhase() !== 'open'"
            (click)="signalNext()"
          >
            Set value
          </button>
          <button
            class="btn btn-sm btn-outline-danger"
            [disabled]="signalPhase() !== 'open'"
            (click)="signalError()"
          >
            Throw on read
          </button>
          <button
            class="btn btn-sm btn-outline-success"
            disabled
            aria-describedby="tb-no-complete"
          >
            Complete
          </button>
          <button
            class="btn btn-sm btn-outline-secondary"
            (click)="signalReset()"
          >
            New signal
          </button>
        </div>
        <div class="stage">
          <div
            class="view"
            data-kind="next"
            *rxLet="
              count();
              let n;
              suspense: waiting;
              error: failed;
              complete: done
            "
          >
            <span class="tag"><span>next template</span></span>
            <span class="big">{{ n }}</span>
          </div>
        </div>
        <p class="hint" id="tb-no-complete">
          @if (signalPhase() === 'error') {
            Reading the signal threw. rxLet stops listening to it: bind a new
            signal.
          } @else {
            A signal has no complete phase, so its complete template never
            shows.
          }
        </p>
      </section>
    </div>

    <ng-template #waiting>
      <div class="view" data-kind="suspense" aria-busy="true">
        <span class="tag"><span>suspense template</span></span>
        <span class="big text-muted">No value yet</span>
      </div>
    </ng-template>

    <ng-template #failed let-error="error" let-last>
      <div class="view" data-kind="error" role="alert">
        <span class="tag"><span>error template</span></span>
        <p class="message">
          <strong>{{ message(error) }}</strong>
          <span class="text-muted">Last value: {{ last ?? 'none' }}</span>
        </p>
      </div>
    </ng-template>

    <ng-template #done let-last>
      <div class="view" data-kind="complete">
        <span class="tag"><span>complete template</span></span>
        <p class="message">
          <strong>Completed.</strong>
          <span class="text-muted">Last value: {{ last ?? 'none' }}</span>
        </p>
      </div>
    </ng-template>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="counter.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    RX_LET_DEMO_STYLES,
    `
      .stage {
        margin-top: 0.75rem;
      }
      .view {
        min-height: 6.5rem;
      }
      .pair {
        align-items: stretch;
      }
      section.card {
        margin: 0;
      }
    `,
  ],
})
export class LetTemplateBindingComponent {
  protected readonly exampleCode = BINDINGS_CODE;

  // Observable source: a new Subject per "New source"
  protected readonly count$ = signal(new Subject<number>());
  protected readonly observablePhase = signal<Phase>('open');
  private observableCount = 0;

  // Signal source: a new computed per "New signal", since rxLet stops
  // listening to a signal once reading it threw
  private readonly value = signal<number | undefined>(undefined);
  private readonly failure = signal<Error | null>(null);
  protected readonly count = signal<Signal<number | undefined>>(
    this.createCount(),
  );
  protected readonly signalPhase = signal<Phase>('open');
  private signalCount = 0;

  observableNext(): void {
    this.count$().next(++this.observableCount);
  }

  observableError(): void {
    this.observablePhase.set('error');
    this.count$().error(new Error('The Subject errored'));
  }

  observableComplete(): void {
    this.observablePhase.set('complete');
    this.count$().complete();
  }

  observableReset(): void {
    this.observableCount = 0;
    this.observablePhase.set('open');
    this.count$.set(new Subject<number>());
  }

  signalNext(): void {
    this.value.set(++this.signalCount);
  }

  signalError(): void {
    this.signalPhase.set('error');
    this.failure.set(new Error('Reading the signal threw'));
  }

  signalReset(): void {
    this.signalCount = 0;
    this.value.set(undefined);
    this.failure.set(null);
    this.signalPhase.set('open');
    this.count.set(this.createCount());
  }

  protected message(error: unknown): string {
    return errorMessage(error);
  }

  private createCount(): Signal<number | undefined> {
    return computed(() => {
      const failure = this.failure();
      if (failure) {
        throw failure;
      }
      return this.value();
    });
  }
}
