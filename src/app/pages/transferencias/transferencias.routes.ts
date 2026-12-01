import { Routes } from '@angular/router';
export const TRANSFERENCIAS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./transferencias-search/transferencias-search.component').then(
        m => m.TransferenciasSearchComponent
      ),
  },
  {
    path: 'nueva',
    loadComponent: () =>
      import('./transferencia-detail/transferencia-detail.component').then(
        m => m.TransferenciaDetailComponent
      ),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./transferencia-detail/transferencia-detail.component').then(
        m => m.TransferenciaDetailComponent
      ),
  },
];
