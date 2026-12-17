import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RxLet } from '@rx-angular/template/let';
import { BehaviorSubject } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { RX_LET_DEMO_STYLES } from '../shared/rx-let-demo-kit';

type Value = number | string | boolean | null;

const VALUES: Value[] = [42, 'Ada', 0, '', false, null];

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const BASIC_CODE = `@Component({
  imports: [RxLet, AsyncPipe],
  template: \`
    <p *rxLet="value$; let value">Rendered with {{ value }}</p>

    @if (value$ | async; as value) {
      <p>Rendered with {{ value }}</p>
    } @else {
      <p>Nothing rendered</p>
    }
  \`,
})
export class ValueComponent {
  value$ = new BehaviorSubject<unknown>(42);
  // A signal or a plain value binds the same way: *rxLet="count; let n"
}`;

@Component({
  selector: 'rxa-rx-let-basic',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxLet, AsyncPipe, DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-let"
      source="apps/demos/src/app/features/template/rx-let/basic"
    />

    <h2>rxLet: falsy values stay rendered</h2>
    <p class="text-muted">
      <code>*rxLet</code> binds an Observable, a signal or a plain value and
      always renders its template, also for <code>0</code>, <code>''</code>,
      <code>false</code> and <code>null</code>. <code>&#64;if</code> with the
      <code>async</code> pipe hides its content for those values. Emit a value
      and compare the two panels.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions" role="group" aria-label="Value to emit">
        @for (value of values; track $index) {
          <button
            class="btn btn-sm"
            [class.btn-secondary]="current() === value"
            [class.btn-outline-secondary]="current() !== value"
            [attr.aria-pressed]="current() === value"
            (click)="emit(value)"
          >
            <code>{{ show(value) }}</code>
          </button>
        }
      </div>
      <p class="hint">
        The value <code>{{ show(current()) }}</code> is
        {{ isFalsy(current()) ? 'falsy' : 'truthy' }}.
      </p>

      <div class="rxa-demo-columns panels mt-3">
        <section aria-labelledby="basic-rxlet">
          <h3 class="panel-title" id="basic-rxlet">
            <code>*rxLet="value$; let value"</code>
          </h3>
          <div class="view" data-kind="next" *rxLet="value$; let value">
            <span class="tag"><span>template rendered</span></span>
            <span class="big">
              <code>{{ show(value) }}</code>
            </span>
            <span class="text-muted small">
              The template is there, with <code>value</code> set.
            </span>
          </div>
        </section>

        <section aria-labelledby="basic-async">
          <h3 class="panel-title" id="basic-async">
            <code>&#64;if (value$ | async; as value)</code>
          </h3>
          @if (value$ | async; as value) {
            <div class="view" data-kind="next">
              <span class="tag"><span>template rendered</span></span>
              <span class="big">
                <code>{{ show(value) }}</code>
              </span>
              <span class="text-muted small">
                Truthy, so <code>&#64;if</code> shows its content.
              </span>
            </div>
          } @else {
            <div class="view" data-kind="none">
              <span class="tag"><span>nothing rendered</span></span>
              <span class="big text-muted">Hidden</span>
              <span class="text-muted small">
                The value arrived, but <code>&#64;if</code> treats a falsy value
                like no value.
              </span>
            </div>
          }
        </section>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="value.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    RX_LET_DEMO_STYLES,
    `
      .panel-title code {
        overflow-wrap: anywhere;
      }
      .big code {
        font-size: inherit;
        color: inherit;
      }
    `,
  ],
})
export class RxLetBasicComponent {
  protected readonly exampleCode = BASIC_CODE;
  protected readonly values = VALUES;
  protected readonly current = signal<Value>(42);
  protected readonly value$ = new BehaviorSubject<Value>(42);

  emit(value: Value): void {
    this.current.set(value);
    this.value$.next(value);
  }

  protected show(value: unknown): string {
    return typeof value === 'string' ? `'${value}'` : String(value);
  }

  protected isFalsy(value: unknown): boolean {
    return !value;
  }
}
