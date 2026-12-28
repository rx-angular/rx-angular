import { DestroyRef, inject, Injectable, signal } from '@angular/core';

export type ListOperation = 'added' | 'moved' | 'updated';

export interface OperationSummary {
  label: string;
  added: number;
  moved: number;
  removed: number;
  updated: number;
}

const EMPTY_SUMMARY: OperationSummary = {
  label: '',
  added: 0,
  moved: 0,
  removed: 0,
  updated: 0,
};

/**
 * Records what rxFor really did to the DOM for one change of the list.
 *
 * A MutationObserver on the list element sees every row element that is
 * inserted or removed. A row that is removed and inserted again within the
 * same change was moved. Updated rows report themselves (same view, new
 * object). Rows are marked with a `data-op` attribute written directly to the
 * DOM, so marking them never triggers change detection.
 */
@Injectable()
export class ListOperationLog {
  readonly summary = signal<OperationSummary>(EMPTY_SUMMARY);

  private container?: HTMLElement;
  private observer?: MutationObserver;
  private label = '';
  private added = new Set<Element>();
  private moved = new Set<Element>();
  private removed = new Set<Element>();
  private updated = new Set<Element>();
  private publishScheduled = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.observer?.disconnect());
  }

  observe(container: HTMLElement, label: string): void {
    this.container = container;
    this.label = label;
    this.observer = new MutationObserver((records) => this.record(records));
    this.observer.observe(container, { childList: true });
  }

  /** Starts a new change: clears the marks of the previous one. */
  begin(label: string): void {
    this.flush();
    this.label = label;
    this.added.clear();
    this.moved.clear();
    this.removed.clear();
    this.updated.clear();
    this.clearMarks();
    this.summary.set({ ...EMPTY_SUMMARY, label });
  }

  /** Removes the row marks but keeps the counts. */
  clearMarks(): void {
    this.container
      ?.querySelectorAll('[data-op]')
      .forEach((row) => row.removeAttribute('data-op'));
  }

  markUpdated(row: Element): void {
    this.updated.add(row);
    this.mark(row, 'updated');
    this.schedulePublish();
  }

  /** Reads pending mutation records, e.g. once rxFor reports it is done. */
  flush(): void {
    const records = this.observer?.takeRecords();
    if (records?.length) {
      this.record(records);
    }
  }

  private record(records: MutationRecord[]): void {
    for (const record of records) {
      record.removedNodes.forEach((node) => {
        if (node instanceof Element) {
          // Removed now; if it comes back in this change, it was a move.
          this.added.delete(node) || this.removed.add(node);
        }
      });
      record.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) {
          return;
        }
        if (this.removed.delete(node)) {
          this.moved.add(node);
          this.mark(node, 'moved');
        } else if (!this.moved.has(node)) {
          this.added.add(node);
          this.mark(node, 'added');
        }
      });
    }
    this.schedulePublish();
  }

  private mark(row: Element, operation: ListOperation): void {
    // "added" wins: a new row that also got an update is still new.
    if (row.getAttribute('data-op') !== 'added') {
      row.setAttribute('data-op', operation);
    }
  }

  private schedulePublish(): void {
    if (this.publishScheduled) {
      return;
    }
    this.publishScheduled = true;
    queueMicrotask(() => {
      this.publishScheduled = false;
      this.summary.set({
        label: this.label,
        added: this.added.size,
        moved: this.moved.size,
        removed: this.removed.size,
        updated: [...this.updated].filter((row) => !this.added.has(row)).length,
      });
    });
  }
}
