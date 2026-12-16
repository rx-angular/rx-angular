import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  Injector,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import {
  createRows,
  InvoiceRowComponent,
  RouteRenderMeter,
} from './route-rows';

/** The native route: `@for` creates every row before the route can show. */
@Component({
  selector: 'rxa-routed-ng-for',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InvoiceRowComponent],
  template: `
    <div class="route-rows">
      @for (row of rows(); track row.id) {
        <rxa-invoice-row [row]="row" />
      }
    </div>
  `,
})
export class RoutedNgForComponent {
  protected readonly rows = toSignal(
    inject(ActivatedRoute).params.pipe(
      map(({ count }) => createRows(Number(count) || 1000)),
    ),
    { initialValue: [] },
  );

  constructor() {
    const meter = inject(RouteRenderMeter);
    const injector = inject(Injector);
    effect(() => {
      this.rows();
      // @for creates all rows in the same render.
      afterNextRender(
        () => {
          meter.done();
          meter.rendered();
        },
        { injector },
      );
    });
  }
}
