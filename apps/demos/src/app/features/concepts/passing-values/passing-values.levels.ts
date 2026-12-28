import {
  ChangeDetectionStrategy,
  Component,
  input,
  Signal,
} from '@angular/core';
import { CheckCountDirective, VIEW_BOX_STYLES } from '../shared/check-tracker';

const LEVEL_STYLES = `
  :host {
    display: block;
    min-width: 0;
  }
  .view-box {
    gap: 0.45rem;
    padding: 0.5rem 0.4rem 0.4rem 0.6rem;
  }
  .value {
    font-size: 1.25rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
`;

/** Gets the number itself as an input and passes it on. */
@Component({
  selector: 'rxa-pv-value-level',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckCountDirective],
  template: `
    <div class="view-box" rxaCheckCount="value">
      <div class="view-box__head">
        <span class="view-box__name">Level {{ level() }}</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
        @if (level() === depth()) {
          <span class="view-box__note">
            Reads <code>value()</code>: <span class="value">{{ value() }}</span>
          </span>
        } @else {
          <span class="view-box__note">
            Hands the number down: <code>[value]="value()"</code>
          </span>
        }
      </div>
      @if (level() < depth()) {
        <rxa-pv-value-level
          [level]="level() + 1"
          [depth]="depth()"
          [value]="value()"
        />
      }
    </div>
  `,
  styles: [VIEW_BOX_STYLES, LEVEL_STYLES],
})
export class ValueLevelComponent {
  readonly level = input.required<number>();
  readonly depth = input.required<number>();
  readonly value = input.required<number>();
}

/** Gets the signal as an input and passes the same reference on. */
@Component({
  selector: 'rxa-pv-signal-level',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckCountDirective],
  template: `
    <div class="view-box" rxaCheckCount="signal">
      <div class="view-box__head">
        <span class="view-box__name">Level {{ level() }}</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
        @if (level() === depth()) {
          <span class="view-box__note">
            Reads <code>value()()</code>:
            <span class="value">{{ value()() }}</span>
          </span>
        } @else {
          <span class="view-box__note">
            Hands the same signal down: <code>[value]="value()"</code>
          </span>
        }
      </div>
      @if (level() < depth()) {
        <rxa-pv-signal-level
          [level]="level() + 1"
          [depth]="depth()"
          [value]="value()"
        />
      }
    </div>
  `,
  styles: [VIEW_BOX_STYLES, LEVEL_STYLES],
})
export class SignalLevelComponent {
  readonly level = input.required<number>();
  readonly depth = input.required<number>();
  readonly value = input.required<Signal<number>>();
}
