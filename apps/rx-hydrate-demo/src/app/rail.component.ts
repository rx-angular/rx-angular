import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { Rail } from './catalog';
import { ProductCardComponent } from './product-card.component';

@Component({
  selector: 'app-rail',
  imports: [ProductCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="rail__title">{{ rail().title }}</h2>
    <div class="rail__products">
      @for (product of rail().products; track product.id) {
        <app-product-card [product]="product" />
      }
    </div>
  `,
})
export class RailComponent {
  readonly rail = input.required<Rail>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // Marks the rail once Angular owns its DOM. An attribute written straight
    // to the element costs no change detection. Whether it shows is up to the
    // stylesheet, see `HydrationProbe`.
    afterNextRender(() => host.setAttribute('data-live', ''));
  }
}
