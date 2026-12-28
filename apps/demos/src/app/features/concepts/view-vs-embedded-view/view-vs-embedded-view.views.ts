import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  Injectable,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RxLet } from '@rx-angular/template/let';
import { BehaviorSubject, skip } from 'rxjs';
import { CheckCountDirective, VIEW_BOX_STYLES } from '../shared/check-tracker';

export const DETAILS = [
  { label: 'Product', value: 'Desk lamp, graphite' },
  { label: 'SKU', value: 'LMP-2041' },
  { label: 'Rating', value: '4.6 of 5' },
  { label: 'Stock', value: '18 in the Berlin store' },
  { label: 'Delivery', value: 'In 2 working days' },
];

/** The live price both cards show. */
@Injectable()
export class PriceFeed {
  readonly price$ = new BehaviorSubject(39);

  next(): void {
    const change = Math.round((Math.random() * 6 - 3) * 100) / 100 || 1;
    this.price$.next(Math.max(9, this.price$.value + change));
  }
}

const CARD_STYLES = `
  :host {
    display: block;
    min-width: 0;
  }
  .rows {
    display: grid;
    gap: 0.4rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .rows .view-box {
    padding: 0.4rem 0.6rem;
  }
  .row-value {
    font-variant-numeric: tabular-nums;
  }
  .price {
    font-weight: 700;
  }
`;

/** The price is part of the component template, updated by detectChanges(). */
@Component({
  selector: 'rxa-vev-component-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckCountDirective, CurrencyPipe],
  template: `
    <div class="view-box" rxaCheckCount>
      <div class="view-box__head">
        <span class="view-box__name">Component template</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
      </div>
      <ul class="rows" aria-label="Product details">
        <li class="view-box" rxaCheckCount="component">
          <div class="view-box__head">
            <span class="view-box__name">Price</span>
            <span class="row-value price">{{ price | currency: 'EUR' }}</span>
            <span class="view-box__checked">Checked</span>
            <span class="view-box__count"
              >Checks <b data-check-count>0</b></span
            >
          </div>
        </li>
        @for (row of details; track row.label) {
          <li class="view-box" rxaCheckCount="component">
            <div class="view-box__head">
              <span class="view-box__name">{{ row.label }}</span>
              <span class="row-value">{{ row.value }}</span>
              <span class="view-box__checked">Checked</span>
              <span class="view-box__count"
                >Checks <b data-check-count>0</b></span
              >
            </div>
          </li>
        }
      </ul>
    </div>
  `,
  styles: [VIEW_BOX_STYLES, CARD_STYLES],
})
export class VevComponentViewComponent {
  private readonly cdRef = inject(ChangeDetectorRef);
  private readonly feed = inject(PriceFeed);

  protected readonly details = DETAILS;
  protected price = this.feed.price$.value;

  constructor() {
    this.feed.price$.pipe(skip(1), takeUntilDestroyed()).subscribe((price) => {
      this.price = price;
      this.cdRef.detectChanges();
    });
  }
}

/** The price lives in an *rxLet embedded view. */
@Component({
  selector: 'rxa-vev-embedded-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckCountDirective, CurrencyPipe, RxLet],
  template: `
    <div class="view-box" rxaCheckCount>
      <div class="view-box__head">
        <span class="view-box__name">Component template</span>
        <span class="view-box__checked">Checked</span>
        <span class="view-box__count">Checks <b data-check-count>0</b></span>
      </div>
      <ul class="rows" aria-label="Product details">
        <li
          class="view-box"
          *rxLet="feed.price$; let price"
          rxaCheckCount="embedded"
        >
          <div class="view-box__head">
            <span class="view-box__name">Price</span>
            <span class="row-value price">{{ price | currency: 'EUR' }}</span>
            <span class="view-box__tag">*rxLet</span>
            <span class="view-box__checked">Checked</span>
            <span class="view-box__count"
              >Checks <b data-check-count>0</b></span
            >
          </div>
        </li>
        @for (row of details; track row.label) {
          <li class="view-box" rxaCheckCount="embedded">
            <div class="view-box__head">
              <span class="view-box__name">{{ row.label }}</span>
              <span class="row-value">{{ row.value }}</span>
              <span class="view-box__checked">Checked</span>
              <span class="view-box__count"
                >Checks <b data-check-count>0</b></span
              >
            </div>
          </li>
        }
      </ul>
    </div>
  `,
  styles: [VIEW_BOX_STYLES, CARD_STYLES],
})
export class VevEmbeddedViewComponent {
  protected readonly feed = inject(PriceFeed);
  protected readonly details = DETAILS;
}
