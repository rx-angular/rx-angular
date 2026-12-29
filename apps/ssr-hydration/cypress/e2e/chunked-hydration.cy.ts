/**
 * `provideChunkedHydration()` in a real browser.
 *
 * The `/chunked` pages have the provider. With it, `*rxLet`, `*rxIf`, `*rxFor`
 * and `rxVirtualView` claim the DOM the server rendered when their views are
 * created on the scheduler. `/chunked/unprovided` is the same page as `/chunked/rx-let` in an
 * application without the provider.
 */
import {
  DEFAULT_RAILS,
  expectHydrated,
  load,
  QUERY,
  RAILS,
} from '../support/chunked';

describe('chunked hydration - provideChunkedHydration', () => {
  it('hydrates a page without the directives in the first pass', () => {
    load('/chunked/baseline').should((reading) => expectHydrated(reading));
  });

  for (const [directive, path] of [
    ['rxFor', '/chunked/rx-for'],
    ['rxFor with the experimental reconciler', '/chunked/rx-for-experimental'],
    ['a rxFor inside of a rxLet', '/chunked/rx-let'],
    ['rxIf', '/chunked/rx-if'],
    ['rxLet and rxFor with signals as their source', '/chunked/signals'],
    [
      'a rxFor with a `@defer (hydrate …)` block in every item',
      '/chunked/defer',
    ],
  ]) {
    it(`claims the server-rendered DOM of ${directive}`, () => {
      load(path).should((reading) => expectHydrated(reading));
    });
  }

  it('is what keeps that DOM: without it the directives render again', () => {
    load('/chunked/unprovided').should((reading) => {
      expect(reading.rails).to.equal(RAILS);
      expect(reading.keptRails).to.equal(0);
      if (reading.viewsRemoved !== null) {
        expect(reading.viewsRemoved).to.be.greaterThan(0);
      }
    });
  });

  it('needs the pending task: a view created late without it is rendered again', () => {
    load('/chunked/unheld').should((reading) => {
      expect(reading.rails).to.equal(RAILS);
      expect(reading.keptRails).to.equal(0);
      if (reading.viewsRemoved !== null) {
        expect(reading.viewsRemoved).to.equal(RAILS);
      }
    });
  });

  describe('strategies', () => {
    // Not `local`: the server has no animation frame to render a list on.
    for (const strategy of [
      'immediate',
      'userBlocking',
      'low',
      'idle',
      'native',
    ]) {
      it(`hydrates every item of a rxFor with "${strategy}"`, () => {
        load('/chunked/rx-for', `${QUERY}&strategy=${strategy}`).should(
          (reading) => expectHydrated(reading),
        );
      });
    }
  });

  describe('interaction', () => {
    it('replays a click made on an item before it hydrated', () => {
      // Holds the application back long enough to click first.
      cy.intercept('GET', '**/main*.js', (request) => {
        request.on('response', (response) => {
          response.setDelay(1500);
        });
      });
      cy.visit(`/chunked/rx-for?${QUERY}`);
      cy.get('.card__like').first().should('have.text', ' Like ').click();
      cy.get('.shell__counter').click();

      cy.get('.card__like').first().should('contain.text', 'Liked');
      cy.get('.shell__counter').should('contain.text', 'Shell clicks: 1');
    });

    it('handles a click on an item that has hydrated', () => {
      load('/chunked/rx-for');

      cy.get('.card__like').eq(1).click();

      cy.get('.card__like').eq(1).should('contain.text', 'Liked');
      cy.get('app-rail[data-from-server]').should('have.length', RAILS);
    });
  });

  describe('navigation', () => {
    it('renders a list reached by navigation', () => {
      cy.visit('/chunked');
      cy.appStable();
      cy.get('.shell__nav a[href="/chunked/rx-for"]').click();

      cy.get('app-rail[data-live]').should('have.length', DEFAULT_RAILS);
    });
  });

  describe('rxVirtualView', () => {
    beforeEach(() => {
      cy.visitServerRendered(`/chunked/virtual-view?${QUERY}`);
    });

    it('claims its content before it virtualizes', () => {
      cy.hydrationReading().should((reading) => {
        // Rails out of view have been replaced by their placeholder by now.
        // The ones that are left are the ones the server sent.
        expect(reading.rails).to.be.greaterThan(0);
        expect(reading.keptRails).to.equal(reading.rails);
        expect(reading.viewsRemoved ?? 0).to.equal(0);
      });
    });

    it('shows the placeholder for a rail that is out of view', () => {
      cy.get('.virtual-rail')
        .last()
        .find('.virtual-rail__placeholder')
        .should('exist');
      cy.get('.virtual-rail').last().find('app-rail').should('not.exist');
    });

    it('renders a rail that is scrolled into view', () => {
      cy.get('.virtual-rail').last().scrollIntoView();

      cy.get('.virtual-rail').last().find('app-rail').should('exist');
      cy.get('.virtual-rail')
        .last()
        .find('.virtual-rail__placeholder')
        .should('not.exist');
    });
  });
});
