import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { Routes } from '@angular/router';
import { provideExperimentalRxForReconciliation } from '@rx-angular/template/for';
import { INTERNAL_RX_CHUNKED_HYDRATION_TOKEN } from '@rx-angular/template/hydrate';
import { BaselinePageComponent } from './pages/baseline';
import { DeferPageComponent } from './pages/defer';
import { HomePageComponent } from './pages/home';
import { NestedPageComponent } from './pages/nested';
import { RxForPageComponent } from './pages/rx-for';
import { RxIfPageComponent } from './pages/rx-if';
import { RxLetPageComponent } from './pages/rx-let';
import { SignalsPageComponent } from './pages/signals';
import { SlicedPageComponent } from './pages/sliced';
import { UnheldPageComponent } from './pages/unheld';
import { VirtualViewPageComponent } from './pages/virtual-view';

export const routes: Routes = [
  { path: '', component: HomePageComponent },
  { path: 'baseline', component: BaselinePageComponent },
  { path: 'sliced', component: SlicedPageComponent },
  { path: 'nested', component: NestedPageComponent },
  { path: 'defer', component: DeferPageComponent },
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
            ? inject(INTERNAL_RX_CHUNKED_HYDRATION_TOKEN, { skipSelf: true })
            : null,
      },
    ],
  },
];
