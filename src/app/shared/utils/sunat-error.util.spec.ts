import { HttpErrorResponse } from '@angular/common/http';
import { problemCode, sunatErrorKey } from './sunat-error.util';

describe('sunat error util', () => {
  it('maps known codes, including the state suffix of a void', () => {
    expect(sunatErrorKey('Venta.SerieFactura.NoConfigurada')).toBe(
      'sunatErrors.serieFacturaNoConfigurada'
    );
    expect(sunatErrorKey('Sunat.Baja.EstadoInesperado.error')).toBe(
      'sunatErrors.bajaEstadoInesperado'
    );
    expect(sunatErrorKey('Document.NotFound')).toBeNull();
    expect(sunatErrorKey(null)).toBeNull();
  });

  it('reads the code from a JSON body and from a Blob body', async () => {
    const json = new HttpErrorResponse({
      status: 409,
      error: { code: 'SunatArchivo.NoDisponible' },
    });
    const blob = new HttpErrorResponse({
      status: 409,
      error: new Blob([JSON.stringify({ code: 'Document.NotFound' })]),
    });
    const html = new HttpErrorResponse({
      status: 502,
      error: new Blob(['<html>']),
    });

    expect(await problemCode(json)).toBe('SunatArchivo.NoDisponible');
    expect(await problemCode(blob)).toBe('Document.NotFound');
    expect(await problemCode(html)).toBeNull();
    expect(await problemCode(new Error('x'))).toBeNull();
  });
});
