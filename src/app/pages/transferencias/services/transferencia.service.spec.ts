import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { environment } from '@environment/environment';
import { TransferenciaService } from './transferencia.service';

const base = environment.api.baseurl + '/api/v1/transferencias';

describe('TransferenciaService', () => {
  let api: TransferenciaService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(TransferenciaService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('creates a request without lot selection', () => {
    const lineas = [
      { productoId: 'producto', presentacionId: 'caja', cantidad: 3 },
    ];
    api.crear('otra', true, lineas).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      contraparteId: 'otra',
      esPedido: true,
      lineas,
    });
    req.flush('id');
  });
  it('sends only this delivery when receiving a difference', () => {
    const lineas = [{ loteId: 'lote', cantidadRecibida: 2 }];
    api.recibir('id', lineas).subscribe();
    const req = http.expectOne(base + '/id/recibir');
    expect(req.request.body).toEqual(lineas);
    req.flush(null);
  });
  it('never sends editable quantities when requesting a return', () => {
    api.retorno('original').subscribe();
    const req = http.expectOne(base + '/original/retorno');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush('retorno');
  });
});
