/** The size of the catalog the specs load: small, so a page is quick. */
export const RAILS = 8;
export const QUERY = `rails=${RAILS}&products=4`;

/**
 * What a page that hydrated completely reads as. `viewsRemoved` is `null` in
 * a production build, where Angular does not count.
 */
export function expectHydrated(reading: HydrationReading): void {
  expect(reading.rails, 'rails').to.equal(RAILS);
  expect(reading.keptRails, 'rails kept from the server').to.equal(RAILS);
  expect(reading.viewsRemoved ?? 0, 'server views removed').to.equal(0);
}

/**
 * The same for virtual views. The rails out of view have been replaced by
 * their placeholder, the ones that are left are the ones the server sent.
 */
export function expectVirtualViewsHydrated(reading: HydrationReading): void {
  expect(reading.rails, 'rails').to.be.greaterThan(0);
  expect(reading.keptRails, 'rails kept from the server').to.equal(
    reading.rails,
  );
  expect(reading.viewsRemoved ?? 0, 'server views removed').to.equal(0);
}

/** Loads a page, waits for every rail to be live, and reads the outcome. */
export function load(path: string, query = QUERY) {
  cy.visitServerRendered(`${path}?${query}`);
  cy.get('app-rail[data-live]').should('have.length', RAILS);
  return cy.hydrationReading();
}
