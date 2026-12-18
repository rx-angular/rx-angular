import { Routes } from '@angular/router';
import { PAGE_ROUTES } from './essentials/pages';

export const SPECULATIVE_LINK_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'essentials',
    pathMatch: 'full',
  },
  {
    path: 'essentials',
    loadComponent: () =>
      import('./essentials/essentials.component').then(
        (mod) => mod.SpeculativeLinkEssentialsComponent,
      ),
    children: PAGE_ROUTES,
  },
];
