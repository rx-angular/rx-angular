import { Routes } from '@angular/router';
import { INTERNAL_RX_SCHEDULED_HYDRATION_TOKEN } from '@rx-angular/cdk/ssr';
import { BasicHydrationDemoComponent } from './demos/basic-demo.component';
import { DeferredContentDemoComponent } from './demos/deferred-content-demo.component';
import { DisabledDemoComponent } from './demos/disabled-demo.component';
import { IfElseSwapDemoComponent } from './demos/if-else-swap-demo.component';
import { LateHostDemoComponent } from './demos/late-host-demo.component';
import { SwitchSwapDemoComponent } from './demos/switch-swap-demo.component';
import { scheduledRoutes } from './scheduled/scheduled.routes';
import { noopHydration } from './scheduled/unprovided-hydration';

export const routes: Routes = [
  {
    path: 'scheduled',
    children: scheduledRoutes,
  },
  {
    // These pages show the directives without `provideScheduledHydration()`.
    path: '',
    providers: [
      {
        provide: INTERNAL_RX_SCHEDULED_HYDRATION_TOKEN,
        useValue: noopHydration,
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
