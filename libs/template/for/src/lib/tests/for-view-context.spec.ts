import { RxDefaultListViewContext } from '@rx-angular/cdk/template';
import { RxForViewContext } from '../for-view-context';

describe('RxForViewContext', () => {
  it('should read the collection shared by the views', () => {
    let items = [1, 2];
    const context = new RxForViewContext(
      1,
      items,
      { index: 0, count: 2 },
      () => items,
    );
    expect(context.rxForOf).toBe(items);
    items = [1, 3];
    expect(context.rxForOf).toBe(items);
  });

  it('should keep a collection that is set for the view', () => {
    const shared = [1, 2];
    const own = [3];
    const context = new RxForViewContext(1, shared, undefined, () => shared);
    context.rxForOf = own;
    expect(context.rxForOf).toBe(own);
  });

  it('should work with a cdk that does not track the reads of a view', () => {
    // `@rx-angular/template` accepts every `@rx-angular/cdk` of the same major version
    const markCollectionRead =
      RxDefaultListViewContext.prototype._markCollectionRead;
    delete (RxDefaultListViewContext.prototype as any)._markCollectionRead;
    try {
      const items = [1, 2];
      const context = new RxForViewContext(1, items, undefined, () => items);
      expect(context.rxForOf).toBe(items);
    } finally {
      RxDefaultListViewContext.prototype._markCollectionRead =
        markCollectionRead;
    }
  });
});
