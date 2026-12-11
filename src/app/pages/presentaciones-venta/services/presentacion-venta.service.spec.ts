import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@environment/environment';
import { PresentacionVentaService } from './presentacion-venta.service';

const BASE = `${environment.api.baseurl}/api/v1/presentacionesventa`;

describe('PresentacionVentaService', () => {
  let service: PresentacionVentaService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PresentacionVentaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('exportar() sends the selected product id together with the other filters', () => {
    service.exportar(['Producto'], { productoId: 'prod-1', descripcion: 'Caja' }).subscribe();

    const req = httpMock.expectOne(`${BASE}/exportar`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ headers: ['Producto'], productoId: 'prod-1', descripcion: 'Caja' });
    req.flush(new Blob());
  });
});
