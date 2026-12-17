import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RxLet } from '@rx-angular/template/let';
import { interval, map, scan, startWith } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import {
  CheckCountDirective,
  RX_LET_DEMO_STYLES,
} from '../shared/rx-let-demo-kit';

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const SCOPING_CODE = `@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxLet],
  template: \`
    <!-- each *rxLet is its own embedded view -->
    <p *rxLet="seconds$; let seconds">{{ seconds }} s</p>
    <p *rxLet="price$; let price">{{ price }} EUR</p>
    <p *rxLet="visitors$; let visitors">{{ visitors }} online</p>

    <!-- price only exists inside its own view: this does not compile -->
    <!-- <p>{{ price }}</p> -->

    <!-- for comparison: the async pipe marks the whole component for check -->
    <!-- <p>{{ seconds$ | async }} s</p> -->
  \`,
})
export class DashboardComponent {
  seconds$ = interval(1000);
  price$ = interval(1600).pipe(map(() => (100 + Math.random() * 3).toFixed(2)));
  visitors$ = interval(2500).pipe(scan((count) => count + 1, 12));
}`;

@Component({
  selector: 'rxa-rx-let-scoping',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxLet,
    AsyncPipe,
    CheckCountDirective,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-let"
      source="apps/demos/src/app/features/template/rx-let/scoping"
    />

    <h2>rxLet: one render scope per binding</h2>
    <p class="text-muted">
      Each <code>*rxLet</code> creates its own embedded view, and the variable
      it declares exists only inside that view. When the source emits, rxLet
      checks only that view, not the component around it. The three feeds below
      tick on their own timers: watch the check counts.
    </p>

    <div class="card p-3 mb-3">
      <div class="top">
        <label class="check">
          <input
            type="checkbox"
            [checked]="useAsync()"
            (change)="useAsync.set(!useAsync())"
          />
          <span>Bind the clock with the <code>async</code> pipe instead</span>
        </label>
        <span class="rxa-stat">
          <span class="rxa-stat-label">Component checks</span>
          <span class="rxa-stat-value" rxaCheckCount></span>
        </span>
      </div>

      <div class="feeds">
        @if (useAsync()) {
          <div class="view feed" data-kind="none">
            <span class="tag">
              <span>seconds$ | async</span>
            </span>
            <span class="label">Clock</span>
            <span class="big">{{ seconds$ | async }} s</span>
            <span class="small text-muted">
              Checked with the component:
              <b class="num" rxaCheckCount></b>
            </span>
          </div>
        } @else {
          <div
            class="view feed"
            data-kind="next"
            *rxLet="seconds$; let seconds"
          >
            <span class="tag"><span>*rxLet view</span></span>
            <span class="label">Clock</span>
            <span class="big">{{ seconds }} s</span>
            <span class="small text-muted">
              View checks <b class="num" rxaCheckCount></b>
            </span>
          </div>
        }

        <div class="view feed" data-kind="next" *rxLet="price$; let price">
          <span class="tag"><span>*rxLet view</span></span>
          <span class="label">Price</span>
          <span class="big">{{ price }} EUR</span>
          <span class="small text-muted">
            View checks <b class="num" rxaCheckCount></b>
          </span>
        </div>

        <div
          class="view feed"
          data-kind="next"
          *rxLet="visitors$; let visitors"
        >
          <span class="tag"><span>*rxLet view</span></span>
          <span class="label">Visitors</span>
          <span class="big">{{ visitors }} online</span>
          <span class="small text-muted">
            View checks <b class="num" rxaCheckCount></b>
          </span>
        </div>
      </div>

      <p class="hint">
        @if (useAsync()) {
          The <code>async</code> pipe marks the component for check every
          second. The component is checked, and every view inside it with it:
          all counts now climb with the clock.
        } @else {
          Each view count goes up only when its own feed ticks. The component
          count stays put: it moves only when you use the checkbox.
        }
      </p>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="dashboard.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    RX_LET_DEMO_STYLES,
    `
      .top {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .check {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        min-height: 24px;
        cursor: pointer;
      }
      .check input {
        width: 1.1rem;
        height: 1.1rem;
        margin: 0;
      }
      .feeds {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
        gap: 0.75rem;
        margin-top: 0.75rem;
      }
      .feeds > * {
        min-width: 0;
      }
      .feed {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        min-height: 7.5rem;
      }
      .label {
        font-size: 0.875rem;
        font-weight: 600;
        color: var(--rxa-text-muted);
      }
      .num {
        color: var(--rxa-text);
      }
    `,
  ],
})
export class RxLetScopingComponent {
  protected readonly exampleCode = SCOPING_CODE;
  protected readonly useAsync = signal(false);

  protected readonly seconds$ = interval(1000).pipe(
    map((tick) => tick + 1),
    startWith(0),
  );

  protected readonly price$ = interval(1600).pipe(
    scan((price) => price + (Math.random() - 0.5) * 2, 101.2),
    startWith(101.2),
    map((price) => price.toFixed(2)),
  );

  protected readonly visitors$ = interval(2500).pipe(
    scan((count) => count + Math.floor(Math.random() * 4) + 1, 12),
    startWith(12),
  );
}
