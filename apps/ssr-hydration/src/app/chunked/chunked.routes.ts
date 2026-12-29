import { Routes } from '@angular/router';
import {
  provideRxRenderStrategies,
  RxStrategyProvider,
} from '@rx-angular/cdk/render-strategies';
import { INTERNAL_RX_CHUNKED_HYDRATION_TOKEN } from '@rx-angular/cdk/ssr';
import { provideExperimentalRxForReconciliation } from '@rx-angular/template/for';
import { provideVirtualViewConfig } from '@rx-angular/template/virtual-view';
import { ChunkedComponent } from './chunked.component';
import { BaselinePageComponent } from './pages/baseline';
import { DeferPageComponent } from './pages/defer';
import { HomePageComponent } from './pages/home';
import { InDeferPageComponent } from './pages/in-defer';
import { RxForPageComponent } from './pages/rx-for';
import { RxIfPageComponent } from './pages/rx-if';
import { RxLetPageComponent } from './pages/rx-let';
import { SignalsPageComponent } from './pages/signals';
import { UnheldPageComponent } from './pages/unheld';
import { VirtualViewPageComponent } from './pages/virtual-view';
import { UNPROVIDED_HYDRATION } from './unprovided-hydration';

export const chunkedRoutes: Routes = [
  {
    path: '',
    component: ChunkedComponent,
    providers: [
      // The other pages of the app replace the strategies and turn virtual
      // views off until the page is hydrated. These pages use the defaults.
      RxStrategyProvider,
      provideRxRenderStrategies({}),
      provideVirtualViewConfig({}),
    ],
    children: [
      { path: '', component: HomePageComponent },
      { path: 'baseline', component: BaselinePageComponent },
      { path: 'defer', component: DeferPageComponent },
      { path: 'in-defer', component: InDeferPageComponent },
      { path: 'unheld', component: UnheldPageComponent },
      { path: 'rx-for', component: RxForPageComponent },
      {
        path: 'rx-for-experimental',
        component: RxForPageComponent,
        providers: [provideExperimentalRxForReconciliation()],
      },
      { path: 'rx-let', component: RxLetPageComponent },
      { path: 'rx-if', component: RxIfPageComponent },
      { path: 'signals', component: SignalsPageComponent },
      { path: 'virtual-view', component: VirtualViewPageComponent },
      {
        path: 'unprovided',
        component: RxLetPageComponent,
        providers: [
          {
            provide: INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
            useExisting: UNPROVIDED_HYDRATION,
          },
        ],
      },
    ],
  },
];
