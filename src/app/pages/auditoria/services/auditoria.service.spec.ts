import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { environment } from '@environment/environment';
import { AuditoriaService } from './auditoria.service';

const BASE = `${environment.api.baseurl}/api/v1/auditoria`;

describe('AuditoriaService', () => {
  let service: AuditoriaService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuditoriaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('search() only appends the filters that were provided', () => {
    service
      .search({
        pageNumber: 2,
        pageSize: 25,
        tipoAccion: 'VENTA_ANULAR',
        empleadoId: 'e1',
      })
      .subscribe();

    const req = httpMock.expectOne(r => r.url === BASE);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('pageNumber')).toBe('2');
    expect(req.request.params.get('tipoAccion')).toBe('VENTA_ANULAR');
    expect(req.request.params.get('empleadoId')).toBe('e1');
    expect(req.request.params.has('fechaInicio')).toBeFalse();
    expect(req.request.params.has('fechaFin')).toBeFalse();
    req.flush({ items: [], pageNumber: 2, totalPages: 0, totalCount: 0 });
  });

  it('getById() and getTiposAccion() hit their own routes', () => {
    service.getById('abc').subscribe();
    httpMock.expectOne(`${BASE}/abc`).flush({});
    service.getTiposAccion().subscribe();
    httpMock.expectOne(`${BASE}/tipos-accion`).flush([]);
  });

  it('exportar() posts the request as a blob', () => {
    service
      .exportar({ headers: ['a'], dateFormat: 'dd/MM/yyyy', accionLabels: {} })
      .subscribe();

    const req = httpMock.expectOne(`${BASE}/exportar`);
    expect(req.request.method).toBe('POST');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob());
  });
});
