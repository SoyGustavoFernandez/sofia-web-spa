import { HttpErrorResponse } from '@angular/common/http';

const ERROR_KEYS: Record<string, string> = {
  'Concurrency.Conflict': 'errors.concurrencyConflict',
  'DigemidInventarioCuarentena.YaResuelto': 'cuarentena.errors.ya-resuelto',
  'DigemidInventarioCuarentena.NotFound': 'cuarentena.errors.no-existe',
  'DigemidInventarioCuarentena.StockInsuficiente':
    'cuarentena.errors.stock-insuficiente',
  'DigemidInventarioCuarentena.Cantidad.SinStock':
    'cuarentena.errors.cantidad-sin-stock',
  'DigemidActaDestruccion.Numero.Duplicado': 'cuarentena.errors.acta-duplicada',
};

export function cuarentenaErrorKey(err: unknown, fallback: string): string {
  const code: unknown =
    err instanceof HttpErrorResponse ? err.error?.code : undefined;
  return (typeof code === 'string' && ERROR_KEYS[code]) || fallback;
}
