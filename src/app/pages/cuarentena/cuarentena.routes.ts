import { Route } from '@angular/router';

export const CUARENTENA_ROUTES: Route[] = [
  {
    path: '',
    loadComponent: () =>
      import('./cuarentena-search/cuarentena-search.component').then(
        m => m.CuarentenaSearchComponent
      ),
  },
];
