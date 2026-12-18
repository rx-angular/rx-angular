import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import {
  AutoSizeVirtualScrollStrategy,
  ListRange,
  RxVirtualFor,
  RxVirtualScrollViewportComponent,
} from '@rx-angular/template/virtual-scrolling';
import {
  combineLatest,
  defer,
  exhaustMap,
  fromEvent,
  merge,
  Observable,
  of,
  Subject,
} from 'rxjs';
import {
  filter,
  finalize,
  map,
  scan,
  startWith,
  switchMap,
  tap,
} from 'rxjs/operators';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { RemountDirective } from '../../../../shared/remount/remount.directive';
import { Message, MessageService } from './messages/messages.service';
import { Option, VF_DEMO_STYLES, VfSegmentedComponent } from './vf-demo-kit';

const BATCH_SIZE = 20;
const LOADER_ID = 'loading-older';
const LOADER_ROW: Message = {
  id: LOADER_ID,
  sender: 'them',
  text: '',
  sendAt: 0,
};

const ON_OFF: Option<boolean>[] = [
  { id: true, label: 'On' },
  { id: false, label: 'Off' },
];

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const REVERSE_CODE = `@Component({
  imports: [
    RxVirtualScrollViewportComponent,
    RxVirtualFor,
    AutoSizeVirtualScrollStrategy,
    DatePipe,
  ],
  template: \`
    <!-- starts at the newest message, keeps it in place on prepend -->
    <rx-virtual-scroll-viewport
      autosize
      keepScrolledIndexOnPrepend
      [initialScrollIndex]="batchSize - 1"
      (viewRange)="viewRange = $event"
    >
      <div
        class="message"
        *rxVirtualFor="let message of messages$; trackBy: 'id'"
      >
        <p>{{ message.text }}</p>
        <time>{{ message.sendAt | date: 'EEE HH:mm' }}</time>
      </div>
    </rx-virtual-scroll-viewport>
  \`,
})
export class ChatComponent {
  private readonly messageService = inject(MessageService);
  readonly batchSize = 20;
  viewRange: ListRange = { start: 0, end: 0 };
  private oldest: Message | null = null;

  // emits when the user scrolls up past the first message (wheel or scroll bar)
  readonly reachedTop$ = new Subject<void>();

  readonly messages$ = this.reachedTop$.pipe(
    filter(() => this.viewRange.start === 0), // the first message is rendered
    startWith(undefined), // the newest batch on load
    exhaustMap(() =>
      this.messageService.getMessages(this.oldest, this.batchSize),
    ),
    scan((messages, older) => [...older, ...messages], [] as Message[]),
    tap((messages) => (this.oldest = messages[0] ?? null)),
  );
}`;

