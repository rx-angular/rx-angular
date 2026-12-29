import {
  ApplicationRef,
  inject,
  Injectable,
  PendingTasks,
} from '@angular/core';
import { PLATFORM } from '@rx-angular/cdk/ssr';

/**
 * Tracks the time during which the stability of the application decides what
 * becomes of server-rendered DOM.
 *
 * On the server, Angular serializes the page the first time the application
 * is stable. A view that is created later is not part of it.
 *
 * In the browser, Angular deletes every server view that was not claimed the
 * first time the application is stable. It keeps `@defer (hydrate …)` blocks
 * that have not hydrated yet, and does the same for each of them once it has:
 * the window opens again for the views inside of the block.
 *
 * On both sides, holding a pending task is what keeps a template in the page.
 *
 * @internal
 */
@Injectable({ providedIn: 'root' })
export class RxHydrationWindow {
  readonly #appRef = inject(ApplicationRef);
  readonly #pendingTasks = inject(PendingTasks);
  readonly #platform = inject(PLATFORM);

  #open = this.#platform.isServer;

  /**
   * Whether the page is being rendered for a browser to hydrate. Every view
   * that is created on the scheduler has to be awaited then: the page is
   * serialized as soon as the application is stable.
   */
  readonly rendersOnServer = this.#platform.isServer;

  /**
   * Whether the view behind `anchor` has server DOM to claim. Has to be asked
   * while the directive on the anchor is created.
   *
   * It has none on the server, in a client-rendered app, and in a view the
   * client created (a route reached by navigation, a control-flow branch
   * entered later).
   */
  canClaim(anchor: Node): boolean {
    // A view that is being hydrated sits in the document already. A view the
    // client creates is built detached and inserted afterwards.
    if (!this.#platform.isServerRendered || !anchor.isConnected) {
      return false;
    }
    this.#openUntilStable();
    return true;
  }

  /**
   * Keeps the application unstable until the returned function is called.
   *
   * Returns `null` when there is no server DOM left to keep alive.
   */
  hold(): VoidFunction | null {
    return this.#open ? this.#pendingTasks.add() : null;
  }

  #openUntilStable(): void {
    if (this.#open) {
      return;
    }
    this.#open = true;
    // This runs in the middle of a change detection pass. The directives in
    // it have to take their task before the stability of the application is
    // asked for.
    queueMicrotask(() =>
      this.#appRef.whenStable().then(() => (this.#open = false)),
    );
  }
}
