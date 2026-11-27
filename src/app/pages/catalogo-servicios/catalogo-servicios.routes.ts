import { Routes } from '@angular/router';

export const CATALOGO_SERVICIOS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./catalogo-servicios-search/catalogo-servicios-search.component').then(m => m.CatalogoServiciosSearchComponent),
  },
  {
    path: 'nueva',
    loadComponent: () =>
      import('./catalogo-servicios-detail/catalogo-servicios-detail.component').then(m => m.CatalogoServiciosDetailComponent),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./catalogo-servicios-detail/catalogo-servicios-detail.component').then(m => m.CatalogoServiciosDetailComponent),
  },
];
