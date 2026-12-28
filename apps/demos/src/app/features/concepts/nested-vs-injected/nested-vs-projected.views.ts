import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  Injectable,
  input,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject } from 'rxjs';
import { CheckCountDirective, VIEW_BOX_STYLES } from '../shared/check-tracker';

export type NestedVsProjectedAction =
  | 'parent-mark'
  | 'host-mark'
  | 'host-detect';

/** Sends the demo's actions to the components that run them. */
@Injectable()
export class NestedVsProjectedActions {
  readonly action$ = new Subject<NestedVsProjectedAction>();
}

/** Eager: checked every time the view that declares it is checked. */
@Component({
  selector: 'rxa-nvp-child',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CheckCountDirective],
  template: `
    <div class="view-box" rxaCheckCount>
      <div class="view-box__head">
        <span class="view-box__name">Child</span>
        <span class="view-box__tag">Eager</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
        <span class="view-box__note">Declared in {{ declaredIn() }}.</span>
      </div>
    </div>
  `,
  styles: [VIEW_BOX_STYLES],
})
export class NvpChildComponent {
  readonly declaredIn = input.required<string>();
}

/** Runs the host actions on its own ChangeDetectorRef. */
abstract class HostBase {
  private readonly cdRef = inject(ChangeDetectorRef);

  constructor() {
    inject(NestedVsProjectedActions)
      .action$.pipe(takeUntilDestroyed())
      .subscribe((action) => {
        if (action === 'host-mark') {
          this.cdRef.markForCheck();
        } else if (action === 'host-detect') {
          this.cdRef.detectChanges();
        }
      });
  }
}

@Component({
  selector: 'rxa-nvp-host-nested',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckCountDirective, NvpChildComponent],
  template: `
    <div class="view-box" rxaCheckCount>
      <div class="view-box__head">
        <span class="view-box__name">Nested host</span>
        <span class="view-box__tag">OnPush</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
        <span class="view-box__note">
          Its own template declares the child.
        </span>
      </div>
      <rxa-nvp-child declaredIn="the nested host's template" />
    </div>
  `,
  styles: [VIEW_BOX_STYLES],
})
export class NvpHostNestedComponent extends HostBase {}

@Component({
  selector: 'rxa-nvp-host-projected',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckCountDirective],
  template: `
    <div class="view-box" rxaCheckCount>
      <div class="view-box__head">
        <span class="view-box__name">Projected host</span>
        <span class="view-box__tag">OnPush</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
        <span class="view-box__note">
          Shows the child with <code>&lt;ng-content /&gt;</code>; the parent
          declares it.
        </span>
      </div>
      <ng-content />
    </div>
  `,
  styles: [VIEW_BOX_STYLES],
})
export class NvpHostProjectedComponent extends HostBase {}

@Component({
  selector: 'rxa-nvp-parent',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CheckCountDirective,
    NvpHostNestedComponent,
    NvpHostProjectedComponent,
    NvpChildComponent,
  ],
  template: `
    <div class="view-box" rxaCheckCount>
      <div class="view-box__head">
        <span class="view-box__name">Parent</span>
        <span class="view-box__tag">OnPush</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
      </div>
      <div class="hosts">
        <rxa-nvp-host-nested />
        <rxa-nvp-host-projected>
          <rxa-nvp-child declaredIn="the parent's template" />
        </rxa-nvp-host-projected>
      </div>
    </div>
  `,
  styles: [
    VIEW_BOX_STYLES,
    `
      .hosts {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
        gap: 0.75rem;
      }
      .hosts > * {
        min-width: 0;
      }
    `,
  ],
})
export class NvpParentComponent {
  private readonly cdRef = inject(ChangeDetectorRef);

  constructor() {
    inject(NestedVsProjectedActions)
      .action$.pipe(takeUntilDestroyed())
      .subscribe((action) => {
        if (action === 'parent-mark') {
          this.cdRef.markForCheck();
        }
      });
  }
}
