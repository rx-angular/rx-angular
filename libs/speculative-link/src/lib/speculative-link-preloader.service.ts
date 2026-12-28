import { inject, Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { catchError, EMPTY, Observable } from 'rxjs';
import { canSpeculate, SPECULATIVE_LINK_CONFIG } from './config';
import { SpeculativeLinkRegistry } from './speculative-link-registry.service';

@Injectable({ providedIn: 'root' })
export class SpeculativeLinkPreloader implements PreloadingStrategy {
  readonly #loading = new Set<Route>();
  readonly #registry = inject(SpeculativeLinkRegistry);
  readonly #config = inject(SPECULATIVE_LINK_CONFIG);

  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    if (
      this.#loading.has(route) ||
      !canSpeculate(this.#config, route) ||
      !this.#registry.shouldPrefetch(route)
    ) {
      return EMPTY;
    }

    this.#loading.add(route);
    return load().pipe(
      // Like PreloadAllModules: a failed preload must not break the others. Forget the route so it can be retried.
      catchError(() => {
        this.#loading.delete(route);
        return EMPTY;
      }),
    );
  }
}
