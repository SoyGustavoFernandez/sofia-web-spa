import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { environment } from '@environment/environment';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { stubRouterUrl } from '@shared/testing/router-url-stub';
import { CuarentenaSearchComponent } from './cuarentena-search.component';

const URL = `${environment.api.baseurl}/api/v1/digemid/cuarentena`;

function setup(permisos: string[], dialogResult: unknown = true) {
  const notifier = jasmine.createSpyObj<ErrorNotifierService>(
    'ErrorNotifierService',
    ['showError', 'showSuccess']
  );
  const dialog = {
    open: jasmine
      .createSpy('open')
      .and.returnValue({ afterClosed: () => of(dialogResult) }),
  };
  TestBed.configureTestingModule({
    imports: [CuarentenaSearchComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      {
        provide: AuthService,
        useValue: {
          hasPermission: (modulo: string, accion = 'Leer') =>
            permisos.includes(`${modulo}:${accion}`),
        },
      },
      { provide: ErrorNotifierService, useValue: notifier },
    ],
  });
  // The component imports the dialog module, so the fake has to be provided at component level
  TestBed.overrideComponent(CuarentenaSearchComponent, {
    add: { providers: [{ provide: MatDialog, useValue: dialog }] },
  });
  stubRouterUrl('/cuarentena');
  const fixture = TestBed.createComponent(CuarentenaSearchComponent);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  return { component: fixture.componentInstance, http };
}

const listRequest = (http: HttpTestingController) =>
  http.expectOne(r => r.method === 'GET' && r.url === URL);

describe('CuarentenaSearchComponent', () => {
  it('searches only on demand, held records by default, without actions for a reader', () => {
    const { component, http } = setup(['DIGEMID:Leer']);
    http.expectNone(r => r.url === URL);

    component.buscar();
    const request = listRequest(http);

    expect(request.request.params.get('estadoResolucion')).toBe('Retenido');
    expect(component.displayedColumns()).not.toContain('seleccion');
  });

  it('releases the selected records after confirming and searches again', () => {
    const { component, http } = setup([
      'DIGEMID:Leer',
      'DIGEMID:ResolverCuarentena',
    ]);
    component.alternar('reg-1', true);

    component.resolver('Liberado');

    const request = http.expectOne(`${URL}/resolver`);
    expect(request.request.body).toEqual({
      registroIds: ['reg-1'],
      resolucion: 'Liberado',
      acta: null,
    });
    request.flush('reg-1');
    listRequest(http);
    expect(component.seleccion().size).toBe(0);
  });

  it('offers to destroy only to users who can pick the responsible employee', () => {
    const { component } = setup(['DIGEMID:Leer', 'DIGEMID:ResolverCuarentena']);

    expect(component.puedeResolver()).toBeTrue();
    expect(component.puedeDestruir()).toBeFalse();
  });

  it('sends nothing when the destruction record dialog is cancelled', () => {
    const { component, http } = setup(
      ['DIGEMID:Leer', 'DIGEMID:ResolverCuarentena', 'Empleados:Leer'],
      false
    );
    component.alternar('reg-1', true);

    component.resolver('Destruido');

    http.expectNone(`${URL}/resolver`);
    expect(component.seleccion().size).toBe(1);
  });
});
