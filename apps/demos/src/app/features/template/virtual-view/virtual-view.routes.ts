import { Routes } from '@angular/router';

export const VIRTUAL_VIEW_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'essentials',
    pathMatch: 'full',
  },
  {
    path: 'essentials',
    loadComponent: () =>
      import('./essentials/virtual-view-essentials.component').then(
        (m) => m.VirtualViewEssentialsComponent,
      ),
  },
  {
    path: 'basic-example',
    loadComponent: () =>
      import('./virtual-view-demo.component').then(
        (m) => m.VirtualViewDemoComponent,
      ),
  },
  {
    path: 'cool-example',
    loadComponent: () =>
      import('./virtual-view-cool-demo.component').then(
        (m) => m.VirtualViewCoolDemoComponent,
      ),
  },
];
