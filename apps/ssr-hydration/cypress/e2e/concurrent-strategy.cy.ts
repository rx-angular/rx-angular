/**
 * Hydration e2e coverage for a concurrent strategy.
 *
 * Route `/concurrent`
 * (`apps/ssr-hydration/src/app/demos/concurrent-strategy-demo.component.ts`)
 * renders 100 rows with `rxFor` and the `normal` strategy. In the browser every
 * row blocks for 2 ms, so the list needs many frames.
 *
 * Angular removes the server-rendered DOM that nobody claimed as soon as the
 * app is stable. The rows scheduled by the strategy are pending tasks of the
 * app, so Angular waits for them and `rxFor` hydrates every row. Without that,
 * the rows are removed and created again one frame after the other.
 */
const ROWS = 100;
const RENDER_TIMEOUT = 20000;

type RowWindow = Window & { removedRows?: number };

/** Counts the rows that are removed from the document, from the first byte on. */
function countRemovedRows(win: RowWindow) {
  win.removedRows = 0;
  new win.MutationObserver((mutations) => {
    for (const mutation of mutations) {
      mutation.removedNodes.forEach((node) => {
        if (node.nodeType !== 1) {
          return;
        }
        const element = node as Element;
        win.removedRows +=
          (element.matches('.concurrent-row') ? 1 : 0) +
          element.querySelectorAll('.concurrent-row').length;
      });
    }
  }).observe(win.document, { childList: true, subtree: true });
}

describe('RxAngular SSR Hydration - concurrent strategy', () => {
  it('renders the rows on the server', () => {
    cy.request('/concurrent')
      .its('body')
      .then((html: string) => {
        expect(Cypress.$(html).find('.concurrent-row').length).to.equal(ROWS);
      });
  });

  it('hydrates the server-rendered rows instead of creating them again', () => {
    cy.visit('/concurrent', { onBeforeLoad: countRemovedRows });

    cy.get('.concurrent-list[data-rendered="true"]', {
      timeout: RENDER_TIMEOUT,
    }).should('exist');

    cy.get('.concurrent-row').should('have.length', ROWS);
    cy.window().its('removedRows').should('equal', 0);
  });

  it('keeps the rows once the page is hydrated', () => {
    cy.visit('/concurrent', { onBeforeLoad: countRemovedRows });

    // Angular drops the `ngh` attribute of a component once it hydrated it and
    // removes unclaimed DOM only after that.
    cy.get('[ngh]', { timeout: RENDER_TIMEOUT }).should('not.exist');
    cy.get('.concurrent-list[data-rendered="true"]', {
      timeout: RENDER_TIMEOUT,
    }).should('exist');

    cy.get('.concurrent-row').should('have.length', ROWS);
    cy.window().its('removedRows').should('equal', 0);
  });
});
