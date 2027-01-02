import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { PendingRequestsService } from './pending-requests.service';

export const pendingRequestsInterceptor: HttpInterceptorFn = (
  request,
  next
) => {
  const pending = inject(PendingRequestsService);
  pending.start();
  // Also runs when the call fails or is cancelled
  return next(request).pipe(finalize(() => pending.finish()));
};
