import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { providePermissions } from '@shared/testing/permissions-testing.providers';
import { stubRouterUrl } from '@shared/testing/router-url-stub';
import { EstadoSesion, SesionCaja } from '../models/sesion-caja.model';
import { SesionesDetailComponent } from './sesiones-detail.component';

const BASE = `${environment.api.baseurl}/api/v1/pos`;

function sesion(estadoSesion: EstadoSesion): SesionCaja {
  return {
    id: 'ses-1',
    sucursalId: 'suc-1',
    sucursalNombre: 'Miraflores',
    empleadoId: 'emp-1',
    empleadoNombre: 'Cajero QA',
    fechaHoraApertura: '2026-10-02T13:00:00Z',
    montoAperturaEfectivo: 100,
    montoCierreCalculado: null,
    montoCierreDeclarado: null,
    diferenciaArqueo: null,
    estadoSesion,
  };
}

function buttonLabels(
  permisos: string[],
  estadoSesion = EstadoSesion.Abierta,
  usuario: { empleadoId?: string | null; esAdmin?: boolean } = { empleadoId: 'emp-1' },
): string[] {
  TestBed.configureTestingModule({
    imports: [SesionesDetailComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      providePermissions(permisos, usuario),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'ses-1' }), data: {} } } },
    ],
  });
  stubRouterUrl('/sesiones-caja/ses-1');
  const fixture = TestBed.createComponent(SesionesDetailComponent);
  const httpMock = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  httpMock.expectOne(`${BASE}/ses-1`).flush(sesion(estadoSesion));
  fixture.detectChanges();
  httpMock.verify();
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).map(b => b.textContent?.trim() ?? '');
}

describe('SesionesDetailComponent — close cash session button', () => {
  it('offers closing an open session with POS:CerrarCaja', () => {
    expect(buttonLabels(['POS:Leer', 'POS:CerrarCaja'])).toContain('sesionesCaja.actions.cerrar-sesion');
  });

  it('hides closing from a user who can read and open cash sessions but not close them', () => {
    expect(buttonLabels(['POS:Leer', 'POS:AperturarCaja'])).not.toContain('sesionesCaja.actions.cerrar-sesion');
  });

  it('hides closing from a user who is not the session owner', () => {
    expect(buttonLabels(['POS:Leer', 'POS:CerrarCaja'], EstadoSesion.Abierta, { empleadoId: 'emp-2' })).not.toContain('sesionesCaja.actions.cerrar-sesion');
  });

  it('offers closing to an Admin who is not the session owner', () => {
    expect(buttonLabels(['POS:Leer', 'POS:CerrarCaja'], EstadoSesion.Abierta, { empleadoId: 'emp-2', esAdmin: true })).toContain('sesionesCaja.actions.cerrar-sesion');
  });

  it('never offers closing a session that is already closed', () => {
    expect(buttonLabels(['POS:Leer', 'POS:CerrarCaja'], EstadoSesion.Cerrada)).not.toContain('sesionesCaja.actions.cerrar-sesion');
  });
});

describe('SesionesDetailComponent — sales on hold warning', () => {
  function warningShown(ventasEnEspera: number): boolean {
    TestBed.configureTestingModule({
      imports: [SesionesDetailComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        provideTranslocoTesting(),
        providePermissions(['POS:Leer', 'POS:CerrarCaja'], { empleadoId: 'emp-1' }),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'ses-1' }), data: {} } } },
      ],
    });
    stubRouterUrl('/sesiones-caja/ses-1');
    const fixture = TestBed.createComponent(SesionesDetailComponent);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne(`${BASE}/ses-1`).flush(sesion(EstadoSesion.Abierta));
    fixture.detectChanges();
    fixture.componentInstance.abrirCierre();
    TestBed.inject(HttpTestingController).expectOne(`${BASE}/ses-1`).flush({ ...sesion(EstadoSesion.Abierta), ventasEnEspera });
    fixture.detectChanges();
    return !!(fixture.nativeElement as HTMLElement).querySelector('[data-testid=aviso-en-espera]');
  }

  it('warns before closing when there are sales on hold', () => {
    expect(warningShown(2)).toBeTrue();
  });

  it('stays quiet when nothing is on hold', () => {
    expect(warningShown(0)).toBeFalse();
  });
});
