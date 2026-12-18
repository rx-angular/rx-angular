import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  signal,
  viewChild,
} from '@angular/core';
import { rxEffects } from '@rx-angular/state/effects';
import { RxLet } from '@rx-angular/template/let';
import { BehaviorSubject, Subject } from 'rxjs';
import { CodeHighlightComponent } from '../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../shared/docs-link';

interface Message {
  id: number;
  author: string;
  text: string;
}

type ScrollMode = 'next' | 'callback';

const AUTHORS = ['Ada', 'Grace', 'Linus'];

const LINES = [
  'The build is green again.',
  'Can someone review the release notes before lunch?',
  'I moved the list to *rxFor with the normal strategy. Scrolling feels a lot smoother now, even with two thousand rows.',
  'Deploying to staging.',
  'Staging looks good. The chart renders after the table now, as planned.',
  'Who owns the flaky login test?',
  'Me. A fix is in review: the test waited for a fixed timeout instead of the render.',
  'Nice. Merging after CI.',
];

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RENDER_CALLBACK_CODE = `@Component({
  selector: 'app-chat',
  imports: [RxLet],
  template: \`
    <div #thread class="thread">
      <ul *rxLet="messages$; let messages; renderCallback: rendered$">
        @for (message of messages; track message.id) {
          <li>{{ message.text }}</li>
        }
      </ul>
    </div>
  \`,
})
export class ChatComponent {
  readonly messages$ = new BehaviorSubject<Message[]>([]);
  // Emits the rendered value once rxLet has updated the DOM.
  readonly rendered$ = new Subject<Message[]>();
  private readonly thread = viewChild.required<ElementRef>('thread');

  constructor() {
    this.rendered$
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.scrollToBottom());
  }

  send(message: Message) {
    this.messages$.next([...this.messages$.value, message]);
    // Too early here: the render is only scheduled, so scrollHeight is still
    // the old height and the new message stays below the fold.
  }

  private scrollToBottom() {
    const thread = this.thread().nativeElement;
    thread.scrollTop = thread.scrollHeight;
  }
}`;

