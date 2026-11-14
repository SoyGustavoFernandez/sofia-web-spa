import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { provideTranslocoTesting } from '@shared/testing/transloco-testing.providers';
import { AuthService } from './auth.service';
import { platformAdminGuard } from './platform-admin.guard';

describe('platformAdminGuard', () => {
  const esAdminPlataforma = signal(false);
  let notifier: jasmine.SpyObj<ErrorNotifierService>;

  beforeEach(() => {
    esAdminPlataforma.set(false);
    notifier = jasmine.createSpyObj<ErrorNotifierService>('ErrorNotifierService', ['showError']);
    TestBed.configureTestingModule({
      providers: [
        provideTranslocoTesting(),
        { provide: AuthService, useValue: { esAdminPlataforma } },
        { provide: ErrorNotifierService, useValue: notifier },
      ],
    });
  });

  function runGuard() {
    return TestBed.runInInjectionContext(() => platformAdminGuard({} as never, {} as never));
  }

  it('lets the platform operator in', () => {
    esAdminPlataforma.set(true);

    expect(runGuard()).toBeTrue();
    expect(notifier.showError).not.toHaveBeenCalled();
  });

  it('sends everyone else to the dashboard with a message', () => {
    const result = runGuard();

    expect(result instanceof UrlTree).toBeTrue();
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/dashboard');
    expect(notifier.showError).toHaveBeenCalledOnceWith('errors.forbiddenPage');
  });
});
