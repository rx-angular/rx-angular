import { Directive, DoCheck, ElementRef, inject } from '@angular/core';

/**
 * Counts how often the view it sits in is checked, and writes the count
 * straight into its element, so displaying it never triggers another check.
 */
@Directive({ selector: '[rxaCheckCount]', standalone: true })
export class CheckCountDirective implements DoCheck {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private checks = 0;

  ngDoCheck(): void {
    this.element.nativeElement.textContent = String(++this.checks);
  }
}

/** The message of a thrown value, for display. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Styles shared by the rxLet demos: a `.view` box per rendered template, named
 * by a `.tag` pill and tinted by its phase (`data-kind`), as in the essentials
 * demo.
 */
export const RX_LET_DEMO_STYLES = `
  :host {
    display: block;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .hint {
    margin: 0.6rem 0 0;
    font-size: 0.875rem;
    color: var(--rxa-text-muted);
  }
  .view {
    position: relative;
    min-height: 8rem;
    padding: 0.75rem;
    padding-top: 2.25rem;
    border-radius: var(--rxa-radius-sm);
    /* the phase is named by the tag; the border only takes a hint of its color */
    border: 1px solid color-mix(in srgb, var(--kind-color) 35%, var(--rxa-border));
    background: var(--rxa-surface-2);
    min-width: 0;
  }
  .view[data-kind='next'] {
    --kind-color: var(--rxa-info);
    --kind-bg: var(--rxa-info-bg);
  }
  .view[data-kind='suspense'] {
    --kind-color: var(--rxa-warn);
    --kind-bg: var(--rxa-warn-bg);
  }
  .view[data-kind='error'] {
    --kind-color: var(--rxa-danger);
    --kind-bg: var(--rxa-danger-bg);
  }
  .view[data-kind='complete'] {
    --kind-color: var(--rxa-success);
    --kind-bg: var(--rxa-success-bg);
  }
  .view[data-kind='none'] {
    --kind-color: var(--rxa-border-strong);
    --kind-bg: var(--rxa-surface-3);
    border-style: dashed;
  }
  .tag {
    position: absolute;
    top: 0.5rem;
    left: 0.75rem;
    right: 0.75rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    align-items: center;
  }
  .tag > span {
    font-family: var(--rxa-mono);
    font-size: 0.72rem;
    font-weight: 600;
    padding: 0.1rem 0.5rem;
    border-radius: var(--rxa-radius-pill);
    color: var(--kind-color);
    background: var(--kind-bg);
  }
  .view[data-kind='none'] .tag > span {
    color: var(--rxa-text-muted);
  }
  .tag > span.ctx {
    color: var(--rxa-text-muted);
    background: var(--rxa-surface-3);
    font-weight: 500;
  }
  .big {
    display: block;
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .message {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    margin: 0 0 0.75rem;
  }
  /* two panels side by side: equal heights, views fill the panel */
  .panels {
    align-items: stretch;
  }
  .panels > section {
    display: flex;
    flex-direction: column;
  }
  .panels > section > .view {
    flex: 1 1 auto;
  }
  .panel-title {
    margin: 0 0 0.5rem;
    font-size: 0.95rem;
    font-weight: 600;
  }
  .num {
    font-variant-numeric: tabular-nums;
  }
  .shimmer {
    display: block;
    border-radius: var(--rxa-radius-pill);
    background: linear-gradient(
      90deg,
      var(--rxa-surface-3) 25%,
      var(--rxa-border) 50%,
      var(--rxa-surface-3) 75%
    );
    background-size: 200% 100%;
    animation: rxa-let-shimmer 1.2s linear infinite;
  }
  @keyframes rxa-let-shimmer {
    from {
      background-position: 200% 0;
    }
    to {
      background-position: -200% 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .shimmer {
      animation: none;
    }
  }
`;