@Component({
  selector: 'rxa-virtual-for-reverse-infinite-scroll',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RemountDirective,
    RxVirtualScrollViewportComponent,
    RxVirtualFor,
    AutoSizeVirtualScrollStrategy,
    DatePipe,
    CodeHighlightComponent,
    DocsLinkComponent,
    VfSegmentedComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/how-to/virtual-scroll-recipes#reverse-infinite-scroll-keepscrolledindexonprepend"
      source="apps/demos/src/app/features/template/rx-virtual-for/virtual-rendering"
    />

    <h2>rxVirtualFor: reverse infinite scroll</h2>
    <p class="text-muted">
      A chat that starts at the newest message. Scroll up past the first
      message: the next {{ batchSize }} older messages load and are put in front
      of the list, and with <code>keepScrolledIndexOnPrepend</code> the message
      you were reading stays where it is. Turn it off and scroll up again to see
      the list jump instead.
    </p>

    <div class="card p-3 mb-3">
      <div class="vf-toolbar">
        <rxa-vf-segmented
          label="keepScrolledIndexOnPrepend"
          [code]="true"
          [options]="onOff"
          [(value)]="keepScrolledIndex"
        />
        <rxa-vf-segmented
          label="Loading row at the top"
          [options]="onOff"
          [(value)]="showLoadingRow"
        />
        <div class="actions">
          <button
            type="button"
            class="btn btn-sm btn-primary"
            [disabled]="loadingOlder() || reachedBeginning()"
            (click)="loadOlder()"
          >
            Load older messages
          </button>
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            (click)="startOver()"
          >
            Start over
          </button>
        </div>
      </div>

      <dl class="vf-stats">
        <div class="rxa-stat vf-stat--accent">
          <dt>Messages loaded</dt>
          <dd>
            {{ loaded() }} <small>of {{ total }}</small>
          </dd>
        </div>
        <div class="rxa-stat">
          <dt>
            <code>scrolledIndex<wbr />Change</code>
          </dt>
          <dd>{{ scrolledIndex() }}</dd>
        </div>
        <div class="rxa-stat">
          <dt>History</dt>
          <dd class="status" role="status">
            @if (loadingOlder()) {
              Loading
            } @else if (reachedBeginning()) {
              Complete
            } @else {
              Scroll up for more
            }
          </dd>
        </div>
      </dl>

      <div class="rxa-viewport-card chat">
        <ng-container *rxaRemount="run()">
          <rx-virtual-scroll-viewport
            autosize
            [tombstoneSize]="72"
            [keepScrolledIndexOnPrepend]="keepScrolledIndex()"
            [initialScrollIndex]="batchSize - 1"
            (viewRange)="viewRange = $event"
            (scrolledIndexChange)="scrolledIndex.set($event)"
          >
            <div
              class="message"
              [class.message--me]="item.sender === 'me'"
              *rxVirtualFor="let item of rows$; trackBy: 'id'"
            >
              @if (item.id === loaderId) {
                <span class="loading-row">Loading older messages…</span>
              } @else {
                <div class="bubble">
                  <p>{{ item.text }}</p>
                  <time>{{ item.sendAt | date: 'EEE HH:mm' : 'UTC' }}</time>
                </div>
              }
            </div>
          </rx-virtual-scroll-viewport>
        </ng-container>
      </div>
      <p class="vf-hint mt-2 mb-0">
        The loading row is a row of the list, like in most chat apps: it is
        added in front of the messages while the request runs and removed when
        the batch arrives, and the message you read still does not move.
      </p>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="chat.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    VF_DEMO_STYLES,
    `
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }
      .status {
        font-size: 0.9rem;
      }
      .chat {
        position: relative;
        height: 380px;
      }
      .message {
        left: 0;
        width: 100%;
        box-sizing: border-box;
        display: flex;
        padding: 0.35rem 0.75rem;
      }
      .message--me {
        justify-content: flex-end;
      }
      .bubble {
        max-width: min(80%, 28rem);
        padding: 0.5rem 0.75rem;
        border-radius: var(--rxa-radius);
        border: 1px solid var(--rxa-border);
        background: var(--rxa-surface-2);
        color: var(--rxa-text);
      }
      .message--me .bubble {
        background: var(--rxa-info-bg);
      }
      .bubble p {
        margin: 0;
        font-size: 0.875rem;
        line-height: 1.4;
      }
      .bubble time {
        display: block;
        margin-top: 0.2rem;
        font-size: 0.75rem;
        color: var(--rxa-text-muted);
        font-variant-numeric: tabular-nums;
      }
      .loading-row {
        display: block;
        width: 100%;
        padding: 0.75rem;
        text-align: center;
        font-size: 0.85rem;
        color: var(--rxa-text-muted);
      }
    `,
  ],
})
export class VirtualForReverseInfiniteScrollComponent {
  protected readonly exampleCode = REVERSE_CODE;
  protected readonly batchSize = BATCH_SIZE;
  protected readonly loaderId = LOADER_ID;
  protected readonly onOff = ON_OFF;

  private readonly messageService = inject(MessageService);
  protected readonly total = this.messageService.total;

  protected readonly keepScrolledIndex = signal(true);
  protected readonly showLoadingRow = signal(true);
  /** Bumped by "Start over": a new viewport starts a new conversation. */
  protected readonly run = signal(0);

  protected readonly scrolledIndex = signal(0);
  protected readonly loaded = signal(0);
  /** A history request is in flight. */
  protected readonly loadingOlder = signal(false);
  /** The backend has no older messages. */
  protected readonly reachedBeginning = signal(false);

  protected viewRange: ListRange = { start: 0, end: 0 };
  private oldest: Message | null = null;
  private readonly loadRequest$ = new Subject<void>();

