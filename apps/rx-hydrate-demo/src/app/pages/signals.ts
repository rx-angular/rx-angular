import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RxFor } from '@rx-angular/template/for';
import { RxLet } from '@rx-angular/template/let';
import { injectDemoParams } from '../catalog';
import { RailComponent } from '../rail.component';

/** The same as the `rxLet` page, with signals as the source of both. */
@Component({
  selector: 'app-signals-page',
  imports: [RailComponent, RxLet, RxFor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *rxLet="title; let title; strategy: strategy">
      <p class="page-title">{{ title }}</p>
      <app-rail
        *rxFor="let rail of rails; trackBy: 'id'; strategy: strategy"
        [rail]="rail"
      />
    </ng-container>
  `,
})
export class SignalsPageComponent {
  private readonly params = injectDemoParams();
  protected readonly rails = signal(this.params.rails);
  protected readonly title = signal('Catalog');
  protected readonly strategy = this.params.strategy;
}
