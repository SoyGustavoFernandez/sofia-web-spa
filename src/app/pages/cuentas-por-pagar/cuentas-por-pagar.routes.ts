import { Routes } from '@angular/router';

export const CUENTAS_POR_PAGAR_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./cuentas-search/cuentas-search.component').then(m => m.CuentasSearchComponent),
  },
];
