import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import {
  RxVirtualView,
  RxVirtualViewContent,
  RxVirtualViewObserver,
  RxVirtualViewPlaceholder,
} from '@rx-angular/template/virtual-view';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';
import { Note, VirtualItem } from './virtual-item.component';

type Pattern = 'placeholder' | 'content-only' | 'component';

const NOTE_COUNT = 150;

/** `hint` is static HTML: plain text with code names in <code>. */
const PATTERNS: { id: Pattern; label: string; hint: string }[] = [
  {
    id: 'placeholder',
    label: 'Content and placeholder',
    hint: 'Out of view, a note shows a light placeholder sized with <code>--rx-vw-h</code>, the height its content had.',
  },
  {
    id: 'content-only',
    label: 'Content only',
    hint: 'No placeholder template: out of view the note is empty, and <code>keepLastKnownSize</code> keeps its height so nothing jumps.',
  },
  {
    id: 'component',
    label: 'On a component',
    hint: '<code>rxVirtualView</code> sits on the host of a note component, which brings its own content and placeholder templates.',
  },
];

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const PLACEHOLDER_CODE = `<div class="box" rxVirtualViewObserver rootMargin="-48px 0px">
  @for (note of notes; track note.id) {
    <div class="note" rxVirtualView>
      <!-- rendered while the note is in view -->
      <div *rxVirtualViewContent>
        <strong>{{ note.title }}</strong>
        <p>{{ note.text }}</p>
      </div>
      <!-- rendered while it is not, at the height the content had -->
      <div
        *rxVirtualViewPlaceholder
        class="skeleton"
        style="height: var(--rx-vw-h, 72px)"
      ></div>
    </div>
  }
</div>`;

const CONTENT_ONLY_CODE = `<div class="box" rxVirtualViewObserver rootMargin="-48px 0px">
  @for (note of notes; track note.id) {
    <!-- keepLastKnownSize: keep the measured height while the note is empty -->
    <div class="note" rxVirtualView keepLastKnownSize>
      <div *rxVirtualViewContent>
        <strong>{{ note.title }}</strong>
        <p>{{ note.text }}</p>
      </div>
    </div>
  }
</div>`;

const COMPONENT_CODE = `<!-- the parent: rxVirtualView on the component host -->
<div class="box" rxVirtualViewObserver rootMargin="-48px 0px">
  @for (note of notes; track note.id) {
    <app-note class="note" rxVirtualView [note]="note" />
  }
</div>

<!-- app-note: its own templates -->
<div *rxVirtualViewContent>
  <strong>{{ note().title }}</strong>
  <p>{{ note().text }}</p>
</div>
<div
  *rxVirtualViewPlaceholder
  class="skeleton"
  style="height: var(--rx-vw-h, 72px)"
></div>`;

const CODE: Record<Pattern, string> = {
  placeholder: PLACEHOLDER_CODE,
  'content-only': CONTENT_ONLY_CODE,
  component: COMPONENT_CODE,
};

const SUBJECTS = [
  'Release checklist',
  'Bug triage',
  'Design review',
  'Customer call',
  'Sprint retro',
  'Hiring loop',
];
const SENTENCES = [
  'Moved the date to Thursday.',
  'Two open questions are left for the platform team, both about the new cache and how long entries live.',
  'Agreed on the scope.',
  'The numbers from last week look good, the error rate went down after the fix and stayed flat.',
  'Follow up by email.',
  'Needs a decision from product before we can start, see the notes from the planning meeting.',
];

const NOTES: Note[] = Array.from({ length: NOTE_COUNT }, (_, id) => ({
  id,
  title: `${SUBJECTS[id % SUBJECTS.length]} ${id + 1}`,
  text: Array.from(
    { length: 1 + (id % 3) },
    (_, i) => SENTENCES[(id * 5 + i * 2) % SENTENCES.length],
  ).join(' '),
}));

