import { Provider } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';

/** `AuthService` stub that grants exactly the given `Modulo:Accion` permissions and nothing else. */
export function providePermissions(permisos: string[], usuario: { empleadoId?: string | null; esAdmin?: boolean } = {}): Provider {
  return {
    provide: AuthService,
    useValue: {
      currentUser: () => null,
      empleadoId: () => usuario.empleadoId ?? null,
      esAdmin: () => usuario.esAdmin ?? false,
      hasPermission: (modulo: string, accion = 'Leer') => permisos.includes(`${modulo}:${accion}`),
    },
  };
}
