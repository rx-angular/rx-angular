/**
 * `*rxHydrate` boundaries in a real browser.
 *
 * A boundary is left out of the first change detection pass and claims the
 * DOM the server rendered when its task runs. The specs check that it is the
 * same DOM afterwards, see `cypress/support/commands.ts` for how.
 */
import {
  DEFAULT_RAILS,
  expectHydrated,
  load,
  QUERY,
  RAILS,
} from '../support/demo';

describe('rxHydrate demo - boundaries', () => {
  it('hydrates a page without boundaries in the first pass', () => {
    load('/baseline').should((reading) => expectHydrated(reading));
  });

  it('claims the server-rendered DOM of every boundary', () => {
    load('/sliced').should((reading) => expectHydrated(reading, RAILS));
  });

  it('claims the server-rendered DOM of nested boundaries', () => {
    load('/nested').should((reading) =>
      expectHydrated(reading, RAILS + Math.ceil(RAILS / 5)),
    );
  });

  it('is what keeps that DOM: a view created late without it is rendered again', () => {
    load('/unheld').should((reading) => {
      expect(reading.rails).to.equal(RAILS);
      expect(reading.keptRails).to.equal(0);
      if (reading.viewsRemoved !== null) {
        expect(reading.viewsRemoved).to.equal(RAILS);
      }
    });
  });

  it('is stable only after the last boundary has hydrated', () => {
    load('/sliced').then(() => {
      cy.window()
        .its('__rxHydrateProbe')
        .should((probe: { boundaries: number[]; stableAt: number }) => {
          expect(probe.stableAt).to.be.at.least(Math.max(...probe.boundaries));
        });
    });
  });

  describe('strategies', () => {
    // `nope` is not a strategy: the boundary falls back to the primary one.
    for (const strategy of [
      'immediate',
      'userBlocking',
      'low',
      'idle',
      'native',
      'local',
      'noop',
      'nope',
    ]) {
      it(`hydrates every boundary with "${strategy}"`, () => {
        load('/sliced', `${QUERY}&strategy=${strategy}`).should((reading) =>
          expectHydrated(reading, RAILS),
        );
      });
    }
  });

  describe('@defer', () => {
    it('hydrates blocks with hydrate triggers inside of boundaries', () => {
      load('/defer', `${QUERY}&strategy=idle`).should((reading) =>
        expectHydrated(reading, RAILS),
      );
    });
  });

  describe('interaction', () => {
    it('replays a click made on a boundary before it hydrated', () => {
      // Holds the application back long enough to click first.
      cy.intercept('GET', '**/main*.js', (request) => {
        request.on('response', (response) => {
          response.setDelay(1500);
        });
      });
      cy.visit(`/sliced?${QUERY}`);
      cy.get('.card__like').first().should('have.text', ' Like ').click();
      cy.get('.shell__counter').click();

      cy.get('.card__like').first().should('contain.text', 'Liked');
      cy.get('.shell__counter').should('contain.text', 'Shell clicks: 1');
    });

    it('handles a click on a boundary that has hydrated', () => {
      load('/sliced');

      cy.get('.card__like').eq(1).click();

      cy.get('.card__like').eq(1).should('contain.text', 'Liked');
      cy.get('app-rail[data-from-server]').should('have.length', RAILS);
    });
  });

  describe('navigation', () => {
    it('renders a boundary reached by navigation with its page', () => {
      cy.visit('/');
      cy.appStable();
      cy.get('.shell__nav a[href="/sliced"]').click();

      cy.get('app-rail[data-live]').should('have.length', DEFAULT_RAILS);
      cy.window()
        .its('__rxHydrateProbe.boundaries.length')
        .should('equal', DEFAULT_RAILS);
    });
  });
});
