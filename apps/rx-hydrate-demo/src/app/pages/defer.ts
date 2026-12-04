import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RxHydrate } from '@rx-angular/template/hydrate';
import { injectDemoParams } from '../catalog';
import { HydrationProbe } from '../hydration-probe';
import { RailComponent } from '../rail.component';

/**
 * Boundaries around `@defer` blocks with hydrate triggers. The boundary is
 * claimed on the scheduler, the block inside of it when its trigger fires.
 */
@Component({
  selector: 'app-defer-page',
  imports: [RailComponent, RxHydrate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (rail of rails; track rail.id) {
      <section *rxHydrate="strategy; renderCallback: probe.boundary">
        @if ($index % 3 === 0) {
          @defer (hydrate on immediate) {
            <app-rail [rail]="rail" />
          }
        } @else if ($index % 3 === 1) {
          @defer (hydrate on idle) {
            <app-rail [rail]="rail" />
          }
        } @else {
          @defer (hydrate on timer(0)) {
            <app-rail [rail]="rail" />
          }
        }
      </section>
    }
  `,
})
export class DeferPageComponent {
  protected readonly probe = inject(HydrationProbe);
  private readonly params = injectDemoParams();
  protected readonly rails = this.params.rails;
  protected readonly strategy = this.params.strategy;
}
