import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { environment } from '@environment/environment';
import { AuthService } from '@core/auth/auth.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { PrimerosPasos } from './models/onboarding.model';
import { PrimerosPasosComponent, pasosDe } from './primeros-pasos.component';
import { SerieBoletaDialogComponent } from './serie-boleta-dialog.component';

const URL = `${environment.api.baseurl}/api/v1/onboarding/primeros-pasos`;
const CLAVE = 'sofia_primeros_pasos_oculto_emp-1';

function estado(overrides: Partial<PrimerosPasos> = {}): PrimerosPasos {
  return {
    mostrar: true,
    sucursalId: 'suc-1',
    serieBoleta: false,
    productoConStock: false,
    cajaAbierta: false,
    equipoAgregado: false,
    ...overrides,
  };
}

function setup(roles: string[] = ['Admin'], guardado = true) {
  const dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
  dialog.open.and.returnValue({ afterClosed: () => of(guardado) } as ReturnType<MatDialog['open']>);
  const auth = {
    loadPermissions: () => of({ roles, permisos: [] }),
    empresaId: () => 'emp-1',
  };
  TestBed.configureTestingModule({
    imports: [PrimerosPasosComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: AuthService, useValue: auth },
    ],
  });
  TestBed.overrideProvider(MatDialog, { useValue: dialog });
  const fixture = TestBed.createComponent(PrimerosPasosComponent);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const porId = (id: string) => element.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const httpMock = TestBed.inject(HttpTestingController);
  const responder = (datos: PrimerosPasos) => {
    httpMock.expectOne(URL).flush(datos);
    fixture.detectChanges();
  };
  return { fixture, httpMock, dialog, porId, responder, element };
}

describe('pasosDe', () => {
  it('highlights the first pending step and blocks selling until the others are done', () => {
    const pasos = pasosDe(estado({ serieBoleta: true }));

    expect(pasos.filter(p => p.hecho).map(p => p.id)).toEqual(['local', 'serie']);
    expect(pasos.find(p => p.actual)?.id).toBe('producto');
    expect(pasos.find(p => p.id === 'venta')?.bloqueado).toBeTrue();
  });

  it('unblocks the first sale once everything before it is done', () => {
    const pasos = pasosDe(estado({ serieBoleta: true, productoConStock: true, cajaAbierta: true }));

    expect(pasos.find(p => p.id === 'venta')).toEqual({ id: 'venta', hecho: false, actual: true, bloqueado: false });
  });
});

describe('PrimerosPasosComponent', () => {
  beforeEach(() => localStorage.removeItem(CLAVE));
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.removeItem(CLAVE);
  });

  it('makes no request for users who are not the administrator', () => {
    const { porId, httpMock } = setup(['Cajero']);

    httpMock.expectNone(URL);
    expect(porId('primeros-pasos')).toBeNull();
  });

  it('lists the five steps for a new company', () => {
    const { porId, responder, element } = setup();

    responder(estado());

    expect(porId('primeros-pasos')).not.toBeNull();
    expect(element.querySelectorAll('[data-paso]').length).toBe(5);
    expect(porId('vender')?.hasAttribute('disabled')).toBeTrue();
    expect(porId('equipo')).not.toBeNull();
  });

  it('shows nothing once there is nothing to guide', () => {
    const { porId, responder } = setup();

    responder(estado({ mostrar: false, sucursalId: null }));

    expect(porId('primeros-pasos')).toBeNull();
    expect(porId('mostrar-guia')).toBeNull();
  });

  it('reloads the progress after a step is saved', () => {
    const { porId, responder, dialog } = setup();
    responder(estado());

    porId('configurar-serie')!.click();

    expect(dialog.open).toHaveBeenCalledWith(SerieBoletaDialogComponent, { width: '440px', data: { sucursalId: 'suc-1' } });
    responder(estado({ serieBoleta: true }));
    expect(porId('configurar-serie')).toBeNull();
  });

  it('keeps the progress as it was when a step is cancelled', () => {
    const { porId, responder, httpMock } = setup(['Admin'], false);
    responder(estado());

    porId('agregar-producto')!.click();

    httpMock.expectNone(URL);
  });

  it('can be hidden and shown again, remembering the choice in this browser', () => {
    const { porId, responder, fixture } = setup();
    responder(estado());

    porId('ocultar-guia')!.click();
    fixture.detectChanges();

    expect(porId('primeros-pasos')).toBeNull();
    expect(localStorage.getItem(CLAVE)).toBe('true');

    porId('mostrar-guia')!.click();
    fixture.detectChanges();

    expect(porId('primeros-pasos')).not.toBeNull();
  });
});
