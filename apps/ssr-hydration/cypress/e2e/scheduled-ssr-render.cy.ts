/** What the server sends, before any script runs. */
describe('scheduled hydration - server-rendered output', () => {
  // Rendering 80 rails takes the scheduler more than one task. A server that
  // does not wait for the queue sends a part of them.
  for (const page of [
    'rx-for',
    'rx-for-experimental',
    'rx-let',
    'rx-if',
    'virtual-view',
  ]) {
    it(`waits for every scheduled view of /scheduled/${page}`, () => {
      cy.request(`/scheduled/${page}?rails=80&products=30`)
        .its('body')
        .then((html: string) => {
          const doc = new DOMParser().parseFromString(html, 'text/html');
          expect(doc.querySelectorAll('app-rail').length, 'rails').to.equal(80);
        });
    });
  }
});
