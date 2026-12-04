import {
  ChangeDetectorRef,
  DestroyRef,
  Directive,
  ErrorHandler,
  inject,
  input,
  NgZone,
  OnChanges,
  OnInit,
  output,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import {
  RxStrategyNames,
  RxStrategyProvider,
} from '@rx-angular/cdk/render-strategies';
import {
  BehaviorSubject,
  EMPTY,
  isObservable,
  NextObserver,
  Observable,
  of,
} from 'rxjs';
import {
  catchError,
  distinctUntilChanged,
  map,
  startWith,
  switchMap,
  take,
} from 'rxjs/operators';
import { RxHydrationWindow } from './hydration-window';

type RxHydrateStrategy =
  | RxStrategyNames<string>
  | Observable<RxStrategyNames<string>>
  | null
  | undefined;

/**
 * @Directive RxHydrate
 *
 * @description
 *
 * The `*rxHydrate` directive turns its template into a hydration boundary that
 * is hydrated as a task of its own on RxAngular's concurrent scheduler.
 *
 * Angular hydrates everything that is part of the first change detection pass
 * in one go. On a large server-rendered page that is one long task, during
 * which the page can't respond to input. A boundary is left out of that pass.
 * Its server-rendered DOM stays in place, and the work of claiming it is
 * queued with a render strategy, so the scheduler can yield to the browser
 * between boundaries.
 *
 * On the server, and for views the client creates itself (a route reached by
 * navigation, a control-flow branch entered later), there is no server DOM to
 * claim and the template is rendered right away, the way `*ngIf="true"` would.
 *
 * ### Usage
 *
 * ```html
 * <app-hero *rxHydrate />
 * <app-rail *rxHydrate="'low'" />
 * <app-footer *rxHydrate="'idle'; renderCallback: footerHydrated$" />
 * ```
 *
 * ### Things to know
 *
 * - The application is kept unstable until the last boundary has hydrated,
 *   which is what keeps Angular from deleting the server DOM. Everything that
 *   waits for stability waits with it, event replay included.
 * - A boundary is the unit of work. The scheduler yields between boundaries
 *   and never inside one.
 * - The directive renders nothing else in its place. There is no suspense
 *   template: the server-rendered DOM is what the user sees until the claim.
 *
 * @docsCategory RxHydrate
 * @docsPage RxHydrate
 * @publicApi
 * @developerPreview
 */
@Directive({ selector: '[rxHydrate]' })
export class RxHydrate implements OnChanges, OnInit {
  readonly #strategyProvider = inject(RxStrategyProvider);
  readonly #templateRef = inject<TemplateRef<void>>(TemplateRef);
  // Injected with the directive and not when the view is created: the
  // container collects its server views the moment it is first created.
  readonly #viewContainerRef = inject(ViewContainerRef);
  readonly #cdRef = inject(ChangeDetectorRef);
  readonly #ngZone = inject(NgZone);
  readonly #errorHandler = inject(ErrorHandler);
  readonly #destroyRef = inject(DestroyRef);

  /**
   * Set while the boundary still has server DOM to claim. Calling it lets the
   * application become stable again.
   */
  readonly #release = claim(
    inject(RxHydrationWindow),
    this.#viewContainerRef.element.nativeElement,
  );

  readonly #strategy$ = new BehaviorSubject<RxHydrateStrategy>(undefined);

  #state: 'pending' | 'rendered' | 'failed' = 'pending';

  /**
   * @description
   * The render strategy the boundary is hydrated with, as a name or as an
   * `Observable` of names. Defaults to the primary strategy.
   *
   * A strategy that arrives before the boundary has hydrated replaces the
   * queued one. An unknown name falls back to the primary strategy, and a
   * strategy that does not run its work (`noop`) hydrates the boundary as
   * soon as it emits.
   *
   * @example
   * ```html
   * <app-hero *rxHydrate="'userBlocking'" />
   * <app-footer *rxHydrate="'idle'" />
   * <app-rail *rxHydrate="strategy$" />
   * ```
   */
  readonly strategy = input<RxHydrateStrategy | ''>('', {
    alias: 'rxHydrate',
  });

  /**
   * @description
   * An observer that is notified once the boundary is rendered. In the browser
   * that is when its server-rendered DOM has been claimed.
   *
   * @example
   * ```html
   * <app-rail *rxHydrate="'low'; renderCallback: railHydrated$" />
   * ```
   */
  readonly renderCallback = input<NextObserver<void> | undefined>(undefined, {
    alias: 'rxHydrateRenderCallback',
  });

  /**
   * @description
   * Whether the component that declares the boundary is change detected after
   * the boundary has hydrated. Needed when that component queries the content
   * of the boundary with `viewChild` or `contentChild`.
   *
   * Defaults to the `parent` setting of the render strategies config.
   */
  readonly renderParent = input(this.#strategyProvider.config.parent, {
    alias: 'rxHydrateParent',
  });

  /**
   * @description
   * Whether the boundary is hydrated inside of `NgZone`. Without it, the event
   * listeners of the boundary's template are registered outside of the zone.
   *
   * Defaults to the `patchZone` setting of the render strategies config.
   */
  readonly patchZone = input(this.#strategyProvider.config.patchZone, {
    alias: 'rxHydratePatchZone',
  });

  /**
   * @description
   * Emits once the boundary is rendered. In the browser that is when its
   * server-rendered DOM has been claimed.
   */
  readonly rendered = output<void>();

  constructor() {
    if (this.#release) {
      // Covers a boundary that is destroyed before it could hydrate.
      this.#destroyRef.onDestroy(this.#release);
    }
  }

  ngOnChanges(): void {
    this.#strategy$.next(this.strategy());
  }

  ngOnInit(): void {
    if (!this.#release) {
      // Nothing to claim, so nothing to wait for. The view is part of the
      // change detection pass that is running, errors included.
      this.#createView();
      this.#state = 'rendered';
      this.#notifyRendered();
      return;
    }

    const subscription = this.#strategy$
      .pipe(
        // Every input change pushes the strategy. Only a new one counts.
        distinctUntilChanged(),
        switchMap((strategy) =>
          isObservable(strategy)
            ? strategy.pipe(
                // The boundary is queued before the first name arrives, so one
                // that never arrives cannot hold the application unstable.
                startWith(undefined),
                catchError((error) => {
                  this.#errorHandler.handleError(error);
                  return EMPTY;
                }),
              )
            : of(strategy),
        ),
        map((name) => this.#strategyName(name)),
        distinctUntilChanged(),
        // A new strategy cancels the queued task and queues the boundary again.
        switchMap((strategy) =>
          this.#strategyProvider
            .schedule(() => this.#render(), {
              strategy,
              patchZone: this.patchZone() ? this.#ngZone : false,
            })
            .pipe(map(() => strategy)),
        ),
        take(1),
      )
      .subscribe({
        next: (strategy) => {
          // Still pending if the strategy emitted without running the work,
          // which is what `noop` does.
          this.#render();
          if (this.#state !== 'rendered') {
            return;
          }
          if (this.renderParent()) {
            this.#strategyProvider.scheduleCD(this.#cdRef, {
              strategy,
              patchZone: this.patchZone() ? this.#ngZone : false,
            });
          }
          this.#notifyRendered();
        },
        error: (error) => {
          this.#errorHandler.handleError(error);
          this.#render();
        },
      });

    this.#destroyRef.onDestroy(() => subscription.unsubscribe());
  }

  /**
   * The work that is queued. It lets the application become stable again
   * however it ends, and reports whether the view is there.
   */
  #render(): boolean {
    if (this.#state !== 'pending') {
      return false;
    }
    try {
      this.#createView();
      this.#state = 'rendered';
    } catch (error) {
      this.#state = 'failed';
      // Queued work runs in the scheduler's loop, where nothing catches it.
      this.#errorHandler.handleError(error);
    } finally {
      this.#release?.();
    }
    return this.#state === 'rendered';
  }

  /**
   * In the browser, Angular matches the view against the server view of the
   * container and claims that DOM instead of creating it.
   *
   * It has to be the first view the container gets: any other view created
   * before it makes Angular discard the server DOM.
   */
  #createView(): void {
    this.#viewContainerRef
      .createEmbeddedView(this.#templateRef)
      .detectChanges();
  }

  #notifyRendered(): void {
    this.renderCallback()?.next();
    this.rendered.emit();
  }

  #strategyName(name: string | null | undefined): string {
    return name && this.#strategyProvider.strategies[name]
      ? name
      : this.#strategyProvider.primaryStrategy;
  }
}

function claim(
  hydrationWindow: RxHydrationWindow,
  anchor: Node,
): VoidFunction | null {
  return hydrationWindow.canClaim(anchor) ? hydrationWindow.hold() : null;
}
