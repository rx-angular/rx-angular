import { Routes } from '@angular/router';

export const CDK_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'transformations',
    pathMatch: 'full',
  },
  {
    path: 'transformations',
    loadComponent: () =>
      import('./transformations/transformations.component').then(
        (mod) => mod.TransformationsComponent,
      ),
  },
  {
    path: 'strategy-provider',
    loadComponent: () =>
      import('./strategy-provider/strategy-provider.component').then(
        (mod) => mod.StrategyProviderComponent,
      ),
  },
  {
    path: 'schedule-task',
    loadComponent: () =>
      import('./schedule-task/schedule-task.component').then(
        (mod) => mod.ScheduleTaskComponent,
      ),
  },
  {
    path: 'coercing',
    loadComponent: () =>
      import('./coercing/coercing.component').then(
        (mod) => mod.CoercingComponent,
      ),
  },
  {
    path: 'notifications',
    loadComponent: () =>
      import('./notifications/notifications.component').then(
        (mod) => mod.NotificationsComponent,
      ),
  },
];
