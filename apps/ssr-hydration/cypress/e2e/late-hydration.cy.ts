/**
 * Late-created hosts e2e coverage for the Virtual View directive.
 *
 * Route `/late` (`apps/ssr-hydration/src/app/demos/late-host-demo.component.ts`)
 * server-renders a grid of 40 rows into a view container. In the browser the
 * same grid is created only after `HydrationTracker` reports the page hydrated.
 * Because the grid's server DOM stays unclaimed until then, the tracker gives up
 * on its 10 s safety timeout, so virtual views are already enabled when the
 * hosts are created. This is how a widget slot that waits for lazy widget types
 * behaves on a slow device.
 *
 * The grid is its own scroll container, so the specs scroll `.late-grid`, not
 * the window.
 *
 * Each row's content is a plain anchor whose Angular click listener prevents the
 * navigation and increments a counter. A server-rendered anchor that was never
 * claimed has no listener, so clicking it follows the `href` instead.
 */
const LATE_CREATION_TIMEOUT = 20000;

/** Each host shows either its content or its placeholder, never both or neither. */
function expectOneViewPerHost() {
  cy.get('.late-host').should(($hosts) => {
    expect($hosts.length, 'hosts').to.equal(40);
    $hosts.each((_, host) => {
      const links = host.querySelectorAll('.late-link').length;
      const placeholders = host.querySelectorAll('.late-placeholder').length;
      expect(
        links + placeholders,
        `row ${host.getAttribute('data-row')}: ${links} link(s), ${placeholders} placeholder(s)`,
      ).to.equal(1);
    });
  });
}

describe('RxAngular SSR Hydration - hosts created after hydration', () => {
  it('marks the server-rendered hosts so the client can claim them', () => {
    cy.request('/late')
      .its('body')
      .then((html: string) => {
        const hosts = Cypress.$(html).find('.late-host');
        expect(hosts.length).to.equal(40);
        hosts.each((_, host) => {
          expect(host.hasAttribute('data-rx-vv-ssr')).to.equal(true);
        });
        expect(Cypress.$(html).find('.late-link').length).to.equal(40);
      });
  });

  describe('after the grid is created late', () => {
    beforeEach(() => {
      cy.visit('/late');

      // Tag the server-rendered anchor before the browser creates the grid, to
      // check later that the same DOM node was claimed.
      cy.get('.late-host[data-row="1"] .late-link').then(($link) => {
        ($link[0] as HTMLElement & { fromServer?: boolean }).fromServer = true;
      });

      cy.get('[data-test="late-created"]', {
        timeout: LATE_CREATION_TIMEOUT,
      }).should('exist');
    });

    it('keeps exactly one view per host', () => {
      expectOneViewPerHost();
      cy.get('.late-link').should('have.length.lessThan', 40);
      cy.get('.late-placeholder').should('have.length.greaterThan', 0);
    });

    it('claims the server-rendered anchor instead of rendering a copy', () => {
      cy.get('.late-host[data-row="1"] .late-link')
        .should('have.length', 1)
        .then(($link) => {
          expect(
            ($link[0] as HTMLElement & { fromServer?: boolean }).fromServer,
            'same node as the server-rendered anchor',
          ).to.equal(true);
          expect($link[0].hasAttribute('ngh')).to.equal(false);
        });
      cy.get('.late-host[data-row="1"]').should(
        'not.have.attr',
        'data-rx-vv-ssr',
      );
    });

    it('runs the Angular click listener of a server-rendered row', () => {
      cy.get('.late-host[data-row="1"] .late-link').click();

      cy.get('[data-test="late-clicks"]').should('have.text', '1');
      cy.location('search').should('eq', '');
    });

    it('virtualizes the claimed rows when scrolling and keeps them clickable', () => {
      cy.get('.late-grid').scrollTo('bottom', { duration: 300 });
      cy.get('.late-host[data-row="1"] .late-placeholder').should('exist');
      cy.get('.late-host[data-row="40"] .late-link').should('exist');
      expectOneViewPerHost();

      cy.get('.late-grid').scrollTo('top', { duration: 300 });
      cy.get('.late-host[data-row="1"] .late-link').should('exist');
      expectOneViewPerHost();

      cy.get('.late-host[data-row="1"] .late-link').click();
      cy.get('[data-test="late-clicks"]').should('have.text', '1');
      cy.location('search').should('eq', '');
    });
  });
});
