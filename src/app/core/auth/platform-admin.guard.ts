import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { take } from 'rxjs';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { AuthService } from './auth.service';

// Keeps platform screens out of reach of company users; the API enforces the same rule from the database
export const platformAdminGuard: CanActivateFn = () => {
  if (inject(AuthService).esAdminPlataforma()) return true;

  const notifier = inject(ErrorNotifierService);
  // selectTranslate: on a direct URL load the guard runs before the root i18n bundle is ready
  inject(TranslocoService).selectTranslate('errors.forbiddenPage').pipe(take(1)).subscribe(message => notifier.showError(message));
  return inject(Router).createUrlTree(['/dashboard']);
};
