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
import { rxEffects } from '@rx-angular/state/effects';
import { RxFor } from '@rx-angular/template/for';
import { map, Subject } from 'rxjs';
import {
  createRows,
  InvoiceRowComponent,
  RouteRenderMeter,
  Row,
} from './route-rows';

/**
 * The rxFor route: it shows at once, and rxFor renders the rows in chunks
 * that fit the frame budget. Leaving the route drops the chunks not done yet.
 */
@Component({
  selector: 'rxa-routed-rx-for',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxFor, InvoiceRowComponent],
  template: `
    <div class="route-rows">
      <rxa-invoice-row
        *rxFor="let row of rows; trackBy: 'id'; renderCallback: rendered"
        [row]="row"
      />
    </div>
  `,
})
export class RoutedRxForComponent {
  protected readonly rows = toSignal(
    inject(ActivatedRoute).params.pipe(
      map(({ count }) => createRows(Number(count) || 1000)),
    ),
    { initialValue: [] as Row[] },
  );
  /** Emits once rxFor has rendered the whole list. */
  protected readonly rendered = new Subject<Row[]>();

  constructor() {
    const meter = inject(RouteRenderMeter);
    const injector = inject(Injector);
    effect(() => {
      this.rows();
      afterNextRender(() => meter.rendered(), { injector });
    });
    rxEffects(({ register }) =>
      register(this.rendered, (rows) => {
        if (rows?.length) {
          meter.done();
        }
      }),
    );
  }
}
