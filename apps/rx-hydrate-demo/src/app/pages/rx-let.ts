import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RxFor } from '@rx-angular/template/for';
import { RxLet } from '@rx-angular/template/let';
import { of } from 'rxjs';
import { injectDemoParams } from '../catalog';
import { RailComponent } from '../rail.component';

/** A `*rxFor` inside of a `*rxLet`: the list is queued when the outer renders. */
@Component({
  selector: 'app-rx-let-page',
  imports: [RailComponent, RxLet, RxFor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *rxLet="rails$; let rails; strategy: strategy">
      <app-rail
        *rxFor="let rail of rails; trackBy: 'id'; strategy: strategy"
        [rail]="rail"
      />
    </ng-container>
  `,
})
export class RxLetPageComponent {
  private readonly params = injectDemoParams();
  protected readonly rails$ = of(this.params.rails);
  protected readonly strategy = this.params.strategy;
}
