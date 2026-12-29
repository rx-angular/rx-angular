import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RxFor } from '@rx-angular/template/for';
import { injectDemoParams } from '../catalog';
import { RailComponent } from '../rail.component';

/**
 * A `*rxFor` with a `@defer (hydrate …)` block in every item. The item is
 * claimed on the scheduler, the block inside of it when its trigger fires.
 */
@Component({
  selector: 'app-defer-page',
  imports: [RailComponent, RxFor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      *rxFor="
        let rail of rails;
        let index = index;
        trackBy: 'id';
        strategy: strategy
      "
    >
      @if (index % 3 === 0) {
        @defer (hydrate on immediate) {
          <app-rail [rail]="rail" />
        }
      } @else if (index % 3 === 1) {
        @defer (hydrate on idle) {
          <app-rail [rail]="rail" />
        }
      } @else {
        @defer (hydrate on timer(0)) {
          <app-rail [rail]="rail" />
        }
      }
    </section>
  `,
})
export class DeferPageComponent {
  private readonly params = injectDemoParams();
  protected readonly rails = this.params.rails;
  protected readonly strategy = this.params.strategy;
}
