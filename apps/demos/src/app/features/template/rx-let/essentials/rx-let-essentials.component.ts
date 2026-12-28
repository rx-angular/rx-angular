import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  DoCheck,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { rxEffects } from '@rx-angular/state/effects';
import { RxLet } from '@rx-angular/template/let';
import {
  concatWith,
  interval,
  map,
  mergeMap,
  NEVER,
  Observable,
  Subject,
  takeUntil,
  throwError,
  timer,
} from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';

interface Member {
  id: number;
  name: string;
  role: string;
}

type Scenario = 'load' | 'slow' | 'empty' | 'fail';

const TEAM: Member[] = [
  { id: 1, name: 'Ada Lovelace', role: 'Engineer' },
  { id: 2, name: 'Grace Hopper', role: 'Compiler lead' },
  { id: 3, name: 'Margaret Hamilton', role: 'Flight software' },
];

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const RX_LET_CODE = `@Component({
  imports: [RxLet],
  template: \`
    <ul
      *rxLet="
        team$();
        let team;
        suspense: loading;
        error: failed;
        complete: done
      "
    >
      @for (member of team; track member.id) {
        <li>{{ member.name }}</li>
      } @empty {
        <li>No members yet.</li>
      }
    </ul>
    <ng-template #loading><app-skeleton /></ng-template>
    <ng-template #failed let-error="error">{{ error.message }}</ng-template>
    <ng-template #done let-team>Done: {{ team.length }} members.</ng-template>

    <!-- a signal works too -->
    <span *rxLet="seconds; let s">{{ s }} s</span>
  \`,
})
export class TeamComponent {
  team$ = signal(fetchTeam()); // a click sets a new Observable: rxLet switches
  seconds = signal(0);
}`;

/**
 * Counts how often the view it sits in is checked, and writes the count
 * straight into its element, so displaying it never triggers another check.
 */
@Directive({ selector: '[rxaCheckCount]', standalone: true })
class CheckCountDirective implements DoCheck {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private checks = 0;

  ngDoCheck(): void {
    this.element.nativeElement.textContent = String(++this.checks);
  }
}

