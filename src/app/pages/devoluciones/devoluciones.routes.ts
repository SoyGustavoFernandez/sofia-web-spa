import { Route } from '@angular/router';

export const DEVOLUCIONES_ROUTES: Route[] = [
  {
    path: '',
    loadComponent: () =>
      import('./devoluciones-search/devoluciones-search.component').then(m => m.DevolucionesSearchComponent),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./devoluciones-detail/devoluciones-detail.component').then(m => m.DevolucionesDetailComponent),
  },
];
