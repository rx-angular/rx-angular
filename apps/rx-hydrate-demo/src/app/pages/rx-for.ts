import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RxFor } from '@rx-angular/template/for';
import { injectDemoParams } from '../catalog';
import { RailComponent } from '../rail.component';

/** A list rendered by `*rxFor`. Every rail is a task of its own. */
@Component({
  selector: 'app-rx-for-page',
  imports: [RailComponent, RxFor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-rail
      *rxFor="let rail of rails; trackBy: 'id'; strategy: strategy"
      [rail]="rail"
    />
  `,
})
export class RxForPageComponent {
  private readonly params = injectDemoParams();
  protected readonly rails = this.params.rails;
  protected readonly strategy = this.params.strategy;
}