@Component({
  selector: 'rxa-rx-let-essentials',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RxLet,
    CheckCountDirective,
    DocsLinkComponent,
    CodeHighlightComponent,
  ],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-let"
      source="apps/demos/src/app/features/template/rx-let/essentials"
    />

    <h2>rxLet: suspense, error and complete</h2>
    <p class="text-muted">
      <code>*rxLet</code> binds an Observable or a signal and renders one
      template per phase of the source: <code>suspense</code> while it waits,
      the value on <code>next</code>, <code>error</code> when it fails and
      <code>complete</code> when it ends. Each button swaps in a new request.
    </p>

    <div class="card p-3 mb-3">
      <div class="actions">
        <button class="btn btn-primary" (click)="load('load')">Load</button>
        <button class="btn btn-outline-primary" (click)="load('slow')">
          Load slowly
        </button>
        <button class="btn btn-outline-secondary" (click)="load('empty')">
          Load empty
        </button>
        <button class="btn btn-outline-danger" (click)="load('fail')">
          Fail
        </button>
        <button class="btn btn-outline-success" (click)="complete()">
          Complete
        </button>
      </div>

      <div class="stage">
        <div
          class="view"
          data-kind="next"
          *rxLet="
            team$();
            let team;
            suspense: loading;
            error: failed;
            complete: done
          "
        >
          <span class="tag">next · value</span>
          <ul class="members">
            @for (member of team; track member.id) {
              <li>
                <span class="avatar">{{ initials(member.name) }}</span>
                <span class="who">
                  <strong>{{ member.name }}</strong>
                  <small class="text-muted">{{ member.role }}</small>
                </span>
              </li>
            } @empty {
              <li class="empty text-muted">
                No members yet. The value arrived, it is just empty.
              </li>
            }
          </ul>
        </div>

        <ng-template #loading>
          <div class="view" data-kind="suspense" aria-busy="true">
            <span class="tag">suspense template</span>
            <ul class="members" aria-label="Loading the team">
              @for (row of skeletonRows; track row) {
                <li>
                  <span class="avatar shimmer"></span>
                  <span class="who">
                    <span class="bar shimmer"></span>
                    <span class="bar bar--short shimmer"></span>
                  </span>
                </li>
              }
            </ul>
          </div>
        </ng-template>

        <ng-template #failed let-error="error">
          <div class="view" data-kind="error" role="alert">
            <span class="tag">error template</span>
            <p class="message">
              <strong>Could not load the team.</strong>
              <span class="text-muted">{{ describe(error) }}</span>
            </p>
            <button
              class="btn btn-sm btn-outline-danger"
              (click)="load('load')"
            >
              Retry
            </button>
          </div>
        </ng-template>

        <ng-template #done let-team>
          <div class="view" data-kind="complete">
            <span class="tag">complete template</span>
            <p class="message">
              <strong>The source completed.</strong>
              <span class="text-muted">
                @if (team) {
                  Its last value had {{ team.length }} members.
                } @else {
                  It ended before any value arrived.
                }
              </span>
            </p>
            <button
              class="btn btn-sm btn-outline-primary"
              (click)="load('load')"
            >
              Load again
            </button>
          </div>
        </ng-template>
      </div>
    </div>

    <div class="card p-3 mb-3 signal-row">
      <div class="stats">
        <span class="stat">
          <code>*rxLet="seconds"</code>
          <strong *rxLet="seconds; let s" class="num"
            >{{ s }} s<span class="sub">
              · view checks <b rxaCheckCount></b></span
          ></strong>
        </span>
        <span class="stat">
          Component checks <b class="num" rxaCheckCount></b>
        </span>
      </div>
      <small class="text-muted">
        The signal ticks every second and re-renders only the rxLet view. The
        component is checked only when you click.
      </small>
    </div>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="team.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .stage {
        margin-top: 0.75rem;
        min-height: 9.5rem;
      }
      .view {
        position: relative;
        min-height: 9.5rem;
        padding: 0.75rem;
        padding-top: 2rem;
        border-radius: var(--rxa-radius-sm);
        /* the phase is named by the tag; the border only takes a hint of its color */
        border: 1px solid
          color-mix(in srgb, var(--kind-color) 35%, var(--rxa-border));
        background: var(--rxa-surface-2);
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
      .tag {
        position: absolute;
        top: 0.5rem;
        left: 0.75rem;
        font-family: var(--rxa-mono);
        font-size: 0.72rem;
        font-weight: 600;
        padding: 0.1rem 0.5rem;
        border-radius: var(--rxa-radius-pill);
        color: var(--kind-color);
        background: var(--kind-bg);
      }
      .members {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.5rem;
      }
      .members li {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        min-width: 0;
      }
      .avatar {
        flex: none;
        display: inline-grid;
        place-items: center;
        width: 1.9rem;
        height: 1.9rem;
        border-radius: 50%;
        font-size: 0.72rem;
        font-weight: 700;
        color: var(--rxa-brand-text);
        /* a light tint keeps the initials at 4.6:1 or more */
        background: rgba(var(--rxa-brand-rgb), 0.08);
      }
      .who {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        column-gap: 0.5rem;
        min-width: 0;
        flex: 1;
      }
      .empty {
        min-height: 1.9rem;
      }
      .bar {
        display: block;
        height: 0.6rem;
        width: min(12rem, 70%);
        border-radius: var(--rxa-radius-pill);
      }
      .bar--short {
        width: min(7rem, 40%);
        margin-top: 0.35rem;
      }
      .who:has(.bar) {
        display: block;
      }
      .shimmer {
        background: linear-gradient(
          90deg,
          var(--rxa-surface-3) 25%,
          var(--rxa-border) 50%,
          var(--rxa-surface-3) 75%
        );
        background-size: 200% 100%;
        animation: shimmer 1.2s linear infinite;
      }
      @keyframes shimmer {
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
      .message {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        margin: 0 0 0.75rem;
      }
      .signal-row {
        display: grid;
        gap: 0.4rem;
      }
      .stats {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.4rem 1.5rem;
      }
      .stat {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.5rem;
      }
      .num {
        font-variant-numeric: tabular-nums;
      }
      .sub {
        font-size: 0.8rem;
        font-weight: 400;
        color: var(--rxa-text-muted);
      }
      .sub b {
        color: var(--rxa-text);
      }
    `,
  ],
})
export class RxLetEssentialsComponent {
  protected readonly exampleCode = RX_LET_CODE;
  protected readonly skeletonRows = [1, 2, 3];

  /** Completes the request that is currently live. */
  private readonly complete$ = new Subject<void>();

  /** The current request. Each click swaps in a new Observable. */
  protected readonly team$ = signal<Observable<Member[]>>(this.request('load'));

  /** A signal, bound to rxLet directly. */
  protected readonly seconds = signal(0);

  constructor() {
    rxEffects(({ register }) =>
      register(interval(1000), () => this.seconds.update((s) => s + 1)),
    );
  }

  load(scenario: Scenario): void {
    this.team$.set(this.request(scenario));
  }

  complete(): void {
    this.complete$.next();
  }

  protected initials(name: string): string {
    return name
      .split(' ')
      .map((part) => part[0])
      .join('');
  }

  protected describe(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  /**
   * A simulated live query: it answers after a delay and then stays open, like
   * a websocket or a store, until "Complete" ends it.
   */
  private request(scenario: Scenario): Observable<Member[]> {
    const answer$: Observable<Member[]> =
      scenario === 'fail'
        ? timer(900).pipe(
            mergeMap(() =>
              throwError(() => new Error('503 Service Unavailable')),
            ),
          )
        : timer(scenario === 'slow' ? 2500 : 900).pipe(
            map(() => (scenario === 'empty' ? [] : TEAM)),
          );
    return answer$.pipe(concatWith(NEVER), takeUntil(this.complete$));
  }
}
