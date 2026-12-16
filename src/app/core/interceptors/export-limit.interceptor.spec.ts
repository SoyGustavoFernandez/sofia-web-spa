import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { ErrorNotifierService } from '../services/shared/error-notifier.service';
import { exportLimitInterceptor } from './export-limit.interceptor';

function setup() {
  const notifier = jasmine.createSpyObj<ErrorNotifierService>(
    'ErrorNotifierService',
    ['showError']
  );
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([exportLimitInterceptor])),
      provideHttpClientTesting(),
      provideTranslocoTesting(),
      { provide: ErrorNotifierService, useValue: notifier },
    ],
  });
  return {
    http: TestBed.inject(HttpClient),
    backend: TestBed.inject(HttpTestingController),
    notifier,
  };
}

// Reading a blob is asynchronous and outside the Angular zone, so the tests wait for the outcome
function exportOutcome(code: string) {
  const { http, backend, notifier } = setup();
  let pageError = false;
  const done = new Promise<void>(resolve => {
    http.post('/exportar', {}, { responseType: 'blob' }).subscribe({
      error: () => {
        pageError = true;
        resolve();
      },
      complete: () => resolve(),
    });
  });
  backend
    .expectOne('/exportar')
    .flush(new Blob([JSON.stringify({ code })]), {
      status: 400,
      statusText: 'Bad Request',
    });
  return done.then(() => ({ pageError, notifier }));
}

describe('exportLimitInterceptor', () => {
  it('explains a too large export instead of letting the page show its generic error', async () => {
    const { pageError, notifier } = await exportOutcome('Export.TooManyRows');

    expect(pageError).toBeFalse();
    expect(notifier.showError).toHaveBeenCalledOnceWith(
      'errors.exportTooManyRows',
      8000
    );
  });

  it('leaves any other export error to the page', async () => {
    const { pageError, notifier } = await exportOutcome('Otro.Error');

    expect(pageError).toBeTrue();
    expect(notifier.showError).not.toHaveBeenCalled();
  });
});
