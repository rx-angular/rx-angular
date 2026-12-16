import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RxIf } from '@rx-angular/template/if';
import { of } from 'rxjs';
import { injectDemoParams } from '../catalog';
import { RailComponent } from '../rail.component';

/** Every rail sits behind a `*rxIf` of its own. */
@Component({
  selector: 'app-rx-if-page',
  imports: [RailComponent, RxIf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (rail of rails; track rail.id) {
      <app-rail *rxIf="visible$; strategy: strategy" [rail]="rail" />
    }
  `,
})
export class RxIfPageComponent {
  private readonly params = injectDemoParams();
  protected readonly rails = this.params.rails;
  protected readonly strategy = this.params.strategy;
  protected readonly visible$ = of(true);
}
