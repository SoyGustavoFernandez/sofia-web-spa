import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { AuthService } from '@core/auth/auth.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { activatedRouteStub } from '@shared/testing/activated-route-stub';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { DevolucionConDetalle } from '../models/devolucion.model';
import { DevolucionesDetailComponent } from './devoluciones-detail.component';

const URL = `${environment.api.baseurl}/api/v1/devoluciones/dev-1`;

function devolucion(overrides: Partial<DevolucionConDetalle> = {}): DevolucionConDetalle {
  return {
    id: 'dev-1',
    comprobanteOrigenId: 'cmp-1',
    empleadoAutorizaId: 'emp-1',
    fechaDevolucion: '2026-11-05T15:00:00Z',
    motivoSunatCatalogo: '07',
    sustentoDescriptivo: 'Producto en mal estado',
    ventaId: 'venta-1',
    codigoVenta: 'B001-00000011',
    numeroNotaCredito: 'BC01-00000007',
    clienteNombre: 'Público General',
    empleadoAutorizaNombre: 'Ana Perez',
    sucursalNombre: 'Sede Central',
    montoNotaCredito: 35,
    montoReembolsado: 35,
    metodoReembolso: 'YapePlin',
    lineas: [
      { id: 'l1', detalleVentaId: 'dv1', productoNombre: 'Paracetamol 500mg', numeroLote: 'L-001', presentacion: null, cantidadDevuelta: 2, precioUnitario: 10, subtotal: 20, destino: 'Reingreso_Venta' },
      { id: 'l2', detalleVentaId: 'dv2', productoNombre: 'Ibuprofeno 400mg', numeroLote: 'L-002', presentacion: 'Caja x10', cantidadDevuelta: 1, precioUnitario: 15, subtotal: 15, destino: 'Cuarentena_DIGEMID' },
    ],
    ...overrides,
  };
}

function setup(permisos: string[] = ['Ventas:Leer']) {
  const notifier = jasmine.createSpyObj<ErrorNotifierService>('ErrorNotifierService', ['showError', 'showSuccess']);
  TestBed.configureTestingModule({
    imports: [DevolucionesDetailComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: ActivatedRoute, useValue: activatedRouteStub({ id: 'dev-1' }) },
      { provide: AuthService, useValue: { hasPermission: (modulo: string, accion = 'Leer') => permisos.includes(`${modulo}:${accion}`) } },
      { provide: ErrorNotifierService, useValue: notifier },
    ],
  });
  const fixture = TestBed.createComponent(DevolucionesDetailComponent);
  const httpMock = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  const query = (testId: string) => element.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  return { fixture, component: fixture.componentInstance, httpMock, notifier, element, query };
}

describe('DevolucionesDetailComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows the credit note, the sale data, the amounts and the justification', () => {
    const { fixture, httpMock, query } = setup();
    httpMock.expectOne(URL).flush(devolucion());
    fixture.detectChanges();

    expect(query('nota-credito')?.textContent?.trim()).toBe('BC01-00000007');
    expect(query('codigo-venta')?.textContent?.trim()).toBe('B001-00000011');
    expect(query('monto-nota-credito')?.textContent).toContain('35.00');
    expect(query('monto-reembolsado')?.textContent).toContain('35.00');
    expect(query('sustento')?.textContent?.trim()).toBe('Producto en mal estado');
    expect(fixture.nativeElement.textContent).toContain('devoluciones.metodo.YapePlin');
    expect(fixture.nativeElement.textContent).toContain('devoluciones.motivo.07');
  });

  it('lists every returned line with its destination and adds up the total returned', () => {
    const { fixture, httpMock, query } = setup();
    httpMock.expectOne(URL).flush(devolucion());
    fixture.detectChanges();

    const filas = Array.from(query('lineas')?.querySelectorAll('tr.mat-mdc-row') ?? []).map(f => f.textContent?.replace(/\s+/g, ' ').trim());

    expect(filas.length).toBe(2);
    expect(filas[0]).toContain('Paracetamol 500mg');
    expect(filas[0]).toContain('L-001');
    expect(filas[0]).toContain('—');
    expect(filas[0]).toContain('devoluciones.destino.Reingreso_Venta');
    expect(filas[1]).toContain('Caja x10');
    expect(filas[1]).toContain('devoluciones.destino.Cuarentena_DIGEMID');
    expect(query('total-devuelto')?.textContent).toContain('35.00');
  });

  it('links to the sale only when the user can open sales', () => {
    const conVentas = setup(['Ventas:Leer']);
    conVentas.httpMock.expectOne(URL).flush(devolucion());
    conVentas.fixture.detectChanges();
    expect(conVentas.query('ver-venta')?.getAttribute('href')).toBe('/pos/venta-1');
    conVentas.httpMock.verify();

    TestBed.resetTestingModule();
    const sinVentas = setup([]);
    sinVentas.httpMock.expectOne(URL).flush(devolucion());
    sinVentas.fixture.detectChanges();
    expect(sinVentas.query('ver-venta')).toBeNull();
  });

  it('says there is no credit note for an old return and hides the sale link when the sale is unknown', () => {
    const { fixture, httpMock, query } = setup();
    httpMock.expectOne(URL).flush(devolucion({ numeroNotaCredito: null, ventaId: null, codigoVenta: null, sucursalNombre: null, montoNotaCredito: null }));
    fixture.detectChanges();

    expect(query('nota-credito')?.textContent?.trim()).toBe('devoluciones.detail.sinNotaCredito');
    expect(query('codigo-venta')?.textContent?.trim()).toBe('—');
    expect(query('ver-venta')).toBeNull();
    expect(query('monto-nota-credito')?.textContent).toContain('0.00');
  });

  it('tells the user when the return cannot be loaded', () => {
    const { component, httpMock, notifier } = setup();

    httpMock.expectOne(URL).flush({ code: 'Devolucion.NotFound' }, { status: 404, statusText: 'Not Found' });

    expect(notifier.showError).toHaveBeenCalledOnceWith('devoluciones.detail.loadError');
    expect(component.loading()).toBeFalse();
    expect(component.devolucion()).toBeNull();
  });
});
