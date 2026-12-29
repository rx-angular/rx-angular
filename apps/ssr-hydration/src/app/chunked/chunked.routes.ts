import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { Routes } from '@angular/router';
import {
  provideRxRenderStrategies,
  RxStrategyProvider,
} from '@rx-angular/cdk/render-strategies';
import {
  INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
  INTERNAL_RX_NO_HYDRATION,
} from '@rx-angular/cdk/ssr';
import { provideExperimentalRxForReconciliation } from '@rx-angular/template/for';
import { provideChunkedHydration } from '@rx-angular/template/hydrate';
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

export const chunkedRoutes: Routes = [
  {
    path: '',
    component: ChunkedComponent,
    providers: [
      provideChunkedHydration(),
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
        // The control for the directives: the `rxLet` page as a browser hydrates
        // it in an application without `provideChunkedHydration()`. The server
        // keeps the provider, so it sends the same page as for `/rx-let`.
        path: 'unprovided',
        component: RxLetPageComponent,
        providers: [
          {
            provide: INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
            useFactory: () =>
              isPlatformServer(inject(PLATFORM_ID))
                ? inject(INTERNAL_RX_CHUNKED_HYDRATION_TOKEN, {
                    skipSelf: true,
                  })
                : () => INTERNAL_RX_NO_HYDRATION,
          },
        ],
      },
    ],
  },
];
