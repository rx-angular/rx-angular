import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  OnChanges,
  SimpleChanges,
} from '@angular/core';
import { ListOperationLog } from './list-operation-log';

export interface Task {
  id: number;
  title: string;
  estimate: number;
}

/**
 * One row of the backlog. It is OnPush, so its template only runs when rxFor
 * hands it a new task object. The operation badge is written by
 * `ListOperationLog` straight into the DOM, so marking a row never re-renders
 * it.
 */
@Component({
  selector: 'rxa-task-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="pos">{{ index() + 1 }}</span>
    <span class="title">{{ task().title }}</span>
    <span class="estimate"
      >{{ task().estimate }} {{ task().estimate === 1 ? 'pt' : 'pts' }}</span
    >
    <span class="op" aria-hidden="true"></span>
  `,
  styles: [
    `
      :host {
        display: grid;
        grid-template-columns: 2rem minmax(0, 1fr) auto 4.75rem;
        align-items: center;
        gap: 0.5rem;
        min-height: 2.25rem;
        padding: 0.25rem 0.6rem;
        border: 1px solid transparent;
        border-radius: var(--rxa-radius-sm);
        font-size: 0.875rem;
      }
      .pos {
        font-family: var(--rxa-mono);
        font-size: 0.8rem;
        font-variant-numeric: tabular-nums;
        color: var(--rxa-text-muted);
        text-align: right;
      }
      .title {
        min-width: 0;
        overflow-wrap: break-word;
      }
      .estimate {
        font-variant-numeric: tabular-nums;
        text-align: right;
        white-space: nowrap;
      }
      .op {
        justify-self: end;
      }
      :host([data-op]) {
        background: var(--op-bg);
        border-color: color-mix(in srgb, var(--op-color) 40%, transparent);
      }
      :host([data-op]) .op {
        font-size: 0.75rem;
        font-weight: 600;
        line-height: 1;
        padding: 0.2rem 0.45rem;
        border-radius: var(--rxa-radius-pill);
        color: var(--op-color);
        background: var(--rxa-surface);
      }
      :host([data-op='added']) {
        --op-color: var(--rxa-success);
        --op-bg: var(--rxa-success-bg);
      }
      :host([data-op='added']) .op::after {
        content: 'added';
      }
      :host([data-op='moved']) {
        --op-color: var(--rxa-info);
        --op-bg: var(--rxa-info-bg);
      }
      :host([data-op='moved']) .op::after {
        content: 'moved';
      }
      :host([data-op='updated']) {
        --op-color: var(--rxa-warn);
        --op-bg: var(--rxa-warn-bg);
      }
      :host([data-op='updated']) .op::after {
        content: 'updated';
      }
      /* Narrow lists: the badge goes under the title instead of a column. */
      @container (max-width: 420px) {
        :host {
          grid-template-columns: 1.5rem minmax(0, 1fr) auto;
        }
        .op {
          grid-column: 2;
          justify-self: start;
        }
        :host(:not([data-op])) .op {
          display: none;
        }
      }
    `,
  ],
})
export class TaskRowComponent implements OnChanges {
  readonly task = input.required<Task>();
  readonly index = input.required<number>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly log = inject(ListOperationLog);

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['task'];
    if (change && !change.firstChange) {
      // The same view received a new object with the same id.
      this.log.markUpdated(this.host.nativeElement);
    }
  }
}
