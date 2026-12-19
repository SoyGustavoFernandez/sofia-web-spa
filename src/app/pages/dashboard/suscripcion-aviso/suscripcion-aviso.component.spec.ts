import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { environment } from '@environment/environment';
import { AuthService } from '@core/auth/auth.service';
import { PagoSuscripcionDialogComponent } from '@shared/components/pago-suscripcion/pago-suscripcion-dialog.component';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { EmpresaDto, EstadoEmpresa } from '../../empresa/models/empresa.model';
import { DIAS_AVISO_VENCIMIENTO, SuscripcionAvisoComponent, avisoVencimiento } from './suscripcion-aviso.component';

const EMPRESA_ID = 'emp-1';
const URL = `${environment.api.baseurl}/api/v1/empresas/${EMPRESA_ID}`;
const AHORA = new Date(2026, 10, 10, 9, 0, 0);

function empresa(overrides: Partial<EmpresaDto> = {}): EmpresaDto {
  return {
    id: EMPRESA_ID,
    nombre: 'Botica Sol',
    ruc: null,
    estado: EstadoEmpresa.Activo,
    fechaInicioTrial: new Date(2026, 0, 1).toISOString(),
    fechaVencimiento: enDias(3),
    estaVigente: true,
    cantidadSucursales: 1,
    exigirRegistroReceta: false,
    plan: 2,
    limites: { sucursales: 3, usuarios: 10, lecturasIa: 100 },
    limiteSucursales: null,
    limiteUsuarios: null,
    limiteLecturasIa: null,
    ...overrides,
  };
}

function enDias(dias: number, desde: Date = new Date()): string {
  return new Date(desde.getTime() + dias * 86_400_000).toISOString();
}

function setup(options: { puedeLeerEmpresa?: boolean; permisosFallan?: boolean } = {}) {
  const dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
  const auth = {
    loadPermissions: () => (options.permisosFallan ? throwError(() => new Error('down')) : of({ roles: [], permisos: [] })),
    hasPermission: (modulo: string) => modulo === 'Empresas' && (options.puedeLeerEmpresa ?? true),
    empresaId: () => EMPRESA_ID,
    nombreEmpresa: () => 'Botica Sol',
  };
  TestBed.configureTestingModule({
    imports: [SuscripcionAvisoComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: AuthService, useValue: auth },
      { provide: MatDialog, useValue: dialog },
    ],
  });
  const fixture = TestBed.createComponent(SuscripcionAvisoComponent);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const aviso = () => element.querySelector<HTMLElement>('[data-testid="suscripcion-aviso"]');
  return { fixture, httpMock: TestBed.inject(HttpTestingController), dialog, aviso, element };
}

describe('SuscripcionAvisoComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('warns when the subscription expires within the notice window', () => {
    const { fixture, httpMock, aviso } = setup();

    httpMock.expectOne(URL).flush(empresa({ fechaVencimiento: enDias(3) }));
    fixture.detectChanges();

    expect(aviso()?.textContent).toContain('suscripcion.aviso.suscripcionVariosDias');
  });

  it('uses the trial wording while the company is on trial', () => {
    const { fixture, httpMock, aviso } = setup();

    httpMock.expectOne(URL).flush(empresa({ estado: EstadoEmpresa.TrialActivo, fechaVencimiento: enDias(0.5) }));
    fixture.detectChanges();

    expect(aviso()?.textContent).toContain('suscripcion.aviso.pruebaUnDia');
  });

  it('stays hidden while the expiry is far away', () => {
    const { fixture, httpMock, aviso } = setup();

    httpMock.expectOne(URL).flush(empresa({ fechaVencimiento: enDias(DIAS_AVISO_VENCIMIENTO + 5) }));
    fixture.detectChanges();

    expect(aviso()).toBeNull();
  });

  it('does not ask for the company when the user cannot read it', () => {
    const { httpMock, aviso } = setup({ puedeLeerEmpresa: false });

    httpMock.expectNone(URL);
    expect(aviso()).toBeNull();
  });

  it('stays hidden when permissions or the company fail to load', () => {
    const sinPermisos = setup({ permisosFallan: true });
    sinPermisos.httpMock.expectNone(URL);
    expect(sinPermisos.aviso()).toBeNull();

    TestBed.resetTestingModule();
    const sinEmpresa = setup();
    sinEmpresa.httpMock.expectOne(URL).flush(null, { status: 500, statusText: 'Server Error' });
    sinEmpresa.fixture.detectChanges();
    expect(sinEmpresa.aviso()).toBeNull();
  });

  it('opens the payment details naming the company', () => {
    const { fixture, httpMock, dialog, element } = setup();
    httpMock.expectOne(URL).flush(empresa());
    fixture.detectChanges();

    element.querySelector<HTMLButtonElement>('[data-testid="como-pagar"]')!.click();

    expect(dialog.open).toHaveBeenCalledOnceWith(PagoSuscripcionDialogComponent, jasmine.objectContaining({ data: { empresa: 'Botica Sol' } }));
  });
});

describe('avisoVencimiento', () => {
  it('counts started days, so a few hours left still read as 1 day', () => {
    expect(avisoVencimiento(empresa({ fechaVencimiento: enDias(0.2, AHORA) }), AHORA)?.dias).toBe(1);
    expect(avisoVencimiento(empresa({ fechaVencimiento: enDias(2.1, AHORA) }), AHORA)?.dias).toBe(3);
  });

  it('includes the last day of the window and excludes the next one', () => {
    expect(avisoVencimiento(empresa({ fechaVencimiento: enDias(DIAS_AVISO_VENCIMIENTO, AHORA) }), AHORA)?.dias).toBe(DIAS_AVISO_VENCIMIENTO);
    expect(avisoVencimiento(empresa({ fechaVencimiento: enDias(DIAS_AVISO_VENCIMIENTO + 0.1, AHORA) }), AHORA)).toBeNull();
  });

  it('returns nothing for a company that is not active', () => {
    expect(avisoVencimiento(empresa({ estaVigente: false, fechaVencimiento: enDias(1, AHORA) }), AHORA)).toBeNull();
  });

  it('tells trial from paid subscription', () => {
    expect(avisoVencimiento(empresa({ estado: EstadoEmpresa.TrialActivo, fechaVencimiento: enDias(1, AHORA) }), AHORA)?.enPrueba).toBeTrue();
    expect(avisoVencimiento(empresa({ estado: EstadoEmpresa.Activo, fechaVencimiento: enDias(1, AHORA) }), AHORA)?.enPrueba).toBeFalse();
  });
});
