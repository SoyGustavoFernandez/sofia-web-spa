import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@environment/environment';
import { AuthService } from '@core/auth/auth.service';
import { SearchStateService } from '@core/services/shared/search-state.service';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { stubRouterUrl } from '@shared/testing/router-url-stub';
import { toLocalDayEndIso, toLocalDayStartIso } from '@shared/utils/date-only.util';
import { DestinoDevolucion, MetodoPago } from '../../pos/models/venta.model';
import { Devolucion } from '../models/devolucion.model';
import { DevolucionesSearchComponent } from './devoluciones-search.component';

const URL = `${environment.api.baseurl}/api/v1/devoluciones`;
const STATE_KEY = '/devoluciones';

function devolucion(overrides: Partial<Devolucion> = {}): Devolucion {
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
    montoNotaCredito: 20,
    montoReembolsado: 20,
    metodoReembolso: 'Efectivo',
    ...overrides,
  };
}

function page(items: Devolucion[]) {
  return { items, pageNumber: 1, totalPages: 1, totalCount: items.length };
}

function setup(permisos: string[] = ['Ventas:Leer', 'Devoluciones:Leer']) {
  const notifier = jasmine.createSpyObj<ErrorNotifierService>('ErrorNotifierService', ['showError', 'showSuccess']);
  TestBed.configureTestingModule({
    imports: [DevolucionesSearchComponent],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideNoopAnimations(),
      provideTranslocoTesting(),
      { provide: AuthService, useValue: { hasPermission: (modulo: string, accion = 'Leer') => permisos.includes(`${modulo}:${accion}`) } },
      { provide: ErrorNotifierService, useValue: notifier },
    ],
  });
  stubRouterUrl(STATE_KEY);
  const fixture = TestBed.createComponent(DevolucionesSearchComponent);
  const httpMock = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  return { fixture, component: fixture.componentInstance, httpMock, notifier, element };
}

