import { NgIterable } from '@angular/core';
import { RxDefaultListViewContext } from '@rx-angular/cdk/template';

export class RxForViewContext<
  T,
  U extends NgIterable<T> = NgIterable<T>,
  K = keyof T,
> extends RxDefaultListViewContext<T, U, K> {
  private _rxForOf: U | undefined;

  get rxForOf(): U {
    // `@rx-angular/cdk` versions that don't track the reads of a view don't have it
    this._markCollectionRead?.();
    return this._collection ? this._collection() : this._rxForOf;
  }
  set rxForOf(rxForOf: U) {
    // a collection that is set for this view only wins over the shared one
    this._collection = undefined;
    this._rxForOf = rxForOf;
  }

  /**
   * @param collection reads the current collection of the `rxFor`. It is shared by all its views,
   *     so `rxForOf` is up to date in every view without updating each of them.
   */
  constructor(
    item: T,
    rxForOf: U,
    customProps?: { count: number; index: number },
    private _collection?: () => U,
  ) {
    super(item, customProps);
    if (!_collection) {
      this._rxForOf = rxForOf;
    }
  }
}
