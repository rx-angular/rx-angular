/**
 * What the server sends, before any script runs.
 *
 * The specs fetch the raw HTML with `cy.request`. Every page renders the same
 * catalog, whatever it does with it in the browser: hydration has something to
 * claim only if the server rendered it.
 */
import { PRODUCTS, QUERY, RAILS } from '../support/scheduled';

/** The pages whose rails are rendered on the scheduler. */
const SCHEDULED_PAGES = [
  '/scheduled/rx-for',
  '/scheduled/rx-for-experimental',
  '/scheduled/rx-let',
  '/scheduled/rx-if',
  '/scheduled/signals',
  '/scheduled/virtual-view',
  '/scheduled/unprovided',
];

const CATALOG_PAGES = [
  '/scheduled/baseline',
  '/scheduled/defer',
  '/scheduled/in-defer',
  ...SCHEDULED_PAGES,
];

const serverDocument = (path: string, query = QUERY) =>
  cy
    .request(`${path}?${query}`)
    .its('body')
    .then((html: string) => new DOMParser().parseFromString(html, 'text/html'));

describe('scheduled hydration - server-rendered output', () => {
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

  // Takes the scheduler more than one task to render. A server that does not
  // wait for the queue sends a part of it.
  for (const path of SCHEDULED_PAGES) {
    it(`waits for every scheduled view of ${path} on the server`, () => {
      serverDocument(path, 'rails=80&products=30').then((doc) => {
        expect(doc.querySelectorAll('app-rail').length, 'rails').to.equal(80);
      });
    });
  }

  it('annotates the page for hydration', () => {
    serverDocument('/scheduled/rx-for').then((doc) => {
      // What `provideClientHydration()` leaves for the browser to claim.
      expect(doc.querySelector('app-root')?.hasAttribute('ngh')).to.equal(true);
      expect(doc.querySelectorAll('app-rail[ngh]').length).to.equal(RAILS);
      expect(doc.getElementById('ng-state'), 'transfer state').to.not.equal(
        null,
      );
    });
  });

  it('annotates the buttons for event replay', () => {
    serverDocument('/scheduled/rx-for').then((doc) => {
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
    serverDocument('/scheduled/virtual-view').then((doc) => {
      expect(doc.querySelectorAll('.virtual-rail app-rail').length).to.equal(
        RAILS,
      );
      expect(doc.querySelector('.virtual-rail__placeholder')).to.equal(null);
    });
  });

  it('renders nothing of the catalog on the home page', () => {
    cy.request('/scheduled')
      .its('body')
      .then((html: string) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(doc.querySelector('.home')).to.not.equal(null);
        expect(doc.querySelector('app-rail')).to.equal(null);
      });
  });
});
