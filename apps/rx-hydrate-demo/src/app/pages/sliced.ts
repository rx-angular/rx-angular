import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RxHydrate } from '@rx-angular/template/hydrate';
import { injectDemoParams } from '../catalog';
import { HydrationProbe } from '../hydration-probe';
import { RailComponent } from '../rail.component';

/** Every rail is a boundary that hydrates as its own task. */
@Component({
  selector: 'app-sliced-page',
  imports: [RailComponent, RxHydrate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (rail of rails; track rail.id) {
      <app-rail
        *rxHydrate="strategy; renderCallback: probe.boundary"
        [rail]="rail"
      />
    }
  `,
})
export class SlicedPageComponent {
  protected readonly probe = inject(HydrationProbe);
  private readonly params = injectDemoParams();
  protected readonly rails = this.params.rails;
  protected readonly strategy = this.params.strategy;
}