@Component({
  selector: 'rxa-render-callback',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxLet, DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-let"
      source="apps/demos/src/app/features/template/render-callback"
    />

    <h2>Render callback: scroll to the new message</h2>
    <p class="text-muted">
      <code>*rxLet</code> renders on a strategy, so the DOM changes a moment
      after the Observable emits. <code>renderCallback</code> tells you when it
      did. Send messages with each option: scrolling right after
      <code>next()</code> uses the old height and hides the new message.
    </p>

    <div class="card p-3 mb-3">
      <div class="controls">
        <div class="modes" role="group" aria-label="When to scroll down">
          <span class="modes__label">Scroll down</span>
          <button
            class="btn btn-sm"
            [class.btn-secondary]="mode() === 'next'"
            [class.btn-outline-secondary]="mode() !== 'next'"
            [attr.aria-pressed]="mode() === 'next'"
            (click)="mode.set('next')"
          >
            Right after next()
          </button>
          <button
            class="btn btn-sm"
            [class.btn-secondary]="mode() === 'callback'"
            [class.btn-outline-secondary]="mode() !== 'callback'"
            [attr.aria-pressed]="mode() === 'callback'"
            (click)="mode.set('callback')"
          >
            In renderCallback
          </button>
        </div>
        <button class="btn btn-primary" (click)="send()">Send a message</button>
      </div>

      <div class="stage">
        <div
          class="thread"
          #thread
          tabindex="0"
          role="log"
          aria-label="Chat messages"
        >
          <ul
            class="messages"
            *rxLet="messages$; let messages; renderCallback: rendered$"
          >
            @for (message of messages; track message.id) {
              <li class="message">
                <span class="avatar" aria-hidden="true">{{
                  message.author[0]
                }}</span>
                <span class="bubble">
                  <strong>{{ message.author }}</strong>
                  {{ message.text }}
                </span>
              </li>
            }
          </ul>
        </div>

        <div class="rxa-stat-row readout" aria-live="polite">
          <div class="rxa-stat">
            <span class="rxa-stat-label">scrollHeight right after next()</span>
            <span
              class="rxa-stat-value"
              [attr.data-verdict]="heightAfterNext() === null ? null : 'old'"
              >{{ px(heightAfterNext()) }}</span
            >
          </div>
          <div class="rxa-stat">
            <span class="rxa-stat-label">scrollHeight in renderCallback</span>
            <span
              class="rxa-stat-value"
              [attr.data-verdict]="heightInCallback() === null ? null : 'new'"
              >{{ px(heightInCallback()) }}</span
            >
          </div>
          <div class="rxa-stat">
            <span class="rxa-stat-label">Last message visible</span>
            <span
              class="rxa-stat-value"
              [attr.data-verdict]="
                lastVisible() === null ? null : lastVisible() ? 'new' : 'old'
              "
              >{{
                lastVisible() === null ? '–' : lastVisible() ? 'Yes' : 'No'
              }}</span
            >
          </div>
        </div>
      </div>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="chat.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      h2 {
        margin-bottom: 0.25rem;
      }
      .controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }
      .modes {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.35rem;
      }
      .modes__label {
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
        margin-right: 0.15rem;
      }
      .stage {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.75rem;
        margin-top: 0.75rem;
      }
      @media (min-width: 720px) {
        .stage {
          grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
          align-items: start;
        }
      }
      .thread {
        height: 15rem;
        overflow-y: auto;
        overflow-anchor: none;
        padding: 0.6rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface-2);
      }
      .thread:focus-visible {
        outline: 2px solid var(--rxa-brand);
        outline-offset: 2px;
      }
      .messages {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.5rem;
      }
      .message {
        display: flex;
        align-items: flex-start;
        gap: 0.5rem;
        min-width: 0;
      }
      .avatar {
        flex: none;
        display: inline-grid;
        place-items: center;
        width: 1.75rem;
        height: 1.75rem;
        border-radius: 50%;
        font-size: 0.75rem;
        font-weight: 700;
        color: var(--rxa-brand-text);
        background: rgba(var(--rxa-brand-rgb), 0.08);
      }
      .bubble {
        min-width: 0;
        padding: 0.35rem 0.6rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-sm);
        background: var(--rxa-surface);
        font-size: 0.875rem;
        line-height: 1.4;
        overflow-wrap: anywhere;
      }
      .bubble strong {
        display: block;
        font-size: 0.8rem;
      }
      .readout .rxa-stat {
        flex: 1 1 9rem;
      }
      @media (min-width: 720px) {
        .readout {
          flex-direction: column;
        }
        .readout .rxa-stat {
          flex: none;
        }
      }
      [data-verdict='old'] {
        color: var(--rxa-warn);
      }
      [data-verdict='new'] {
        color: var(--rxa-success);
      }
    `,
  ],
})
export class RenderCallbackComponent {
  protected readonly exampleCode = RENDER_CALLBACK_CODE;

  protected readonly mode = signal<ScrollMode>('callback');
  protected readonly heightAfterNext = signal<number | null>(null);
  protected readonly heightInCallback = signal<number | null>(null);
  protected readonly lastVisible = signal<boolean | null>(null);

  protected readonly messages$ = new BehaviorSubject<Message[]>(
    LINES.slice(0, 4).map((text, i) => ({
      id: i,
      author: AUTHORS[i % AUTHORS.length],
      text,
    })),
  );
  protected readonly rendered$ = new Subject<Message[]>();

  private readonly thread =
    viewChild.required<ElementRef<HTMLElement>>('thread');
  private nextId = 4;
  private pending = false;

  constructor() {
    rxEffects(({ register }) =>
      register(this.rendered$, () => {
        if (!this.pending) {
          // The first render: start at the newest message, like a chat does.
          this.scrollToBottom();
          return;
        }
        this.pending = false;
        this.heightInCallback.set(this.threadEl.scrollHeight);
        if (this.mode() === 'callback') {
          this.scrollToBottom();
        }
        this.lastVisible.set(this.isLastVisible());
      }),
    );
  }

  protected send(): void {
    const id = this.nextId++;
    const message: Message = {
      id,
      author: AUTHORS[id % AUTHORS.length],
      text: LINES[id % LINES.length],
    };
    this.pending = true;
    this.messages$.next([...this.messages$.value, message]);

    // Read synchronously: the render is only scheduled at this point.
    this.heightAfterNext.set(this.threadEl.scrollHeight);
    this.heightInCallback.set(null);
    this.lastVisible.set(null);
    if (this.mode() === 'next') {
      this.scrollToBottom();
    }
  }

  protected px(value: number | null): string {
    return value === null ? '–' : `${value} px`;
  }

  private get threadEl(): HTMLElement {
    return this.thread().nativeElement;
  }

  private scrollToBottom(): void {
    this.threadEl.scrollTop = this.threadEl.scrollHeight;
  }

  /** True when the bottom of the last message is inside the thread box. */
  private isLastVisible(): boolean {
    const box = this.threadEl.getBoundingClientRect();
    const last = this.threadEl.querySelector('.message:last-child');
    return !!last && last.getBoundingClientRect().bottom <= box.bottom + 1;
  }
}
