import { Routes } from '@angular/router';

export const PUSH_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'essentials',
    pathMatch: 'full',
  },
  {
    path: 'essentials',
    loadComponent: () =>
      import('./essentials/push-essentials.component').then(
        (m) => m.PushEssentialsComponent,
      ),
  },
  {
    path: 'basic-example',
    loadComponent: () =>
      import('./push-basic.component').then((m) => m.PushBasicComponent),
  },
  {
    path: 'vs-async',
    loadComponent: () =>
      import('./push-vs-async.component').then((m) => m.PushVsAsyncComponent),
  },
];
