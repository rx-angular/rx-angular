import {
  ApplicationRef,
  inject,
  Injectable,
  PendingTasks,
} from '@angular/core';
import { PLATFORM } from '@rx-angular/cdk/ssr';

/**
 * Tracks the time during which server-rendered DOM can still be claimed.
 *
 * Angular deletes every server view that was not claimed the first time the
 * application is stable. Until then a view created late still hydrates, so
 * holding a pending task is what keeps a template's DOM alive.
 *
 * @internal
 */
@Injectable({ providedIn: 'root' })
export class RxHydrationWindow {
  readonly #appRef = inject(ApplicationRef);
  readonly #pendingTasks = inject(PendingTasks);

  #open = inject(PLATFORM).isServerRendered;
  #watching = false;

  /**
   * Whether the view behind `anchor` has server DOM to claim. Has to be asked
   * while the directive on the anchor is created.
   *
   * It has none on the server, in a client-rendered app, after the first time
   * the app was stable, and in a view the client created (a route reached by
   * navigation, a control-flow branch entered later).
   */
  canClaim(anchor: Node): boolean {
    // A view that is being hydrated sits in the document already. A view the
    // client creates is built detached and inserted afterwards.
    return this.#open && anchor.isConnected;
  }

  /**
   * Keeps the application unstable until the returned function is called.
   *
   * Returns `null` when there is no server DOM left to keep alive.
   */
  hold(): VoidFunction | null {
    if (!this.#open) {
      return null;
    }
    const release = this.#pendingTasks.add();
    if (!this.#watching) {
      this.#watching = true;
      // Subscribed after the task is taken, so stability cannot be reported
      // before the first template holds it.
      this.#appRef.whenStable().then(() => (this.#open = false));
    }
    return release;
  }
}
