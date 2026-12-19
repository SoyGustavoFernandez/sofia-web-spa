import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { environment } from '@environment/environment';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { ConfirmDialogComponent } from '@shared/components/confirm-dialog/confirm-dialog.component';
import { activatedRouteStub } from '@shared/testing/activated-route-stub';
import { stubRouterUrl } from '@shared/testing/router-url-stub';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { SuscripcionFechaDialogComponent } from '../dialogs/suscripcion-fecha-dialog/suscripcion-fecha-dialog.component';
import { EmpresaDto, EstadoEmpresa, PlanSuscripcion } from '../models/empresa.model';
import { EmpresaDetailComponent } from './empresa-detail.component';

const PROPIA_ID = 'emp-propia';
const CLIENTE_ID = 'emp-cliente';
const BASE = `${environment.api.baseurl}/api/v1/empresas`;
const FECHA = '2027-01-15T04:59:59.000Z';

function empresa(id: string, overrides: Partial<EmpresaDto> = {}): EmpresaDto {
  return {
    id,
    nombre: 'Botica Sol',
    ruc: '20123456789',
    estado: EstadoEmpresa.TrialActivo,
    fechaInicioTrial: '2026-11-01T00:00:00Z',
    fechaVencimiento: '2026-12-01T00:00:00Z',
    estaVigente: true,
    cantidadSucursales: 1,
    exigirRegistroReceta: false,
    plan: PlanSuscripcion.Botica,
    limites: { sucursales: 1, usuarios: 3, lecturasIa: 30 },
    limiteSucursales: null,
    limiteUsuarios: null,
    limiteLecturasIa: null,
    ...overrides,
  };
}

function setup(options: { id: string; esAdminPlataforma: boolean; empresa?: Partial<EmpresaDto>; dialogResult?: unknown }) {
  const notifier = jasmine.createSpyObj<ErrorNotifierService>('ErrorNotifierService', ['showError', 'showSuccess', 'showServerError']);
  const auth = {
    esAdminPlataforma: signal(options.esAdminPlataforma),
    empresaId: () => PROPIA_ID,
    hasPermission: () => true,
  };
  TestBed.configureTestingModule({
    imports: [EmpresaDetailComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: ActivatedRoute, useValue: activatedRouteStub({ id: options.id }) },
      { provide: AuthService, useValue: auth },
      { provide: ErrorNotifierService, useValue: notifier },
    ],
  });
  stubRouterUrl('/empresas');
  const fixture = TestBed.createComponent(EmpresaDetailComponent);
  // MaterialModule gives the component its own MatDialog, so the spy goes on the instance it injects
  const dialog = fixture.debugElement.injector.get(MatDialog);
  spyOn(dialog, 'open').and.returnValue({ afterClosed: () => of(options.dialogResult) } as ReturnType<MatDialog['open']>);
  const httpMock = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  httpMock.expectOne(`${BASE}/${options.id}`).flush(empresa(options.id, options.empresa));
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const query = (testId: string) => element.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
  return { fixture, httpMock, notifier, dialog, query };
}

