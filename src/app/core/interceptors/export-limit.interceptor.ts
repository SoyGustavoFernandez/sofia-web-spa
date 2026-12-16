import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { EMPTY, from, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { ErrorNotifierService } from '../services/shared/error-notifier.service';

const TOO_MANY_ROWS = 'Export.TooManyRows';

// An export is requested as a blob, so its error code only shows up after reading that blob
export const exportLimitInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.responseType !== 'blob') return next(req);
  const transloco = inject(TranslocoService);
  const notifier = inject(ErrorNotifierService);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (
        !(err instanceof HttpErrorResponse) ||
        err.status !== 400 ||
        !(err.error instanceof Blob)
      ) {
        return throwError(() => err);
      }
      return from(err.error.text()).pipe(
        switchMap(body => {
          if (!body.includes(TOO_MANY_ROWS)) return throwError(() => err);
          notifier.showError(
            transloco.translate('errors.exportTooManyRows'),
            8000
          );
          // Swallowed on purpose: the page would replace this message with its generic export error
          return EMPTY;
        })
      );
    })
  );
};
