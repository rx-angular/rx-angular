import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { EMBEDDED } from '../embed';

const DOCS_BASE = 'https://rx-angular.io/docs/';
const SOURCE_BASE = 'https://github.com/rx-angular/rx-angular/tree/main/';

/**
 * A small, reusable header used by every demo to cross-link the running
 * example with its documentation and source code.
 *
 * Usage:
 * ```html
 * <rxa-docs-link
 *   docs="packages/template/reference/rx-if"
 *   source="apps/demos/src/app/features/template/rx-if"
 * />
 * ```
 *
 * - `docs` is appended to the deployed docs base (https://rx-angular.io/docs/).
 * - `source` is appended to the GitHub repo tree (kept in sync with the demo).
 *
 * Hidden when the demo is embedded in a docs page, which links both itself.
 */
@Component({
  selector: 'rxa-docs-link',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[hidden]': 'embedded' },
  template: `
    <nav class="rxa-docs-link">
      <a
        class="rxa-docs-link__item rxa-docs-link__item--docs"
        [href]="docsUrl()"
        target="_blank"
        rel="noopener noreferrer"
      >
        Read the docs
      </a>
      @if (source()) {
        <a
          class="rxa-docs-link__item rxa-docs-link__item--source"
          [href]="sourceUrl()"
          target="_blank"
          rel="noopener noreferrer"
        >
          View source
        </a>
      }
    </nav>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      :host([hidden]) {
        display: none;
      }

      .rxa-docs-link {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin: 0 0 0.75rem;
      }

      .rxa-docs-link__item {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.25rem 0.75rem;
        border-radius: 999px;
        font-size: 0.8125rem;
        font-weight: 600;
        line-height: 1.4;
        text-decoration: none;
        transition:
          background-color 0.15s ease,
          color 0.15s ease;
      }

      .rxa-docs-link__item--docs {
        background-color: rgba(var(--rxa-brand-rgb), 0.08);
        color: var(--rxa-brand);
      }

      .rxa-docs-link__item--docs:hover {
        background-color: var(--rxa-brand);
        color: #fff;
      }

      .rxa-docs-link__item--source {
        background-color: #24292f15;
        color: #24292f;
      }

      .rxa-docs-link__item--source:hover {
        background-color: #24292f;
        color: #fff;
      }
    `,
  ],
})
export class DocsLinkComponent {
  protected readonly embedded = inject(EMBEDDED);
  /** Docs page path relative to https://rx-angular.io/docs/ */
  readonly docs = input.required<string>();
  /** Optional source folder path relative to the GitHub repo root. */
  readonly source = input<string>();

  protected readonly docsUrl = computed(() => DOCS_BASE + this.docs());
  protected readonly sourceUrl = computed(
    () => SOURCE_BASE + (this.source() ?? ''),
  );
}
