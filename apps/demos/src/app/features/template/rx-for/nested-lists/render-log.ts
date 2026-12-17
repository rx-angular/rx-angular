import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  DoCheck,
  ElementRef,
  inject,
  Injectable,
  input,
  signal,
} from '@angular/core';

export interface BoardTask {
  id: number;
  title: string;
  estimate: number;
}

/**
 * Counts how many task rows rendered since the last change began. Rows report
 * from inside change detection, so the count is published in a microtask and
 * rows are marked with a `data-rendered` attribute written to the DOM.
 */
@Injectable()
export class RenderLog {
  readonly label = signal('first render');
  readonly rendered = signal(0);

  private count = 0;
  private marked = new Set<Element>();
  private publishScheduled = false;
  /** The first render is counted, but its rows are not marked. */
  private markRows = false;

  begin(label: string): void {
    this.markRows = true;
    this.marked.forEach((row) => row.removeAttribute('data-rendered'));
    this.marked.clear();
    this.count = 0;
    this.label.set(label);
    this.rendered.set(0);
  }

  hit(row: Element): void {
    this.count++;
    if (this.markRows) {
      this.marked.add(row);
      row.setAttribute('data-rendered', '');
    }
    if (!this.publishScheduled) {
      this.publishScheduled = true;
      queueMicrotask(() => {
        this.publishScheduled = false;
        this.rendered.set(this.count);
      });
    }
  }
}

/**
 * Sits inside the row's own template, so `ngDoCheck` runs only when the row
 * component renders. It writes the count straight into its element.
 */
@Directive({ selector: '[rxaRenderCount]', standalone: true })
export class RenderCountDirective implements DoCheck {
  readonly row = input.required<HTMLElement>({ alias: 'rxaRenderCount' });

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly log = inject(RenderLog);
  private renders = 0;

  ngDoCheck(): void {
    this.renders++;
    this.element.nativeElement.textContent =
      this.renders === 1 ? '1 render' : `${this.renders} renders`;
    this.log.hit(this.row());
  }
}

/** A task on the board. OnPush: it renders only when its task object changes. */
@Component({
  selector: 'rxa-board-task',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RenderCountDirective],
  template: `
    <span class="title">{{ task().title }}</span>
    <span class="meta">
      <span class="estimate"
        >{{ task().estimate }} {{ task().estimate === 1 ? 'pt' : 'pts' }}</span
      >
      <span class="renders" [rxaRenderCount]="host"></span>
    </span>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        padding: 0.45rem 0.6rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
        font-size: 0.875rem;
      }
      :host([data-rendered]) {
        background: var(--rxa-warn-bg);
        border-color: color-mix(in srgb, var(--rxa-warn) 45%, transparent);
      }
      .title {
        overflow-wrap: break-word;
      }
      .meta {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 0.5rem;
        font-size: 0.8rem;
        color: var(--rxa-text-muted);
        font-variant-numeric: tabular-nums;
      }
      :host([data-rendered]) .meta {
        color: var(--rxa-text);
      }
      :host([data-rendered]) .renders {
        font-weight: 600;
      }
    `,
  ],
})
export class BoardTaskComponent {
  readonly task = input.required<BoardTask>();
  protected readonly host =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}
