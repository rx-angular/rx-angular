import {
  Directive,
  DoCheck,
  ElementRef,
  inject,
  Injectable,
  input,
  OnDestroy,
  signal,
} from '@angular/core';

/**
 * Collects every `[rxaCheckCount]` box of one demo. A demo calls
 * `startAction()` right before it changes something: from then on, every box
 * whose view is checked gets the `is-checked` class, so the page shows which
 * views that one change reached.
 */
@Injectable()
export class CheckTracker {
  private readonly counters = new Set<CheckCountDirective>();
  private readonly groups: Record<string, number> = {};
  private recording = false;
  private publishQueued = false;
  private settleTimer?: ReturnType<typeof setTimeout>;

  /** Views checked by the last action, per group. */
  readonly lastAction = signal<Record<string, number>>({});

  register(counter: CheckCountDirective): void {
    this.counters.add(counter);
  }

  unregister(counter: CheckCountDirective): void {
    this.counters.delete(counter);
  }

  isRecording(): boolean {
    return this.recording;
  }

  /** Clears the marks of the previous action and records the next one. */
  startAction(): void {
    clearTimeout(this.settleTimer);
    this.counters.forEach((counter) => counter.clearMark());
    this.clearGroups();
    this.recording = true;
    this.lastAction.set({});
  }

  noteCheck(group: string): void {
    if (!group) {
      return;
    }
    this.groups[group] = (this.groups[group] ?? 0) + 1;
    if (!this.publishQueued) {
      this.publishQueued = true;
      queueMicrotask(() => {
        this.publishQueued = false;
        this.lastAction.set({ ...this.groups });
      });
    }
  }

  /** Sets every counter back to 0 and removes the marks. */
  reset(): void {
    clearTimeout(this.settleTimer);
    this.recording = false;
    this.counters.forEach((counter) => counter.reset());
    this.clearGroups();
    this.lastAction.set({});
  }

  /**
   * Resets once the views have settled, after a change of the demo setup
   * (initial render, a new mode): those checks are not part of an action.
   */
  settle(): void {
    clearTimeout(this.settleTimer);
    this.recording = false;
    this.settleTimer = setTimeout(() => this.reset(), 200);
  }

  private clearGroups(): void {
    Object.keys(this.groups).forEach((key) => delete this.groups[key]);
  }
}

/**
 * Counts how often the view it sits in is checked: Angular calls `ngDoCheck`
 * of a directive each time it checks the view that declares the directive.
 * The count goes straight into the `[data-check-count]` element, so showing
 * it never causes another check.
 */
@Directive({ selector: '[rxaCheckCount]', standalone: true })
export class CheckCountDirective implements DoCheck, OnDestroy {
  /** Optional group name, summed up in `CheckTracker.lastAction`. */
  readonly group = input('', { alias: 'rxaCheckCount' });

  private readonly host =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly tracker = inject(CheckTracker);
  private countElement: HTMLElement | null = null;
  private checks = 0;

  constructor() {
    this.tracker.register(this);
  }

  ngDoCheck(): void {
    this.checks++;
    this.render();
    if (this.tracker.isRecording()) {
      this.host.classList.add('is-checked');
      this.tracker.noteCheck(this.group());
    }
  }

  ngOnDestroy(): void {
    this.tracker.unregister(this);
  }

  reset(): void {
    this.checks = 0;
    this.render();
    this.clearMark();
  }

  clearMark(): void {
    this.host.classList.remove('is-checked');
  }

  private render(): void {
    this.countElement ??= this.host.querySelector('[data-check-count]');
    if (this.countElement) {
      this.countElement.textContent = String(this.checks);
    }
  }
}

/**
 * Styles of a counted view box. Each component that renders a box adds them
 * to its own `styles`, since the box markup lives in its template.
 *
 * ```html
 * <div class="view-box" rxaCheckCount>
 *   <div class="view-box__head">
 *     <span class="view-box__name">Parent</span>
 *     <span class="view-box__tag">OnPush</span>
 *     <span class="view-box__checked">Checked</span>
 *     <span class="view-box__count">Checks <b data-check-count>0</b></span>
 *   </div>
 * </div>
 * ```
 */
export const VIEW_BOX_STYLES = `
  .view-box {
    display: grid;
    gap: 0.6rem;
    min-width: 0;
    padding: 0.6rem 0.75rem;
    border: 1px solid var(--rxa-border-strong);
    border-radius: var(--rxa-radius-sm);
    background: var(--rxa-surface);
  }
  .view-box.is-checked {
    border-color: var(--rxa-info);
    /* the tint sits on an opaque surface, so nested boxes do not stack it */
    background:
      linear-gradient(var(--rxa-info-bg), var(--rxa-info-bg)),
      var(--rxa-surface);
  }
  .view-box__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.3rem 0.5rem;
    min-width: 0;
  }
  .view-box__name {
    font-weight: 600;
  }
  .view-box__note {
    flex-basis: 100%;
    font-size: 0.8rem;
    color: var(--rxa-text-muted);
  }
  .view-box__tag {
    padding: 0.05rem 0.45rem;
    border-radius: var(--rxa-radius-pill);
    border: 1px solid var(--rxa-border-strong);
    font-family: var(--rxa-mono);
    font-size: 0.75rem;
    color: var(--rxa-text);
  }
  .view-box__checked {
    display: none;
    padding: 0.05rem 0.5rem;
    border: 1px solid var(--rxa-info);
    border-radius: var(--rxa-radius-pill);
    background: var(--rxa-surface);
    color: var(--rxa-info);
    font-size: 0.75rem;
    font-weight: 600;
  }
  .is-checked > .view-box__head .view-box__checked {
    display: inline-block;
  }
  .view-box__count {
    margin-left: auto;
    font-size: 0.8rem;
    color: var(--rxa-text-muted);
    white-space: nowrap;
  }
  .view-box__count b {
    color: var(--rxa-text);
    font-variant-numeric: tabular-nums;
  }
`;
