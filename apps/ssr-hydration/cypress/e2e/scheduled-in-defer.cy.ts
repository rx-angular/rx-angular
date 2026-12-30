/**
 * The template directives inside of a `@defer (hydrate …)` block.
 *
 * Angular keeps the server-rendered DOM of a block until its trigger fires,
 * which can be after the application was stable for the first time. Once the
 * block has hydrated, Angular deletes what is left unclaimed on the page.
 */
import {
  expectHydrated,
  expectVirtualViewsHydrated,
  load,
  QUERY,
  RAILS,
} from '../support/scheduled';

describe('scheduled hydration - directives inside of @defer', () => {
  for (const [directive, trigger] of [
    ['rxFor', 'immediate'],
    ['rxFor', 'late'],
    ['rxLet', 'late'],
    ['rxIf', 'late'],
    // A block in every item, which hydrate one after the other.
    ['rxFor', 'mixed'],
    // The directive is at the root of the block.
    ['rxFor', 'direct'],
  ]) {
    it(`claims the DOM of a ${directive} in a block that hydrates on "${trigger}"`, () => {
      load(
        '/scheduled/in-defer',
        `${QUERY}&directive=${directive}&trigger=${trigger}&strategy=low`,
      ).should(expectHydrated);
    });
  }

  // Angular replays the click as soon as the block has hydrated. A view that
  // is still queued then has no listener yet.
  for (const directive of ['rxFor', 'rxVirtualView']) {
    it(`replays the click that hydrates the block with a ${directive} on "native"`, () => {
      cy.visitServerRendered(
        `/scheduled/in-defer?${QUERY}&directive=${directive}&trigger=interaction&strategy=native`,
      );
      cy.get('app-rail').should('have.length', RAILS);
      cy.get('app-rail[data-live]').should('not.exist');

      cy.get('.card__like').first().click();

      cy.get('.card__like').first().should('contain.text', 'Liked');
      cy.hydrationReading().should(expectVirtualViewsHydrated);
    });
  }
});
