/// <reference types="cypress" />

/**
 * Commands shared by the specs of the demo.
 *
 * Angular discards server-rendered DOM it could not claim without an error. In
 * a development build it counts what it discarded
 * (`ngDevMode.dehydratedViewsRemoved`), in a production build it does not. So
 * the specs also remember which rails the server sent: a rail that was
 * rendered again is a different element than the one that was kept.
 */

/** What became of the server-rendered page once the application was stable. */
interface HydrationReading {
  /** Rails in the document. */
  rails: number;
  /** Rails that are still the element the server sent. */
  keptRails: number;
  /** Server views Angular discarded. `null` in a production build. */
  viewsRemoved: number | null;
  /** `*rxHydrate` boundaries that reported back. */
  boundaries: number;
}

interface DemoWindow {
  __rxHydrateProbe?: { boundaries: number[]; stableAt: number | null };
  ngDevMode?: false | { dehydratedViewsRemoved: number };
}

// eslint-disable-next-line @typescript-eslint/no-namespace
declare namespace Cypress {
  interface Chainable {
    /**
     * Loads a page of the demo from the server, marks the rails the server
     * sent with `data-from-server`, and waits until the application is stable.
     */
    visitServerRendered(url: string): Chainable<void>;

    /**
     * Reads what became of the server-rendered rails. Waits a moment first:
     * views nobody claimed are removed, and rendered again, shortly after the
     * application is stable.
     */
    hydrationReading(): Chainable<HydrationReading>;

    /** Waits until the application was stable for the first time. */
    appStable(): Chainable<void>;
  }
}

Cypress.Commands.add('appStable', () => {
  cy.window().should((win) => {
    expect(
      (win as unknown as DemoWindow).__rxHydrateProbe?.stableAt,
      'stable',
    ).to.be.a('number');
  });
});

Cypress.Commands.add('visitServerRendered', (url: string) => {
  cy.visit(url, {
    onBeforeLoad(win) {
      // Runs before the application's scripts do.
      win.document.addEventListener('readystatechange', () => {
        if (win.document.readyState === 'interactive') {
          win.document
            .querySelectorAll('app-rail')
            .forEach((rail) => rail.setAttribute('data-from-server', ''));
        }
      });
    },
  });
  cy.appStable();
});

Cypress.Commands.add('hydrationReading', () => {
  cy.wait(300);
  return cy.window().then((win) => {
    const { ngDevMode, __rxHydrateProbe } = win as unknown as DemoWindow;
    return {
      rails: win.document.querySelectorAll('app-rail').length,
      keptRails: win.document.querySelectorAll('app-rail[data-from-server]')
        .length,
      viewsRemoved: ngDevMode ? ngDevMode.dehydratedViewsRemoved : null,
      boundaries: __rxHydrateProbe?.boundaries.length ?? 0,
    };
  });
});
