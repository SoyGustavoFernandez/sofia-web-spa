import { Routes } from '@angular/router';

export const CITAS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./citas-search/citas-search.component').then(
        m => m.CitasSearchComponent
      ),
  },
  {
    path: 'nueva',
    loadComponent: () =>
      import('./citas-detail/citas-detail.component').then(
        m => m.CitasDetailComponent
      ),
  },
  {
    path: 'atender',
    loadComponent: () =>
      import('./citas-atender/citas-atender.component').then(
        m => m.CitasAtenderComponent
      ),
  },
  {
    path: ':id/atender',
    loadComponent: () =>
      import('./citas-atender/citas-atender.component').then(
        m => m.CitasAtenderComponent
      ),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./citas-detail/citas-detail.component').then(
        m => m.CitasDetailComponent
      ),
  },
];
