/** The size of the catalog the specs load: small, so a page is quick. */
export const RAILS = 8;
export const PRODUCTS = 4;
export const QUERY = `rails=${RAILS}&products=${PRODUCTS}`;

/**
 * A catalog that takes the scheduler more than one task to render. A server
 * that does not wait for the queue sends a part of it.
 */
export const LARGE_RAILS = 80;
export const LARGE_QUERY = `rails=${LARGE_RAILS}&products=30`;

/** The pages whose rails are rendered on the scheduler. */
export const SCHEDULED_PAGES = [
  '/rx-for',
  '/rx-for-experimental',
  '/rx-let',
  '/rx-if',
  '/signals',
  '/virtual-view',
  '/unprovided',
] as const;

/** The size of the catalog a page has without a query. */
export const DEFAULT_RAILS = 30;

/** Every page that renders the catalog. */
export const CATALOG_PAGES = [
  '/baseline',
  '/sliced',
  '/nested',
  '/defer',
  '/unheld',
  '/rx-for',
  '/rx-for-experimental',
  '/rx-let',
  '/rx-if',
  '/signals',
  '/virtual-view',
  '/unprovided',
] as const;

/**
 * What a page that hydrated completely reads as. `viewsRemoved` is `null` in
 * a production build, where Angular does not count.
 */
export function expectHydrated(
  reading: {
    rails: number;
    keptRails: number;
    viewsRemoved: number | null;
    boundaries: number;
  },
  boundaries = 0,
): void {
  expect(reading.rails, 'rails').to.equal(RAILS);
  expect(reading.keptRails, 'rails kept from the server').to.equal(RAILS);
  expect(reading.viewsRemoved ?? 0, 'server views removed').to.equal(0);
  expect(reading.boundaries, 'boundaries').to.equal(boundaries);
}

/** Loads a page, waits for every rail to be live, and reads the outcome. */
export function load(path: string, query = QUERY) {
  cy.visitServerRendered(`${path}?${query}`);
  cy.get('app-rail[data-live]').should('have.length', RAILS);
  return cy.hydrationReading();
}
