import { inject } from '@angular/core';
import { CanActivateFn, Route, Router } from '@angular/router';
import { LECTURA_RECETAS_IA } from '@core/config/lectura-recetas-ia.token';
import { RecetasScannerComponent } from './recetas-scanner/recetas-scanner.component';
import { RecetasSearchComponent } from './recetas-search/recetas-search.component';
import { RecetasDetailComponent } from './recetas-detail/recetas-detail.component';

const lecturaIaGuard: CanActivateFn = () =>
  inject(LECTURA_RECETAS_IA) || inject(Router).createUrlTree(['/recetas-medicas']);

export const RECETAS_MEDICAS_ROUTES: Route[] = [
  { path: '', component: RecetasSearchComponent },
  { path: 'escanear', component: RecetasScannerComponent, canActivate: [lecturaIaGuard] },
  { path: 'nueva', component: RecetasDetailComponent, data: { isNew: true } },
  { path: ':id', component: RecetasDetailComponent },
];
