/**
 * The template directives inside of a `@defer (hydrate …)` block.
 *
 * Angular keeps the server-rendered DOM of a block until its trigger fires,
 * which can be after the application was stable for the first time. Once the
 * block has hydrated, Angular deletes what is left unclaimed on the page.
 */
import { expectHydrated, load, QUERY, RAILS } from '../support/scheduled';

const DIRECTIVES = ['rxFor', 'rxLet', 'rxIf'] as const;

const inDefer = (directive: string, trigger: string, strategy = 'low') =>
  load(
    '/scheduled/in-defer',
    `${QUERY}&directive=${directive}&trigger=${trigger}&strategy=${strategy}`,
  );

describe('scheduled hydration - directives inside of @defer', () => {
  for (const directive of DIRECTIVES) {
    for (const trigger of ['immediate', 'idle', 'viewport', 'late']) {
      it(`claims the DOM of a ${directive} in a block that hydrates on "${trigger}"`, () => {
        inDefer(directive, trigger).should((reading) =>
          expectHydrated(reading),
        );
      });
    }

    it(`claims the DOM of every ${directive} when blocks hydrate one after the other`, () => {
      inDefer(directive, 'mixed').should((reading) => expectHydrated(reading));
    });
  }

  it('claims the DOM of a rxFor that sits in the block itself', () => {
    inDefer('rxFor', 'direct').should((reading) => expectHydrated(reading));
  });

  for (const trigger of ['late', 'mixed']) {
    it(`claims the DOM of virtual views in blocks that hydrate on "${trigger}"`, () => {
      cy.visitServerRendered(
        `/scheduled/in-defer?${QUERY}&directive=rxVirtualView&trigger=${trigger}`,
      );
      cy.get('app-rail[data-live]').should('exist');
      cy.get('.virtual-rail__placeholder').should('exist');

      cy.hydrationReading().should((reading) => {
        expect(reading.rails).to.be.greaterThan(0);
        expect(reading.keptRails).to.equal(reading.rails);
        expect(reading.viewsRemoved ?? 0).to.equal(0);
      });
    });
  }

  // Angular replays the click as soon as the block has hydrated. A view that
  // is still queued then has no listener yet.
  for (const directive of [...DIRECTIVES, 'rxVirtualView']) {
    it(`replays the click that hydrates the block with a ${directive} on "native"`, () => {
      cy.visitServerRendered(
        `/scheduled/in-defer?${QUERY}&directive=${directive}&trigger=interaction&strategy=native`,
      );
      cy.get('app-rail').should('have.length', RAILS);
      cy.get('app-rail[data-live]').should('not.exist');

      cy.get('.card__like').first().click();

      cy.get('.card__like').first().should('contain.text', 'Liked');
      cy.hydrationReading().should((reading) => {
        expect(reading.keptRails).to.equal(reading.rails);
        expect(reading.viewsRemoved ?? 0).to.equal(0);
      });
    });
  }
});
