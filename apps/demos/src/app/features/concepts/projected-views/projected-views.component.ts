import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';
import { CheckTracker } from '../shared/check-tracker';
import {
  PjvPageComponent,
  ProjectedViewsState,
  UpdateMode,
} from './projected-views.views';

interface ModeInfo {
  id: UpdateMode;
  label: string;
  result: string;
}

const MODES: ModeInfo[] = [
  {
    id: 'markForCheck',
    label: 'markForCheck()',
    result:
      'markForCheck() marks the parent and every ancestor, so the page and the parent are checked. The card is skipped, yet its content updates: the content is part of the parent template.',
  },
  {
    id: 'signal',
    label: 'signal',
    result:
      'The signal refreshes only the template that reads it: the parent. The page and the card are skipped.',
  },
  {
    id: 'rxLet',
    label: '*rxLet',
    result:
      '*rxLet renders the content in its own embedded view and checks only that view. The page, the parent and the card are all skipped.',
  },
];

const CARD_CODE = `@Component({
  selector: 'app-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`<section><ng-content /></section>\`,
})
export class CardComponent {}`;

// Shown on the page via <rxa-code>. Flush-left so it renders cleanly.
const PARENT_CODE: Record<UpdateMode, string> = {
  markForCheck: `@Component({
  selector: 'app-parent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardComponent],
  template: \`
    <app-card>
      <p>Value {{ value }}</p>
    </app-card>
  \`,
})
export class ParentComponent {
  private readonly cdRef = inject(ChangeDetectorRef);
  value = 0;

  update() {
    this.value++;
    this.cdRef.markForCheck();
  }
}`,
  signal: `@Component({
  selector: 'app-parent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardComponent],
  template: \`
    <app-card>
      <p>Value {{ value() }}</p>
    </app-card>
  \`,
})
export class ParentComponent {
  readonly value = signal(0);

  update() {
    this.value.update((value) => value + 1);
  }
}`,
  rxLet: `@Component({
  selector: 'app-parent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardComponent, RxLet],
  template: \`
    <app-card>
      <p *rxLet="value$; let value">Value {{ value }}</p>
    </app-card>
  \`,
})
export class ParentComponent {
  readonly value$ = new BehaviorSubject(0);

  update() {
    this.value$.next(this.value$.value + 1);
  }
}`,
};

@Component({
  selector: 'rxa-projected-views',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CheckTracker, ProjectedViewsState],
  imports: [DocsLinkComponent, CodeHighlightComponent, PjvPageComponent],
  template: `
    <rxa-docs-link
      docs="concepts/change-detection"
      source="apps/demos/src/app/features/concepts/projected-views"
    />

    <h2>Projected views: who checks projected content</h2>
    <p class="text-muted">
      The parent declares a value and projects it into an OnPush card. Projected
      content belongs to the template that declares it, so the card never has to
      run. Pick how the parent updates the value, click "Update the value" and
      see how much of the tree each way checks.
    </p>

    <div class="card p-3 mb-3">
      <div class="toolbar">
        <div class="rxa-demo-controls">
          <span class="rxa-demo-label" id="pjv-mode-label">Update with</span>
          <div class="btn-group" role="group" aria-labelledby="pjv-mode-label">
            @for (option of modes; track option.id) {
              <button
                class="btn btn-sm"
                [class.btn-secondary]="mode().id === option.id"
                [class.btn-outline-secondary]="mode().id !== option.id"
                [attr.aria-pressed]="mode().id === option.id"
                (click)="setMode(option)"
              >
                <code>{{ option.label }}</code>
              </button>
            }
          </div>
        </div>
        <button class="btn btn-primary" (click)="update()">
          Update the value
        </button>
        <button class="btn btn-outline-secondary" (click)="reset()">
          Reset counters
        </button>
      </div>

      <p class="result" aria-live="polite">
        @if (updated()) {
          {{ mode().result }}
        } @else {
          Click "Update the value". The boxes it checks get a blue outline and a
          "Checked" badge.
        }
      </p>

      <rxa-pjv-page />
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="parent.component.ts" [code]="code()" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem 1.25rem;
      }
      .btn code {
        color: inherit;
        background: none;
        padding: 0;
      }
      .result {
        min-height: 3rem;
        margin: 0.75rem 0;
        font-size: 0.9rem;
      }
    `,
  ],
})
export class ProjectedViewsComponent {
  private readonly tracker = inject(CheckTracker);
  private readonly state = inject(ProjectedViewsState);

  protected readonly modes = MODES;
  protected readonly mode = signal(MODES[0]);
  protected readonly updated = signal(false);
  protected readonly code = computed(
    () => `${CARD_CODE}\n\n${PARENT_CODE[this.mode().id]}`,
  );

  constructor() {
    this.tracker.settle();
  }

  protected setMode(mode: ModeInfo): void {
    this.mode.set(mode);
    this.state.mode.set(mode.id);
    this.updated.set(false);
    this.tracker.settle();
  }

  protected update(): void {
    this.tracker.startAction();
    this.updated.set(true);
    this.state.update$.next();
  }

  protected reset(): void {
    this.tracker.reset();
    this.updated.set(false);
  }
}
