import { Routes } from '@angular/router';

const formulario = () => import('./compras-form/compras-form.component').then(m => m.ComprasFormComponent);

export const COMPRAS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./compras-search/compras-search.component').then(m => m.ComprasSearchComponent),
  },
  { path: 'nueva', loadComponent: formulario },
  {
    path: 'reponer',
    loadComponent: () => import('./compras-reponer/compras-reponer.component').then(m => m.ComprasReponerComponent),
  },
  {
    path: ':id',
    loadComponent: () => import('./compras-detail/compras-detail.component').then(m => m.ComprasDetailComponent),
  },
  { path: ':id/editar', loadComponent: formulario },
];
