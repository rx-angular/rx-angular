import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { Product } from './catalog';

@Component({
  selector: 'app-product-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card" [class.card--liked]="liked()">
      <div class="card__media" [style.background]="product().color">
        <span class="card__badge">{{ product().badge }}</span>
      </div>
      <h3 class="card__title">{{ product().name }}</h3>
      <p class="card__description">{{ product().description }}</p>
      <ul class="card__tags">
        @for (tag of product().tags; track tag) {
          <li>{{ tag }}</li>
        }
      </ul>
      <div class="card__footer">
        <span class="card__price">{{ price() }}</span>
        <span
          class="card__rating"
          [attr.aria-label]="product().rating + ' of 5'"
        >
          {{ stars() }}
        </span>
        <button
          type="button"
          class="card__like"
          [attr.aria-pressed]="liked()"
          (click)="liked.set(!liked())"
        >
          {{ liked() ? 'Liked' : 'Like' }}
        </button>
      </div>
    </article>
  `,
})
export class ProductCardComponent {
  readonly product = input.required<Product>();

  protected readonly liked = signal(false);
  protected readonly price = computed(
    () => `€${(this.product().price / 100).toFixed(2)}`,
  );
  protected readonly stars = computed(() => '★'.repeat(this.product().rating));
}
