import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RxHydrate } from '@rx-angular/template/hydrate';
import { injectDemoParams, Rail } from '../catalog';
import { HydrationProbe } from '../hydration-probe';
import { RailComponent } from '../rail.component';

/** Boundaries inside of boundaries: a group of rails, and each rail in it. */
@Component({
  selector: 'app-nested-page',
  imports: [RailComponent, RxHydrate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (group of groups; track $index) {
      <section
        class="group"
        *rxHydrate="strategy; renderCallback: probe.boundary"
      >
        @for (rail of group; track rail.id) {
          <app-rail
            *rxHydrate="strategy; renderCallback: probe.boundary"
            [rail]="rail"
          />
        }
      </section>
    }
  `,
})
export class NestedPageComponent {
  protected readonly probe = inject(HydrationProbe);
  private readonly params = injectDemoParams();
  protected readonly strategy = this.params.strategy;
  protected readonly groups = chunk(this.params.rails, 5);
}

function chunk(rails: Rail[], size: number): Rail[][] {
  const groups: Rail[][] = [];
  for (let i = 0; i < rails.length; i += size) {
    groups.push(rails.slice(i, i + size));
  }
  return groups;
}
