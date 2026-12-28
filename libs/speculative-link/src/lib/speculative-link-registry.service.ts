import { inject, Injectable } from '@angular/core';
import { Route } from '@angular/router';
import { MatcherService } from './matcher.service';
import type { SpeculativeLink } from './speculative-link.directive';

@Injectable({ providedIn: 'root' })
export class SpeculativeLinkRegistry {
  readonly #matcher = inject(MatcherService);

  readonly registeredElements = new WeakMap<Element, SpeculativeLink>();
  readonly intersectingElements = new Set<SpeculativeLink>();

  /** Whether a link in the viewport navigates to (or through) the route. */
  shouldPrefetch(route: Route): boolean {
    if (this.intersectingElements.size === 0) return false;
    const matches = this.#matcher.matcher(route);
    for (const link of this.intersectingElements) {
      const urlTree = link.urlTree();
      if (urlTree && matches(urlTree)) {
        return true;
      }
    }
    return false;
  }
}
