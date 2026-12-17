import { HttpErrorResponse } from '@angular/common/http';
import { TranslocoService } from '@jsverse/transloco';

// Returns the translated message when the API rejected the operation because a lot has no stock row
export function mensajeStockSinRegistro(err: unknown, transloco: TranslocoService): string | null {
  if (!(err instanceof HttpErrorResponse) || err.error?.code !== 'Stock.SinRegistro') return null;
  return transloco.translate('errors.stockSinRegistro', { lote: err.error.params?.lote ?? '' });
}
