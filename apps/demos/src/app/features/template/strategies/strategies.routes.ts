import { Routes } from '@angular/router';

export const STRATEGIES_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'essentials',
    pathMatch: 'full',
  },
  {
    path: 'essentials',
    loadComponent: () =>
      import('./essentials/essentials.component').then(
        (m) => m.StrategiesEssentialsComponent,
      ),
  },
  {
    path: 'comparison',
    loadComponent: () =>
      import('./comparison/comparison.component').then(
        (m) => m.ComparisonComponent,
      ),
  },
  {
    path: 'pixel-priority',
    loadComponent: () =>
      import('./pixel-priority/pixel-priority.component').then(
        (m) => m.PixelPriorityComponent,
      ),
  },
];
