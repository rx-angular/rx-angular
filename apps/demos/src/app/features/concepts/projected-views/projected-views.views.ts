import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RxLet } from '@rx-angular/template/let';
import { BehaviorSubject, Subject } from 'rxjs';
import { CheckCountDirective, VIEW_BOX_STYLES } from '../shared/check-tracker';

export type UpdateMode = 'markForCheck' | 'signal' | 'rxLet';

/** The demo's settings and its "update" action. */
@Injectable()
export class ProjectedViewsState {
  readonly mode = signal<UpdateMode>('markForCheck');
  readonly update$ = new Subject<void>();
}

/** Projects whatever its parent passes in. */
@Component({
  selector: 'rxa-pjv-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckCountDirective],
  template: `
    <div class="view-box" rxaCheckCount>
      <div class="view-box__head">
        <span class="view-box__name">Card</span>
        <span class="view-box__tag">OnPush</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
        <span class="view-box__note">
          Shows the content with <code>&lt;ng-content /&gt;</code>.
        </span>
      </div>
      <ng-content />
    </div>
  `,
  styles: [VIEW_BOX_STYLES],
})
export class PjvCardComponent {}

/** Declares the content and updates it in the selected way. */
@Component({
  selector: 'rxa-pjv-parent',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckCountDirective, PjvCardComponent, RxLet],
  template: `
    <div class="view-box" rxaCheckCount>
      <div class="view-box__head">
        <span class="view-box__name">Parent</span>
        <span class="view-box__tag">OnPush</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
        <span class="view-box__note">Declares the content of the card.</span>
      </div>
      <rxa-pjv-card>
        @switch (state.mode()) {
          @case ('rxLet') {
            <div class="view-box" *rxLet="value$; let current" rxaCheckCount>
              <div class="view-box__head">
                <span class="view-box__name">Content</span>
                <span class="view-box__tag">*rxLet</span>
                <span class="view-box__checked">Checked</span>
                <span class="view-box__count"
                  >Checks <b data-check-count>0</b></span
                >
                <span class="view-box__note">
                  Its own embedded view, rendered by <code>*rxLet</code>.
                </span>
              </div>
              <p class="value">Value {{ current }}</p>
            </div>
          }
          @default {
            <div class="view-box" rxaCheckCount>
              <div class="view-box__head">
                <span class="view-box__name">Content</span>
                <span class="view-box__checked">Checked</span>
                <span class="view-box__count"
                  >Checks <b data-check-count>0</b></span
                >
                <span class="view-box__note">
                  Part of the parent's template.
                </span>
              </div>
              <p class="value">
                Value
                {{ state.mode() === 'signal' ? valueSignal() : value }}
              </p>
            </div>
          }
        }
      </rxa-pjv-card>
    </div>
  `,
  styles: [
    VIEW_BOX_STYLES,
    `
      .value {
        margin: 0;
        font-size: 1.25rem;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
    `,
  ],
})
export class PjvParentComponent {
  protected readonly state = inject(ProjectedViewsState);
  private readonly cdRef = inject(ChangeDetectorRef);

  /** The three sources stay in step, so switching modes keeps the number. */
  protected value = 0;
  protected readonly valueSignal = signal(0);
  protected readonly value$ = new BehaviorSubject(0);

  constructor() {
    this.state.update$.pipe(takeUntilDestroyed()).subscribe(() => {
      const next = this.value + 1;
      this.value = next;
      this.valueSignal.set(next);
      this.value$.next(next);
      if (this.state.mode() === 'markForCheck') {
        this.cdRef.markForCheck();
      }
    });
  }
}

/** The outermost component of the demo tree. */
@Component({
  selector: 'rxa-pjv-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckCountDirective, PjvParentComponent],
  template: `
    <div class="view-box" rxaCheckCount>
      <div class="view-box__head">
        <span class="view-box__name">Page</span>
        <span class="view-box__tag">OnPush</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
      </div>
      <rxa-pjv-parent />
    </div>
  `,
  styles: [VIEW_BOX_STYLES],
})
export class PjvPageComponent {}
