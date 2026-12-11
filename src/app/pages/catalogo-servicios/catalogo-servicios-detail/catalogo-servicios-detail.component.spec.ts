import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { ErrorNotifierService } from '@core/services/shared/error-notifier.service';
import { ServicioCatalogoService } from '../services/servicio-catalogo.service';
import { CatalogoServiciosDetailComponent } from './catalogo-servicios-detail.component';

describe('CatalogoServiciosDetailComponent', () => {
  function borrarConError(status: number, code: string): jasmine.Spy {
    const showError = jasmine.createSpy('showError');
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ServicioCatalogoService,
          useValue: {
            getById: () => of({ id: 's1', nombre: 'Presión', precio: 10 }),
            delete: () => throwError(() => new HttpErrorResponse({ status, error: { code } })),
          },
        },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 's1' } } } },
        { provide: Router, useValue: { navigate: () => Promise.resolve(true) } },
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(true) }) } },
        { provide: ErrorNotifierService, useValue: { showError, showSuccess: () => undefined } },
        { provide: TranslocoService, useValue: { translate: (key: string) => key } },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new CatalogoServiciosDetailComponent());
    component.ngOnInit();
    component.confirmDelete();
    return showError;
  }

  it('explains that appointments must be closed first when the service is in use', () => {
    const showError = borrarConError(409, 'ServicioCatalogo.EnUso');

    expect(showError).toHaveBeenCalledWith('catalogoServicios.detail.en-uso');
  });

  it('says the service no longer exists on a not found error', () => {
    const showError = borrarConError(404, 'ServicioCatalogo.NotFound');

    expect(showError).toHaveBeenCalledWith('catalogoServicios.detail.not-found');
  });

  it('keeps the generic message for any other error', () => {
    const showError = borrarConError(500, 'Otro.Error');

    expect(showError).toHaveBeenCalledWith('catalogoServicios.detail.delete-error');
  });
});
