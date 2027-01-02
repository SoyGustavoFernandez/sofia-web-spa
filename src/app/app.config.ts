import {
  provideHttpClient,
  withFetch,
  withInterceptors,
} from '@angular/common/http';
import {
  ApplicationConfig,
  provideZoneChangeDetection,
  importProvidersFrom,
  isDevMode,
} from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { PaginatorLabelsService } from '@shared/services/paginator-labels.service';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { appRoutes } from './app.routes';
import { MaterialModule } from '@shared/material.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { provideSofiaDates } from '@shared/date/provide-sofia-dates';
import { TranslocoHttpLoader } from '@core/transloco/transloco-loader';
import { authInterceptor } from '@core/interceptors/auth.interceptor';
import { exportLimitInterceptor } from '@core/interceptors/export-limit.interceptor';
import { pendingRequestsInterceptor } from '@shared/services/pending-requests.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideAnimations(),
    ...provideSofiaDates(),
    provideRouter(
      appRoutes,
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })
    ),
    importProvidersFrom(
      FormsModule,
      ReactiveFormsModule,
      MaterialModule
    ),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor, exportLimitInterceptor, pendingRequestsInterceptor])
    ),
    provideAnimationsAsync(),
    { provide: MatPaginatorIntl, useClass: PaginatorLabelsService },
    provideTransloco({
      config: {
        availableLangs: ['es', 'en'],
        defaultLang: 'es',
        fallbackLang: 'es',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
        missingHandler: { useFallbackTranslation: true, logMissingKey: true },
      },
      loader: TranslocoHttpLoader,
    }),
  ],
};
