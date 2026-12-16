import { ChangeDetectionStrategy, Component } from '@angular/core';
import { injectDemoParams } from '../catalog';
import { LateViewDirective } from '../late-view.directive';
import { RailComponent } from '../rail.component';

/** The control: views created late with nothing holding stability. */
@Component({
  selector: 'app-unheld-page',
  imports: [RailComponent, LateViewDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (rail of rails; track rail.id) {
      <app-rail *appLateView [rail]="rail" />
    }
  `,
})
export class UnheldPageComponent {
  protected readonly rails = injectDemoParams().rails;
}