describe('EmpresaDetailComponent', () => {
  afterEach(() => {
    const http = TestBed.inject(HttpTestingController);
    // The billing card of the platform operator has its own spec
    http.match(request => request.url.endsWith('/facturacion-sunat'));
    http.verify();
  });

  it('shows a company user only the edit action on its own company', () => {
    const { query } = setup({ id: PROPIA_ID, esAdminPlataforma: false });

    expect(query('editar')).not.toBeNull();
    expect(query('activar-suscripcion')).toBeNull();
    expect(query('extender-prueba')).toBeNull();
    expect(query('suspender')).toBeNull();
    expect(query('cancelar-suscripcion')).toBeNull();
  });

  it('resolves the state label in the template, so it is translated even on a direct URL load', () => {
    const { fixture } = setup({ id: PROPIA_ID, esAdminPlataforma: false, empresa: { estado: EstadoEmpresa.Suspendido } });

    const estado = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('mat-form-field input');

    expect(estado?.value).toBe(`empresa.estado.${EstadoEmpresa.Suspendido}`);
  });

  it('saves the prescription policy the admin switches on', () => {
    const { fixture, httpMock, query } = setup({ id: PROPIA_ID, esAdminPlataforma: false });
    query('editar')!.click();
    fixture.detectChanges();

    const toggle = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('[data-testid="exigir-registro-receta"] button');
    toggle!.click();
    fixture.componentInstance.save();

    const request = httpMock.expectOne(`${BASE}/${PROPIA_ID}`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.exigirRegistroReceta).toBeTrue();
    request.flush(null);
    httpMock.expectOne(`${BASE}/${PROPIA_ID}`).flush(empresa(PROPIA_ID, { exigirRegistroReceta: true }));
  });

  it('shows the platform operator every subscription action on another company, but not edit', () => {
    const { query } = setup({ id: CLIENTE_ID, esAdminPlataforma: true });

    expect(query('activar-suscripcion')).not.toBeNull();
    expect(query('extender-prueba')).not.toBeNull();
    expect(query('suspender')).not.toBeNull();
    expect(query('cancelar-suscripcion')).not.toBeNull();
    expect(query('editar')).toBeNull();
  });

  it('never offers the platform operator to block its own company', () => {
    const { query } = setup({ id: PROPIA_ID, esAdminPlataforma: true });

    expect(query('activar-suscripcion')).not.toBeNull();
    expect(query('suspender')).toBeNull();
    expect(query('cancelar-suscripcion')).toBeNull();
    expect(query('editar')).not.toBeNull();
  });

  it('offers to extend the trial only while the company is on trial, and hides the state it already has', () => {
    const activa = setup({ id: CLIENTE_ID, esAdminPlataforma: true, empresa: { estado: EstadoEmpresa.Activo } });
    expect(activa.query('extender-prueba')).toBeNull();

    TestBed.resetTestingModule();
    const suspendida = setup({ id: CLIENTE_ID, esAdminPlataforma: true, empresa: { estado: EstadoEmpresa.Suspendido, estaVigente: false } });
    expect(suspendida.query('suspender')).toBeNull();
    expect(suspendida.query('cancelar-suscripcion')).not.toBeNull();
  });

  it('activates with the plan and date chosen in the dialog and reloads', () => {
    const activacion = { fechaVencimiento: FECHA, plan: PlanSuscripcion.Cadena, limiteSucursales: null, limiteUsuarios: null, limiteLecturasIa: null };
    const { httpMock, notifier, dialog, query } = setup({ id: CLIENTE_ID, esAdminPlataforma: true, dialogResult: activacion });

    query('activar-suscripcion')!.click();

    expect(dialog.open).toHaveBeenCalledOnceWith(
      SuscripcionFechaDialogComponent,
      jasmine.objectContaining({ data: jasmine.objectContaining({ empresa: 'Botica Sol', fechaVencimiento: '2026-12-01T00:00:00Z', plan: PlanSuscripcion.Botica }) }),
    );
    const req = httpMock.expectOne(`${BASE}/${CLIENTE_ID}/suscripcion/activar`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(activacion);
    req.flush(null);
    httpMock.expectOne(`${BASE}/${CLIENTE_ID}`).flush(empresa(CLIENTE_ID, { estado: EstadoEmpresa.Activo }));

    expect(notifier.showSuccess).toHaveBeenCalledOnceWith('empresa.suscripcion.activarOk');
  });

  it('extends the trial until the date chosen in the dialog', () => {
    const { httpMock, query } = setup({ id: CLIENTE_ID, esAdminPlataforma: true, dialogResult: FECHA });

    query('extender-prueba')!.click();

    const req = httpMock.expectOne(`${BASE}/${CLIENTE_ID}/suscripcion/extender-prueba`);
    expect(req.request.body).toEqual({ fechaVencimiento: FECHA });
    req.flush(null);
    httpMock.expectOne(`${BASE}/${CLIENTE_ID}`).flush(empresa(CLIENTE_ID));
  });

  it('calls nothing when the date dialog is cancelled', () => {
    const { httpMock, query } = setup({ id: CLIENTE_ID, esAdminPlataforma: true, dialogResult: undefined });

    query('activar-suscripcion')!.click();

    httpMock.expectNone(r => r.method === 'PUT');
  });

  it('suspends only after confirming', () => {
    const rechazado = setup({ id: CLIENTE_ID, esAdminPlataforma: true, dialogResult: false });
    rechazado.query('suspender')!.click();
    expect(rechazado.dialog.open).toHaveBeenCalledOnceWith(ConfirmDialogComponent, jasmine.anything());
    rechazado.httpMock.expectNone(r => r.method === 'PUT');

    TestBed.resetTestingModule();
    const confirmado = setup({ id: CLIENTE_ID, esAdminPlataforma: true, dialogResult: true });
    confirmado.query('suspender')!.click();
    confirmado.httpMock.expectOne(`${BASE}/${CLIENTE_ID}/suscripcion/suspender`).flush(null);
    confirmado.httpMock.expectOne(`${BASE}/${CLIENTE_ID}`).flush(empresa(CLIENTE_ID, { estado: EstadoEmpresa.Suspendido, estaVigente: false }));
    expect(confirmado.notifier.showSuccess).toHaveBeenCalledOnceWith('empresa.suscripcion.suspenderOk');
  });

  it('cancels after confirming', () => {
    const { httpMock, notifier, query } = setup({ id: CLIENTE_ID, esAdminPlataforma: true, dialogResult: true });

    query('cancelar-suscripcion')!.click();

    httpMock.expectOne(`${BASE}/${CLIENTE_ID}/suscripcion/cancelar`).flush(null);
    httpMock.expectOne(`${BASE}/${CLIENTE_ID}`).flush(empresa(CLIENTE_ID, { estado: EstadoEmpresa.Cancelado, estaVigente: false }));
    expect(notifier.showSuccess).toHaveBeenCalledOnceWith('empresa.suscripcion.cancelarOk');
  });

  it('explains a rejection the API names and falls back to a generic message otherwise', () => {
    const conocido = setup({ id: CLIENTE_ID, esAdminPlataforma: true, dialogResult: FECHA });
    conocido.query('extender-prueba')!.click();
    conocido.httpMock
      .expectOne(`${BASE}/${CLIENTE_ID}/suscripcion/extender-prueba`)
      .flush({ code: 'Empresa.Suscripcion.NoEstaEnPrueba' }, { status: 409, statusText: 'Conflict' });
    expect(conocido.notifier.showServerError).toHaveBeenCalledOnceWith(jasmine.anything(), 'empresa.suscripcion.errorNoEstaEnPrueba');

    TestBed.resetTestingModule();
    const desconocido = setup({ id: CLIENTE_ID, esAdminPlataforma: true, dialogResult: FECHA });
    desconocido.query('activar-suscripcion')!.click();
    desconocido.httpMock.expectOne(`${BASE}/${CLIENTE_ID}/suscripcion/activar`).flush(null, { status: 500, statusText: 'Server Error' });
    expect(desconocido.notifier.showServerError).toHaveBeenCalledOnceWith(jasmine.anything(), 'empresa.suscripcion.error');
  });
});