@Component({
  selector: 'rxa-virtual-view-demo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [
    RxVirtualViewObserver,
    RxVirtualView,
    RxVirtualViewContent,
    RxVirtualViewPlaceholder,
    VirtualItem,
    CodeHighlightComponent,
    DocsLinkComponent,
  ],
  template: `
    <div class="vv-basic">
      <rxa-docs-link
        docs="packages/template/reference/rx-virtual-view"
        source="apps/demos/src/app/features/template/virtual-view"
      />

      <h2>rxVirtualView: where the templates go</h2>
      <p class="text-muted">
        {{ noteCount }} notes in a scroll box with
        <code>rxVirtualViewObserver</code>. Each note renders its content only
        while it is in view. The observer has a negative
        <code>rootMargin</code>, so you can watch notes swap at the top and
        bottom edge of the box. Switch between the three ways to write it, and
        the code below changes with it.
      </p>

      <div class="card p-3 mb-3">
        <div class="vv-toolbar">
          <div class="vv-segmented" role="group" aria-label="Pattern">
            @for (option of patterns; track option.id) {
              <button
                type="button"
                [attr.aria-pressed]="pattern() === option.id"
                (click)="selectPattern(option.id)"
              >
                {{ option.label }}
              </button>
            }
          </div>
          <div class="vv-counts" role="status">
            <span class="vv-count vv-count--content">
              <strong>{{ contentCount() }}</strong> showing content
            </span>
            <span class="vv-count">
              <strong>{{ swaps() }}</strong> swaps so far
            </span>
          </div>
        </div>
        <!-- The hints are static strings from PATTERNS, with code names marked up. -->
        <p class="vv-hint" [innerHTML]="hint()"></p>

        @switch (pattern()) {
          @case ('placeholder') {
            <div
              class="vv-box"
              rxVirtualViewObserver
              rootMargin="-48px 0px"
              tabindex="0"
              aria-label="Notes, content and placeholder"
            >
              @for (note of notes; track note.id) {
                <div
                  class="vv-note"
                  rxVirtualView
                  (visibilityChanged)="track(note.id, $event.content)"
                >
                  <div class="note-content" *rxVirtualViewContent>
                    <strong>{{ note.title }}</strong>
                    <p>{{ note.text }}</p>
                  </div>
                  <div
                    class="note-placeholder"
                    aria-hidden="true"
                    *rxVirtualViewPlaceholder
                  ></div>
                </div>
              }
            </div>
          }
          @case ('content-only') {
            <div
              class="vv-box"
              rxVirtualViewObserver
              rootMargin="-48px 0px"
              tabindex="0"
              aria-label="Notes, content only"
            >
              @for (note of notes; track note.id) {
                <div
                  class="vv-note"
                  rxVirtualView
                  keepLastKnownSize
                  (visibilityChanged)="track(note.id, $event.content)"
                >
                  <div class="note-content" *rxVirtualViewContent>
                    <strong>{{ note.title }}</strong>
                    <p>{{ note.text }}</p>
                  </div>
                </div>
              }
            </div>
          }
          @case ('component') {
            <div
              class="vv-box"
              rxVirtualViewObserver
              rootMargin="-48px 0px"
              tabindex="0"
              aria-label="Notes, as components"
            >
              @for (note of notes; track note.id) {
                <rxa-vv-note
                  class="vv-note"
                  rxVirtualView
                  [note]="note"
                  (visibilityChanged)="track(note.id, $event.content)"
                />
              }
            </div>
          }
        }
      </div>

      <section class="code-section">
        <h3 class="rxa-demo-section-title">Example code</h3>
        <rxa-code
          title="notes.component.html"
          lang="angular-html"
          [code]="code()"
        />
      </section>
    </div>
  `,
  styles: [
    `
      .vv-basic {
        display: block;
      }
      .vv-basic .vv-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem 1rem;
      }
      .vv-basic .vv-segmented {
        display: inline-flex;
        flex-wrap: wrap;
        padding: 3px;
        gap: 2px;
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-3);
        border: 1px solid var(--rxa-border);
      }
      .vv-basic .vv-segmented button {
        font: inherit;
        font-size: 0.8rem;
        font-weight: 600;
        min-height: 26px;
        padding: 0.3rem 0.7rem;
        border: 0;
        border-radius: calc(var(--rxa-radius-sm) - 2px);
        background: transparent;
        color: var(--rxa-text-muted);
        cursor: pointer;
      }
      .vv-basic .vv-segmented button:hover {
        color: var(--rxa-text);
      }
      .vv-basic .vv-segmented button[aria-pressed='true'] {
        background: var(--rxa-surface);
        color: var(--rxa-brand-text);
        box-shadow: var(--rxa-shadow-sm);
      }
      .vv-basic .vv-segmented button:focus-visible,
      .vv-basic .vv-box:focus-visible {
        outline: 2px solid var(--rxa-brand-text);
        outline-offset: 1px;
      }
      @media (pointer: coarse) {
        .vv-basic .vv-segmented button {
          min-height: 40px;
        }
      }
      .vv-basic .vv-counts {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        font-size: 0.8125rem;
      }
      .vv-basic .vv-count {
        padding: 0.25rem 0.6rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-pill);
        background: var(--rxa-surface-2);
        color: var(--rxa-text);
        font-variant-numeric: tabular-nums;
      }
      .vv-basic .vv-count--content {
        background: var(--rxa-success-bg);
        color: var(--rxa-success);
      }
      .vv-basic .vv-hint {
        margin: 0.6rem 0 0.75rem;
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
      }
      .vv-basic .vv-box {
        height: 420px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        padding: 0.75rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .vv-basic .vv-note {
        display: block;
        flex-shrink: 0;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
        color: var(--rxa-text);
      }
      .vv-basic .note-content {
        padding: 0.6rem 0.8rem;
      }
      .vv-basic .note-content strong {
        display: block;
        font-size: 0.9rem;
      }
      .vv-basic .note-content p {
        margin: 0.2rem 0 0;
        font-size: 0.85rem;
        line-height: 1.4;
        color: var(--rxa-text-muted);
      }
      .vv-basic .note-placeholder {
        height: var(--rx-vw-h, 72px);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-3);
      }
    `,
  ],
})
export class VirtualViewDemoComponent {
  protected readonly noteCount = NOTE_COUNT;
  protected readonly notes = NOTES;
  protected readonly patterns = PATTERNS;

  protected readonly pattern = signal<Pattern>('placeholder');
  protected readonly hint = computed(
    () => PATTERNS.find((option) => option.id === this.pattern())!.hint,
  );
  protected readonly code = computed(() => CODE[this.pattern()]);

  /** The ids of the notes that show their content right now. */
  private readonly showing = signal(new Set<number>());
  protected readonly contentCount = computed(() => this.showing().size);
  protected readonly swaps = signal(0);
  /** The last state each note reported: true for content, false for placeholder. */
  private readonly lastState = new Map<number, boolean>();

  selectPattern(pattern: Pattern): void {
    if (pattern !== this.pattern()) {
      // the new list reports its own visibility from scratch
      this.showing.set(new Set());
      this.lastState.clear();
      this.swaps.set(0);
      this.pattern.set(pattern);
    }
  }

  track(id: number, content: boolean): void {
    const previous = this.lastState.get(id);
    this.lastState.set(id, content);
    if (previous === content) {
      return;
    }
    // the first report of a note is where it starts, not a swap
    if (previous !== undefined) {
      this.swaps.update((swaps) => swaps + 1);
    }
    this.showing.update((showing) => {
      const next = new Set(showing);
      if (content) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }
}
