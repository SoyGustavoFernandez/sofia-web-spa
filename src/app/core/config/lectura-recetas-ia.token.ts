import { InjectionToken } from '@angular/core';

// Off for everyone: the photo carries patient data. Turn it on together with LecturaRecetas:Habilitada in the API
export const LECTURA_RECETAS_IA = new InjectionToken<boolean>('LECTURA_RECETAS_IA', {
  providedIn: 'root',
  factory: () => false,
});
