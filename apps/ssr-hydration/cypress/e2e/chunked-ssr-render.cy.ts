/**
 * What the server sends, before any script runs.
 *
 * The specs fetch the raw HTML with `cy.request`. Every page renders the same
 * catalog, whatever it does with it in the browser: hydration has something to
 * claim only if the server rendered it.
 */
import {
  CATALOG_PAGES,
  LARGE_QUERY,
  LARGE_RAILS,
  PRODUCTS,
  QUERY,
  RAILS,
  SCHEDULED_PAGES,
} from '../support/chunked';

const serverDocument = (path: string, query = QUERY) =>
  cy
    .request(`${path}?${query}`)
    .its('body')
    .then((html: string) => new DOMParser().parseFromString(html, 'text/html'));

describe('chunked hydration - server-rendered output', () => {
  for (const path of CATALOG_PAGES) {
    it(`renders the whole catalog of ${path} on the server`, () => {
      serverDocument(path).then((doc) => {
        expect(doc.querySelectorAll('app-rail').length, 'rails').to.equal(
          RAILS,
        );
        expect(
          doc.querySelectorAll('app-product-card').length,
          'cards',
        ).to.equal(RAILS * PRODUCTS);
      });
    });
  }

  // The directives render on the scheduler, on the server as well. With
  // `provideServerChunkedHydration()` the server waits until the queue is empty.
  for (const path of SCHEDULED_PAGES) {
    it(`waits for every scheduled view of ${path} on the server`, () => {
      serverDocument(path, LARGE_QUERY).then((doc) => {
        expect(doc.querySelectorAll('app-rail').length, 'rails').to.equal(
          LARGE_RAILS,
        );
      });
    });
  }

  it('annotates the page for hydration', () => {
    serverDocument('/chunked/rx-for').then((doc) => {
      // What `provideClientHydration()` leaves for the browser to claim.
      expect(doc.querySelector('app-root')?.hasAttribute('ngh')).to.equal(true);
      expect(doc.querySelectorAll('app-rail[ngh]').length).to.equal(RAILS);
      expect(doc.getElementById('ng-state'), 'transfer state').to.not.equal(
        null,
      );
    });
  });

  it('annotates the buttons for event replay', () => {
    serverDocument('/chunked/rx-for').then((doc) => {
      // `withEventReplay()` records clicks on these until the page is stable.
      expect(
        doc.querySelector('.shell__counter')?.getAttribute('jsaction'),
      ).to.contain('click');
      expect(doc.querySelectorAll('.card__like[jsaction]').length).to.equal(
        RAILS * PRODUCTS,
      );
    });
  });

  it('renders the content of a virtual view and not its placeholder', () => {
    serverDocument('/chunked/virtual-view').then((doc) => {
      expect(doc.querySelectorAll('.virtual-rail app-rail').length).to.equal(
        RAILS,
      );
      expect(doc.querySelector('.virtual-rail__placeholder')).to.equal(null);
    });
  });

  it('renders nothing of the catalog on the home page', () => {
    cy.request('/chunked')
      .its('body')
      .then((html: string) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(doc.querySelector('.home')).to.not.equal(null);
        expect(doc.querySelector('app-rail')).to.equal(null);
      });
  });
});
