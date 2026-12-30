/**
 * `provideScheduledHydration()` in a real browser. The app config has the
 * provider, `/scheduled/unprovided` is the `/scheduled/rx-let` page without it.
 */
import {
  expectHydrated,
  expectVirtualViewsHydrated,
  load,
  QUERY,
  RAILS,
} from '../support/scheduled';

describe('scheduled hydration - provideScheduledHydration', () => {
  for (const [directive, path] of [
    ['rxFor', '/scheduled/rx-for'],
    [
      'rxFor with the experimental reconciler',
      '/scheduled/rx-for-experimental',
    ],
    ['a rxFor inside of a rxLet', '/scheduled/rx-let'],
    ['rxIf', '/scheduled/rx-if'],
  ]) {
    it(`claims the server-rendered DOM of ${directive}`, () => {
      load(path).should(expectHydrated);
    });
  }

  it('claims the server-rendered DOM on the "native" strategy', () => {
    load('/scheduled/rx-for', `${QUERY}&strategy=native`).should(
      expectHydrated,
    );
  });

  it('is what keeps that DOM: without it the directives render again', () => {
    load('/scheduled/unprovided').should((reading) => {
      expect(reading.rails).to.equal(RAILS);
      expect(reading.keptRails).to.equal(0);
      if (reading.viewsRemoved !== null) {
        expect(reading.viewsRemoved).to.be.greaterThan(0);
      }
    });
  });

  it('claims the content of a virtual view before it virtualizes', () => {
    cy.visitServerRendered(`/scheduled/virtual-view?${QUERY}`);
    cy.hydrationReading().should(expectVirtualViewsHydrated);

    cy.get('.virtual-rail').last().as('last');
    cy.get('@last').find('.virtual-rail__placeholder').should('exist');
    cy.get('@last').find('app-rail').should('not.exist');

    cy.get('@last').scrollIntoView();
    cy.get('@last').find('app-rail').should('exist');
    cy.get('@last').find('.virtual-rail__placeholder').should('not.exist');
  });

  it('replays a click made on an item before it hydrated', () => {
    // Holds the application back long enough to click first.
    cy.intercept('GET', '**/main*.js', (request) => {
      request.on('response', (response) => {
        response.setDelay(1500);
      });
    });
    cy.visit(`/scheduled/rx-for?${QUERY}`);
    cy.get('.card__like').first().should('have.text', ' Like ').click();
    cy.get('.shell__counter').click();

    cy.get('.card__like').first().should('contain.text', 'Liked');
    cy.get('.shell__counter').should('contain.text', 'Shell clicks: 1');
  });

  it('renders a list reached by navigation', () => {
    cy.visit('/scheduled');
    cy.appStable();
    cy.get('.shell__nav a[href="/scheduled/rx-for"]').click();

    cy.get('app-rail[data-live]').should('have.length', 30);
  });
});
