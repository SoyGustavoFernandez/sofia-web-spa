import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { computed } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { pendingRequestsInterceptor } from './pending-requests.interceptor';
import { PendingRequestsService } from './pending-requests.service';

describe('pendingRequestsInterceptor', () => {
  let http: HttpClient;
  let api: HttpTestingController;
  let pending: PendingRequestsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([pendingRequestsInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    api = TestBed.inject(HttpTestingController);
    pending = TestBed.inject(PendingRequestsService);
  });

  it('stays pending until every call to the same address ends', () => {
    http.get('/lotes').subscribe();
    http.get('/lotes').subscribe();
    const [first, second] = api.match('/lotes');

    first.flush([]);
    expect(pending.any()).toBeTrue();

    second.flush([]);
    expect(pending.any()).toBeFalse();
  });

  it('stops being pending when a call fails or is cancelled', () => {
    http.get('/falla').subscribe({ error: () => undefined });
    const cancelled = http.get('/cancelada').subscribe();

    api.expectOne('/falla').flush(null, { status: 500, statusText: 'Error' });
    cancelled.unsubscribe();

    expect(pending.any()).toBeFalse();
  });

  it('accepts calls that start while a value is being computed', () => {
    const value = computed(() => {
      http.get('/textos').subscribe();
      return 'listo';
    });

    expect(value()).toBe('listo');
    expect(pending.any()).toBeTrue();
    api.expectOne('/textos').flush({});
  });
});
