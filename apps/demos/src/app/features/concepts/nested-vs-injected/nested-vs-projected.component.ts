import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';
import { CheckTracker } from '../shared/check-tracker';
import {
  NestedVsProjectedAction,
  NestedVsProjectedActions,
  NvpParentComponent,
} from './nested-vs-projected.views';

interface ActionInfo {
  id: NestedVsProjectedAction;
  label: string;
  result: string;
}

const ACTIONS: ActionInfo[] = [
  {
    id: 'parent-mark',
    label: 'markForCheck() in the parent',
    result:
      'The parent is checked, both OnPush hosts are skipped. The projected child is still checked: the parent declares it, so it belongs to the parent, not to the host that shows it.',
  },
  {
    id: 'host-mark',
    label: 'markForCheck() in the hosts',
    result:
      'markForCheck() marks the hosts and every ancestor up to the root, so the parent, both hosts and both children are checked.',
  },
  {
    id: 'host-detect',
    label: 'detectChanges() in the hosts',
    result:
      "detectChanges() checks a host's own template and the components it declares. The nested child is checked, the projected child is not: it belongs to the parent's template.",
  },
];

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const NESTED_VS_PROJECTED_CODE = `@Component({
  selector: 'app-child',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: \`Child\`,
})
export class ChildComponent {}

// Nested: the host declares the child in its own template.
@Component({
  selector: 'app-nested-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChildComponent],
  template: \`<app-child />\`,
})
export class NestedHostComponent {}

// Projected: the host only shows what its parent passes in.
@Component({
  selector: 'app-projected-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`<ng-content />\`,
})
export class ProjectedHostComponent {}

@Component({
  selector: 'app-parent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NestedHostComponent, ProjectedHostComponent, ChildComponent],
  template: \`
    <app-nested-host />
    <app-projected-host>
      <!-- declared here: checked with the parent's template -->
      <app-child />
    </app-projected-host>
  \`,
})
export class ParentComponent {}`;

@Component({
  selector: 'rxa-cd',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CheckTracker, NestedVsProjectedActions],
  imports: [DocsLinkComponent, CodeHighlightComponent, NvpParentComponent],
  template: `
    <rxa-docs-link
      docs="concepts/change-detection"
      source="apps/demos/src/app/features/concepts/nested-vs-injected"
    />

    <h2>Nested vs. projected components</h2>
    <p class="text-muted">
      Change detection walks the tree of templates that declare components, not
      the DOM. Both hosts below show an Eager child. The nested host declares it
      in its own template, the projected host gets it from the parent through
      <code>&lt;ng-content /&gt;</code>. Run an action and compare which boxes
      are checked.
    </p>

    <div class="card p-3 mb-3">
      <div class="rxa-demo-controls" role="group" aria-label="Actions">
        @for (action of actions; track action.id) {
          <button class="btn btn-outline-primary" (click)="run(action)">
            <code>{{ action.label }}</code>
          </button>
        }
        <button class="btn btn-outline-secondary" (click)="reset()">
          Reset counters
        </button>
      </div>

      <p class="result" aria-live="polite">
        @if (last(); as action) {
          {{ action.result }}
        } @else {
          Pick an action. The boxes it checks get a blue outline and a "Checked"
          badge.
        }
      </p>

      <rxa-nvp-parent />
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="parent.component.ts" [code]="code" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .btn code {
        color: inherit;
        background: none;
        padding: 0;
        font-size: 0.85em;
      }
      .result {
        min-height: 3rem;
        margin: 0.75rem 0;
        font-size: 0.9rem;
      }
    `,
  ],
})
export class NestedVsProjectedComponent {
  private readonly tracker = inject(CheckTracker);
  private readonly actions$ = inject(NestedVsProjectedActions);

  protected readonly actions = ACTIONS;
  protected readonly code = NESTED_VS_PROJECTED_CODE;
  protected readonly last = signal<ActionInfo | null>(null);

  constructor() {
    this.tracker.settle();
  }

  protected run(action: ActionInfo): void {
    this.tracker.startAction();
    this.last.set(action);
    this.actions$.action$.next(action.id);
  }

  protected reset(): void {
    this.tracker.reset();
    this.last.set(null);
  }
}