  private readonly viewport = viewChild(RxVirtualScrollViewportComponent);
  /** Re-emits whenever "Start over" swaps the viewport instance. */
  private readonly viewport$ = toObservable(this.viewport);
  private readonly loadingOlder$ = toObservable(this.loadingOlder);
  private readonly showLoadingRow$ = toObservable(this.showLoadingRow);

  /**
   * What gets rendered: the messages plus, while a history request runs, a
   * loading row at the very top. Every new viewport subscribes again and
   * starts a fresh conversation.
   */
  protected readonly rows$: Observable<Message[]> = defer(() => {
    this.reset();
    return combineLatest([
      this.messages(),
      this.loadingOlder$,
      this.showLoadingRow$,
    ]);
  }).pipe(
    // only for history requests: during the first load there is nothing to
    // keep in place, and a lone loading row would take the initialScrollIndex
    map(([messages, loading, showRow]) =>
      loading && showRow && messages.length > 0
        ? [LOADER_ROW, ...messages]
        : messages,
    ),
  );

  loadOlder(): void {
    this.viewport()?.scrollToIndex(0);
    this.loadRequest$.next();
  }

  startOver(): void {
    this.run.update((run) => run + 1);
  }

  private reset(): void {
    this.oldest = null;
    this.viewRange = { start: 0, end: 0 };
    this.loaded.set(0);
    this.scrolledIndex.set(0);
    this.loadingOlder.set(false);
    this.reachedBeginning.set(false);
  }

  private messages(): Observable<Message[]> {
    return merge(
      // the newest batch on load
      of(null),
      this.loadRequest$,
      /*
       * Follow-up requests need real user input: passive scroll changes (the
       * initial scroll, prepend compensation, measurement corrections) must
       * never trigger a request, or a fresh page chain-loads on its own. Two
       * gestures ask for older messages:
       * - wheel or trackpad upwards, which also fires while the scroll
       *   position is already at the very top, where no scroll events exist
       * - dragging the scroll bar (or keyboard scrolling) to the very top;
       *   scrollTop 0 means the first message is in view, even before
       *   viewRange catches up
       */
      this.viewport$.pipe(
        filter(
          (viewport): viewport is RxVirtualScrollViewportComponent =>
            !!viewport,
        ),
        switchMap((viewport) => {
          const scrollElement = viewport.getScrollElement();
          let lastScrollTop = scrollElement.scrollTop;
          let lastWheel = 0;
          return merge(
            fromEvent<WheelEvent>(scrollElement, 'wheel').pipe(
              filter((event) => event.deltaY < 0),
              // one trigger per gesture: a trackpad fling keeps sending wheel
              // events for seconds, only the first after a pause counts
              filter(() => {
                const now = Date.now();
                const isGestureStart = now - lastWheel > 400;
                lastWheel = now;
                return isGestureStart;
              }),
              // only when the first message is rendered
              filter(() => this.viewRange.start === 0),
            ),
            fromEvent(scrollElement, 'scroll').pipe(
              filter(() => {
                const scrollTop = scrollElement.scrollTop;
                const scrolledUp = scrollTop < lastScrollTop;
                lastScrollTop = scrollTop;
                return scrolledUp && scrollTop === 0;
              }),
            ),
          );
        }),
      ),
    ).pipe(
      filter(() => !this.reachedBeginning() && !this.loadingOlder()),
      exhaustMap(() => this.fetchOlder()),
      scan((messages, older) => [...older, ...messages], [] as Message[]),
      tap((messages) => {
        this.oldest = messages[0] ?? null;
        this.loaded.set(messages.length);
        if (messages.length >= this.total) {
          this.reachedBeginning.set(true);
        }
      }),
      startWith([] as Message[]),
    );
  }

  /** Fetches the next page of history and shows the request in the UI. */
  private fetchOlder(): Observable<Message[]> {
    return defer(() => {
      this.loadingOlder.set(true);
      return this.messageService.getMessages(this.oldest, BATCH_SIZE);
    }).pipe(
      tap((batch) => {
        if (batch.length === 0) {
          this.reachedBeginning.set(true);
        }
      }),
      finalize(() => this.loadingOlder.set(false)),
    );
  }
}
