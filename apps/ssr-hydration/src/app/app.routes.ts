import { Routes } from '@angular/router';
import {
  INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
  INTERNAL_RX_NO_HYDRATION,
} from '@rx-angular/cdk/ssr';
import { chunkedRoutes } from './chunked/chunked.routes';
import { BasicHydrationDemoComponent } from './demos/basic-demo.component';
import { DeferredContentDemoComponent } from './demos/deferred-content-demo.component';
import { DisabledDemoComponent } from './demos/disabled-demo.component';
import { IfElseSwapDemoComponent } from './demos/if-else-swap-demo.component';
import { LateHostDemoComponent } from './demos/late-host-demo.component';
import { SwitchSwapDemoComponent } from './demos/switch-swap-demo.component';

export const routes: Routes = [
  {
    path: 'chunked',
    children: chunkedRoutes,
  },
  {
    // These pages show the directives without `provideChunkedHydration()`.
    path: '',
    providers: [
      {
        provide: INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
        useValue: () => INTERNAL_RX_NO_HYDRATION,
      },
    ],
    children: [
      {
        path: '',
        component: BasicHydrationDemoComponent,
      },
      {
        path: 'if-else',
        component: IfElseSwapDemoComponent,
      },
      {
        path: 'switch',
        component: SwitchSwapDemoComponent,
      },
      {
        path: 'deferred',
        component: DeferredContentDemoComponent,
      },
      {
        path: 'disabled',
        component: DisabledDemoComponent,
      },
      {
        path: 'late',
        component: LateHostDemoComponent,
      },
    ],
  },
];
