import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  RxVirtualView,
  RxVirtualViewContent,
  RxVirtualViewObserver,
  RxVirtualViewPlaceholder,
} from '@rx-angular/template/virtual-view';
import { injectDemoParams } from '../catalog';
import { RailComponent } from '../rail.component';

/**
 * Every rail is a virtual view. Its content is claimed from what the server
 * rendered first, and replaced by the placeholder once it is out of view.
 */
@Component({
  selector: 'app-virtual-view-page',
  imports: [
    RailComponent,
    RxVirtualView,
    RxVirtualViewContent,
    RxVirtualViewObserver,
    RxVirtualViewPlaceholder,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div rxVirtualViewObserver [root]="null">
      @for (rail of rails; track rail.id) {
        <div class="virtual-rail" rxVirtualView [contentStrategy]="strategy">
          <app-rail *rxVirtualViewContent [rail]="rail" />
          <div
            class="virtual-rail__placeholder"
            *rxVirtualViewPlaceholder
          ></div>
        </div>
      }
    </div>
  `,
})
export class VirtualViewPageComponent {
  private readonly params = injectDemoParams();
  protected readonly rails = this.params.rails;
  protected readonly strategy = this.params.strategy;
}