describe('DevolucionesSearchComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('asks for nothing until the user presses Buscar', () => {
    const { httpMock, element } = setup();

    httpMock.expectNone(r => r.url === URL);
    expect(element.querySelector('.sofia-results-card')).toBeNull();
  });

  it('sends no filter but the page when nothing was filled in, leaving the slider at its ends out', () => {
    const { component, httpMock } = setup();

    component.search();

    const req = httpMock.expectOne(r => r.url === URL);
    expect(req.request.params.keys().sort()).toEqual(['pageNumber', 'pageSize']);
    expect(req.request.params.get('pageNumber')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('10');
    req.flush(page([]));
  });

  it('sends every filter, keeping the enum zero and trimming the credit note number', () => {
    const { component, httpMock } = setup();
    const desde = new Date(2026, 10, 5);
    const hasta = new Date(2026, 10, 6);
    component.searchForm.patchValue({
      numeroNotaCredito: '  BC01-7 ',
      motivo: '06',
      fechaInicio: desde,
      fechaFin: hasta,
      metodoReembolso: MetodoPago.Efectivo,
      destino: DestinoDevolucion.Reingreso_Venta,
    });
    component.montoMin.set(50);
    component.montoMax.set(300);

    component.search();

    const params = httpMock.expectOne(r => r.url === URL).request.params;
    expect(params.get('numeroNotaCredito')).toBe('BC01-7');
    expect(params.get('motivoSunatCatalogo')).toBe('06');
    expect(params.get('fechaInicio')).toBe(toLocalDayStartIso(desde)!);
    expect(params.get('fechaFin')).toBe(toLocalDayEndIso(hasta)!);
    expect(params.get('metodoReembolso')).toBe('0');
    expect(params.get('destino')).toBe('0');
    expect(params.get('montoMin')).toBe('50');
    expect(params.get('montoMax')).toBe('300');
  });

  it('sends only the end of the amount range that was moved', () => {
    const { component, httpMock } = setup();
    component.montoMin.set(100);

    component.search();

    const params = httpMock.expectOne(r => r.url === URL).request.params;
    expect(params.get('montoMin')).toBe('100');
    expect(params.has('montoMax')).toBeFalse();
  });

  it('shows the rows with the credit note as a link to its detail and the sale as a link to the sale', () => {
    const { fixture, component, httpMock, element } = setup();
    component.search();
    httpMock.expectOne(r => r.url === URL).flush(page([devolucion()]));
    fixture.detectChanges();

    const fila = element.querySelector('tr.mat-mdc-row') as HTMLElement;
    const enlaces = Array.from(fila.querySelectorAll('a')).map(a => a.getAttribute('href'));

    expect(enlaces).toEqual(['/devoluciones/dev-1', '/pos/venta-1']);
    expect(fila.textContent).toContain('BC01-00000007');
    expect(fila.textContent).toContain('Sede Central');
    expect(fila.textContent).toContain('devoluciones.motivo.07');
    expect(fila.textContent).toContain('20.00');
    expect(fila.textContent).toContain('devoluciones.metodo.Efectivo');
    expect(element.textContent).toContain('(1)');
  });

  it('shows the sale code as plain text when the user cannot open sales, and dashes for a return without credit note', () => {
    const { fixture, component, httpMock, element } = setup(['Devoluciones:Leer']);
    component.search();
    httpMock.expectOne(r => r.url === URL).flush(page([devolucion({ numeroNotaCredito: null, sucursalNombre: null })]));
    fixture.detectChanges();

    const fila = element.querySelector('tr.mat-mdc-row') as HTMLElement;

    expect(Array.from(fila.querySelectorAll('a')).map(a => a.getAttribute('href'))).toEqual(['/devoluciones/dev-1']);
    expect(fila.querySelector('a')?.textContent?.trim()).toBe('—');
    expect(fila.textContent).toContain('B001-00000011');
  });

  it('tells the user when the search fails', () => {
    const { component, httpMock, notifier } = setup();

    component.search();
    httpMock.expectOne(r => r.url === URL).flush(null, { status: 500, statusText: 'Server Error' });

    expect(notifier.showError).toHaveBeenCalledOnceWith('devoluciones.search.searchError');
    expect(component.loading()).toBeFalse();
  });

  it('restores the filters of the last search and runs it again when the screen is reopened', () => {
    TestBed.configureTestingModule({});
    const first = setup();
    first.component.searchForm.patchValue({ numeroNotaCredito: 'BC01', metodoReembolso: MetodoPago.Tarjeta });
    first.component.montoMax.set(400);
    first.component.search();
    first.httpMock.expectOne(r => r.url === URL).flush(page([devolucion()]));
    const saved = TestBed.inject(SearchStateService).restore(STATE_KEY);
    expect(saved?.formValues['_montoMax']).toBe(400);
    first.httpMock.verify();

    // A fresh component over the same saved state, as when coming back from a detail
    const state = saved!;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [DevolucionesSearchComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        provideTranslocoTesting(),
        { provide: AuthService, useValue: { hasPermission: () => true } },
      ],
    });
    stubRouterUrl(STATE_KEY);
    TestBed.inject(SearchStateService).save(STATE_KEY, state);
    const fixture = TestBed.createComponent(DevolucionesSearchComponent);
    fixture.detectChanges();

    const req = TestBed.inject(HttpTestingController).expectOne(r => r.url === URL);
    expect(req.request.params.get('numeroNotaCredito')).toBe('BC01');
    expect(req.request.params.get('metodoReembolso')).toBe(String(MetodoPago.Tarjeta));
    expect(req.request.params.get('montoMax')).toBe('400');
    expect(fixture.componentInstance.montoMax()).toBe(400);
    req.flush(page([]));
  });

  it('clears the filters, the slider and the results', () => {
    const { fixture, component, httpMock, element } = setup();
    component.searchForm.patchValue({ numeroNotaCredito: 'BC01' });
    component.montoMin.set(100);
    component.search();
    httpMock.expectOne(r => r.url === URL).flush(page([devolucion()]));
    fixture.detectChanges();

    component.clear();
    fixture.detectChanges();

    expect(component.searchForm.value.numeroNotaCredito).toBeNull();
    expect(component.montoMin()).toBe(component.MONTO_MIN);
    expect(component.showResults()).toBeFalse();
    expect(element.querySelector('.sofia-results-card')).toBeNull();
    expect(TestBed.inject(SearchStateService).restore(STATE_KEY)).toBeNull();
  });

  it('exports with the translated headers, the date format of the language and the same filters', () => {
    const { fixture, component, httpMock } = setup();
    component.searchForm.patchValue({ numeroNotaCredito: 'BC01', metodoReembolso: MetodoPago.Efectivo });
    component.montoMin.set(100);
    spyOn(HTMLAnchorElement.prototype, 'click').and.stub();
    fixture.detectChanges();

    component.exportar();

    const req = httpMock.expectOne(r => r.url === `${URL}/exportar`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.headers.length).toBe(10);
    expect(req.request.body.headers[0]).toBe('devoluciones.table.colNotaCredito');
    expect(req.request.body.dateFormat).toMatch(/^(dd\/MM\/yyyy|MM\/dd\/yyyy)$/);
    expect(req.request.body.numeroNotaCredito).toBe('BC01');
    expect(req.request.body.metodoReembolso).toBe(0);
    expect(req.request.body.montoMin).toBe(100);
    expect('montoMax' in req.request.body && req.request.body.montoMax !== undefined).toBeFalse();
    req.flush(new Blob(['x']));
  });
});
