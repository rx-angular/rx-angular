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
    // The control for the directives: the `rxLet` page as it behaves in an
    // application without `provideChunkedHydration()`.
    path: 'unprovided',
    component: RxLetPageComponent,
    providers: [
      { provide: INTERNAL_RX_CHUNKED_HYDRATION_TOKEN, useValue: null },
    ],
  },
];
