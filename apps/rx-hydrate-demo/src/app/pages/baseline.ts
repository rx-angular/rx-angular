import { ChangeDetectionStrategy, Component } from '@angular/core';
import { injectDemoParams } from '../catalog';
import { RailComponent } from '../rail.component';

/** Plain Angular: every rail hydrates in the first change detection pass. */
@Component({
  selector: 'app-baseline-page',
  imports: [RailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (rail of rails; track rail.id) {
      <app-rail [rail]="rail" />
    }
  `,
})
export class BaselinePageComponent {
  protected readonly rails = injectDemoParams().rails;
}
