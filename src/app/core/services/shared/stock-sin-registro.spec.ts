import { HttpErrorResponse } from '@angular/common/http';
import { TranslocoService } from '@jsverse/transloco';
import { mensajeStockSinRegistro } from './stock-sin-registro';

describe('mensajeStockSinRegistro', () => {
  const transloco = { translate: (key: string, params: { lote: string }) => key + ':' + params.lote } as unknown as TranslocoService;

  it('names the lot when the API rejects a missing stock row', () => {
    const err = new HttpErrorResponse({ status: 400, error: { code: 'Stock.SinRegistro', params: { lote: 'L-1' } } });

    expect(mensajeStockSinRegistro(err, transloco)).toBe('errors.stockSinRegistro:L-1');
  });

  it('leaves any other error to the screen', () => {
    const err = new HttpErrorResponse({ status: 400, error: { code: 'Venta.Anular' } });

    expect(mensajeStockSinRegistro(err, transloco)).toBeNull();
  });
});
