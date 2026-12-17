import { Route } from '@angular/router';

export const AUDITORIA_ROUTES: Route[] = [
  {
    path: '',
    loadComponent: () =>
      import('./auditoria-search/auditoria-search.component').then(
        m => m.AuditoriaSearchComponent
      ),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./auditoria-detail/auditoria-detail.component').then(
        m => m.AuditoriaDetailComponent
      ),
  },
];
